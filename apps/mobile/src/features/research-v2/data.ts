import { useMutation, useQueries } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { patchEverywhere, restore } from '@/api/cache';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { useFields, usePapers } from '@/api/research';
import type { PaperCard, PaperDetail, Roadmap } from '@/api/types';
import { translate } from '@/i18n';
import { success, tick } from '@/lib/haptics';
import { toast } from '@/ui/Toast';
import { CATALOG } from './mock/catalog';
import { MOCK_TRAILS } from './mock/trails';
import type { CatalogEntry, Difficulty, RxPaper, RxStatus, RxTrail, TrailDef } from './model';
import { useRx } from './store';
import { translateRx } from './strings';

/**
 * Research V2's data layer: one catalog of papers for every V2 screen, so a save, a status change
 * or a note shows up everywhere at once.
 *
 * Real papers come from the same `/v1/papers` query V1 uses (one shared cache): their id, metadata,
 * save state and reading step are the server's, and V2 writes saves and steps back through the same
 * endpoints. Editorial fields come from the mock catalog. Mock papers live only on the device.
 */

const MAX_PAGES = 5;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function statusFromStep(step: number): RxStatus {
  if (step >= 2) return 'completed';
  if (step === 1) return 'reading';
  return 'none';
}

function editorialOf(entry: CatalogEntry) {
  const { headline, simple, why, problem, idea, method, findings, limitations } = entry;
  return { headline, simple, why, problem, idea, method, findings, limitations };
}

/** A real paper with no catalog entry still shows in V2, with neutral defaults. */
function fromApiOnly(card: PaperCard, domainName: string | null): RxPaper {
  return {
    key: `api-${card.id}`,
    source: 'api',
    apiId: card.id,
    title: card.title,
    authors: card.authors,
    year: card.year,
    venue: card.venue,
    domain: card.field.slug,
    domainName,
    difficulty: 'intermediate' as Difficulty,
    minutes: 25,
    topics: [],
    applications: [],
    classic: (card.year ?? 9999) <= 2015,
    curious: false,
    editorial: null,
    citations: card.citation_count,
    url: null,
    code: null,
    saved: card.saved_by_me,
    status: statusFromStep(card.my_step),
    apiStep: card.my_step,
  };
}

export function useRxCatalog() {
  const hydrate = useRx((s) => s.hydrate);
  const mockSaved = useRx((s) => s.mockSaved);
  const mockStatus = useRx((s) => s.mockStatus);
  const fields = useFields();
  // The same query as V1's default list, so both versions share one cache.
  const real = usePapers({ sort: 'trend' });

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // The collection is small: read all of it (a few pages at most).
  const pages = real.data?.pages.length ?? 0;
  useEffect(() => {
    if (real.hasNextPage && !real.isFetchingNextPage && pages < MAX_PAGES) real.loadMore();
  }, [real, pages]);

  const fieldNames = useMemo(() => new Map((fields.data ?? []).map((f) => [f.slug, f.name])), [fields.data]);

  const papers = useMemo(() => {
    const realByTitle = new Map(real.items.map((p) => [norm(p.title), p]));
    const used = new Set<string>();
    const list: RxPaper[] = CATALOG.map((entry) => {
      let card: PaperCard | undefined;
      if (entry.match) {
        const wanted = norm(entry.match);
        card = realByTitle.get(wanted) ?? real.items.find((p) => norm(p.title).startsWith(wanted));
      }
      if (card) used.add(card.id);
      const mockStep = mockStatus[entry.key] ?? 'none';
      return {
        key: entry.key,
        source: card ? 'api' : 'mock',
        apiId: card?.id ?? null,
        title: card?.title ?? entry.title,
        authors: card?.authors ?? entry.authors,
        year: card?.year ?? entry.year,
        venue: card?.venue ?? entry.venue,
        domain: card?.field.slug ?? entry.domain,
        domainName: fieldNames.get(card?.field.slug ?? entry.domain) ?? null,
        difficulty: entry.difficulty,
        minutes: entry.minutes,
        topics: entry.topics,
        applications: entry.applications,
        classic: !!entry.classic,
        curious: !!entry.curious,
        editorial: editorialOf(entry),
        citations: card?.citation_count ?? null,
        url: entry.url,
        code: entry.code ?? null,
        saved: card ? card.saved_by_me : mockSaved.includes(entry.key),
        status: card ? statusFromStep(card.my_step) : mockStep,
        apiStep: card?.my_step ?? 0,
      } satisfies RxPaper;
    });
    for (const card of real.items) if (!used.has(card.id)) list.push(fromApiOnly(card, fieldNames.get(card.field.slug) ?? null));
    return list;
  }, [real.items, mockSaved, mockStatus, fieldNames]);

  const byKey = useMemo(() => new Map(papers.map((p) => [p.key, p])), [papers]);
  const byApiId = useMemo(() => new Map(papers.filter((p) => p.apiId).map((p) => [p.apiId!, p])), [papers]);

  return {
    papers,
    byKey,
    byApiId,
    // Mock papers always exist, so V2 has content even while the API loads or is unreachable.
    isLoading: real.isPending,
    apiError: real.isError,
    refetch: () => real.refetch(),
    isRefetching: real.isRefetching,
  };
}

export type RxCatalog = ReturnType<typeof useRxCatalog>;

/** Stable across renders while the roadmaps are unchanged (TanStack memoises a stable combine). */
const roadmapResults = (results: { data?: Roadmap }[]) => results.map((r) => r.data);

/** Learning trails (mock, plus the team's real roadmaps) and evolution trails, with progress. */
export function useRxTrails(catalog: RxCatalog) {
  const fields = useFields();
  const started = useRx((s) => s.startedTrails);
  const roadmapData = useQueries({
    queries: (fields.data ?? []).map((field) => ({
      queryKey: keys.roadmap(field.slug),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.get<Roadmap>(`/fields/${field.slug}/roadmap`, undefined, signal),
      staleTime: 10 * 60_000,
    })),
    combine: roadmapResults,
  });

  return useMemo(() => {
    const defs: TrailDef[] = [...MOCK_TRAILS];
    for (const roadmap of roadmapData) {
      if (!roadmap || roadmap.steps.length < 2) continue;
      defs.push({
        id: `roadmap-${roadmap.field.slug}`,
        kind: 'learning',
        source: 'roadmap',
        title: { en: roadmap.field.name, bn: null },
        summary: roadmap.field.description ?? '',
        domain: roadmap.field.slug,
        difficulty: 'beginner',
        outcomes: [],
        steps: roadmap.steps.map((step) => ({
          paper: catalog.byApiId.get(step.paper.id)?.key ?? `api-${step.paper.id}`,
          note: step.note ?? '',
        })),
      });
    }
    const trails: RxTrail[] = defs.map((def) => {
      const steps = def.steps.map((step) => ({ ...step, item: catalog.byKey.get(step.paper) ?? null })).filter((s) => s.item);
      const done = steps.filter((s) => s.item!.status === 'completed').length;
      const next = steps.find((s) => s.item!.status !== 'completed') ?? null;
      return {
        ...def,
        steps,
        minutes: steps.reduce((sum, s) => sum + (s.item?.minutes ?? 0), 0),
        done,
        total: steps.length,
        next,
        // Started means the student pressed Start; progress alone (papers completed elsewhere) shows
        // on the trail but doesn't put it in My trails.
        started: !!started[def.id],
        completed: steps.length > 0 && done === steps.length,
      };
    });
    return {
      all: trails,
      learning: trails.filter((t) => t.kind === 'learning'),
      evolution: trails.filter((t) => t.kind === 'evolution'),
      byId: new Map(trails.map((t) => [t.id, t])),
      /** Trails that include a paper (the paper page lists them). */
      forPaper: (key: string) => trails.filter((t) => t.steps.some((s) => s.paper === key)),
    };
  }, [catalog.byKey, catalog.byApiId, started, roadmapData]);
}

// ---------- Actions ----------

const invalidateMyReading = () => {
  void queryClient.invalidateQueries({ queryKey: ['me', 'papers'] });
  void queryClient.invalidateQueries({ queryKey: keys.readingStats });
};

const failed = () => toast(translate('common.actionFailed'), { tone: 'error' });

/**
 * Every V2 action in one place. Real papers go through the API (the same endpoints as V1, so V1
 * shows the change too); mock papers only change the device store.
 */
export function useRxActions() {
  const markSaved = useRx((s) => s.markSaved);
  const markStatus = useRx((s) => s.markStatus);
  const setNoteLocal = useRx((s) => s.setNote);

  const save = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean; key: string }) => (value ? api.put(`/papers/${id}/save`) : api.delete(`/papers/${id}/save`)),
    onMutate: ({ id, value }) => patchEverywhere<PaperCard>(id, 'saved_by_me', { saved_by_me: value }),
    onError: (_, { key, value }, snapshot) => {
      if (snapshot) restore(snapshot);
      markSaved(key, !value, false);
      failed();
    },
    onSettled: invalidateMyReading,
  });

  const step = useMutation({
    mutationFn: ({ id, value }: { id: string; value: number; key: string }) => api.put(`/papers/${id}/reading`, { step: value }),
    onMutate: ({ id, value }) => {
      const snapshot = patchEverywhere<PaperCard>(id, 'my_step', { my_step: value as PaperCard['my_step'] });
      queryClient.setQueryData<PaperDetail>(keys.paper(id), (paper) => (paper ? { ...paper, my_step: value as PaperCard['my_step'] } : paper));
      return snapshot;
    },
    onError: (_, __, snapshot) => {
      if (snapshot) restore(snapshot);
      failed();
    },
    onSettled: (_, __, { id }) => {
      invalidateMyReading();
      void queryClient.invalidateQueries({ queryKey: keys.paper(id) });
    },
  });

  return {
    toggleSave: (paper: RxPaper, value = !paper.saved) => {
      tick();
      markSaved(paper.key, value, paper.source === 'mock');
      if (paper.source === 'api' && paper.apiId) save.mutate({ id: paper.apiId, value, key: paper.key });
      if (value) toast(translate('research.savedToast'));
    },
    setStatus: (paper: RxPaper, status: RxStatus) => {
      if (status === paper.status) return;
      if (status === 'completed') success();
      else tick();
      markStatus(paper.key, status, paper.source === 'mock');
      if (paper.source === 'api' && paper.apiId) {
        // Completed is "Studied" (2) on the server; never lower a "Reproduced" (3).
        const value = status === 'completed' ? Math.max(2, paper.apiStep) : status === 'reading' ? 1 : 0;
        step.mutate({ id: paper.apiId, value, key: paper.key });
      }
      if (status === 'completed') toast(translateRx('rx.toastCompleted'));
      else if (status === 'reading') toast(translateRx('rx.toastReading'));
    },
    saveNote: (paper: RxPaper, text: string) => {
      setNoteLocal(paper.key, text);
      toast(translate('reading.noteSaved'));
      // Real papers also keep the note on the server (V1's private note), best effort.
      if (paper.source === 'api' && paper.apiId) {
        api
          .put(`/papers/${paper.apiId}/note`, { note: text.trim() || null })
          .then(() => queryClient.invalidateQueries({ queryKey: keys.paper(paper.apiId!) }))
          .catch(() => undefined);
      }
    },
  };
}
