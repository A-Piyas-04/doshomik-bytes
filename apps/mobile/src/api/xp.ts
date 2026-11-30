import { useMutation, useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { translate } from '@/i18n';
import { success } from '@/lib/haptics';
import { toast } from '@/ui/Toast';
import { api } from './client';
import { useCursorList } from './paging';
import { keys, queryClient } from './query';
import type { Account, Level, MyTitles, MyXp, TitleRef, XpEvent, XpGain, XpRule } from './types';

// XP, levels and aliases (backend migration 008). XP is paid by Learn and Practice actions; their
// responses carry `xp`, which goes through onXpGain.

export const useMyXp = () =>
  useQuery({ queryKey: keys.myXp, queryFn: ({ signal }) => api.get<MyXp>('/me/xp', undefined, signal) });

/** The XP ledger, newest first. Each page size keeps its own cache (Progress shows 5, history 30). */
export const useXpEvents = (limit = 30) => useCursorList<XpEvent>([...keys.xpEvents, limit], '/me/xp/events', {}, { limit });

/** The ladder. `enabled` false still reads (and follows) the cache, without fetching. */
export const useLevels = (enabled = true) =>
  useQuery({
    queryKey: keys.levels,
    queryFn: ({ signal }) => api.get<{ items: Level[] }>('/levels', undefined, signal).then((r) => r.items),
    staleTime: 30 * 60_000,
    meta: { persist: true },
    enabled,
  });

export const useXpRules = () =>
  useQuery({
    queryKey: keys.xpRules,
    queryFn: ({ signal }) => api.get<{ items: XpRule[] }>('/xp/rules', undefined, signal).then((r) => r.items),
    staleTime: 30 * 60_000,
    meta: { persist: true },
  });

export const useMyTitles = (enabled = true) =>
  useQuery({ queryKey: keys.myTitles, queryFn: ({ signal }) => api.get<MyTitles>('/me/titles', undefined, signal), enabled });

/** Shows one of the user's aliases; null goes back to their level's. */
export function useSetTitle() {
  return useMutation({
    mutationFn: (slug: string | null) => api.put('/me/title', { title: slug }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.me });
      void queryClient.invalidateQueries({ queryKey: keys.myTitles });
      void queryClient.invalidateQueries({ queryKey: ['user'] });
      toast(translate('xp.aliasSaved'));
    },
    onError: () => toast(translate('common.actionFailed'), { tone: 'error' }),
  });
}

/** What XP a rule pays, by code (0 when the rule is paused or unknown). */
export function useRuleXp(): (code: string) => number {
  const rules = useXpRules();
  return (code) => rules.data?.find((rule) => rule.code === code)?.xp ?? 0;
}

// ---------- Reacting to XP in a response ----------

interface LevelUpState {
  pending: { level: number; title: TitleRef } | null;
}

/** The level-up to celebrate (LevelUpCelebration reads it); set by onXpGain. */
export const useLevelUp = create<LevelUpState>(() => ({ pending: null }));

export const dismissLevelUp = () => useLevelUp.setState({ pending: null });

/**
 * The one reaction to XP: refresh what shows totals, then either open the level-up celebration or
 * show a short "+10 XP · 40 XP to level 4". Nothing happens when the action paid nothing (already
 * paid, or capped).
 */
export function onXpGain(gain: XpGain | undefined): void {
  if (!gain) return;
  queryClient.setQueryData<Account>(keys.me, (me) => (me?.xp ? { ...me, xp: { ...me.xp, total: gain.total, level: gain.level } } : me));
  if (gain.awarded === 0) return;
  void queryClient.invalidateQueries({ queryKey: keys.myXp });
  void queryClient.invalidateQueries({ queryKey: keys.me, exact: true });
  if (gain.level_up) {
    success();
    void queryClient.invalidateQueries({ queryKey: keys.myTitles });
    void queryClient.invalidateQueries({ queryKey: ['user'] }); // profile headers show the level
    useLevelUp.setState({ pending: gain.level_up });
    return;
  }
  toast(gainMessage(gain));
}

/** "+10 XP · 40 XP to level 4" when the next level is in the cache, else "+10 XP". */
function gainMessage(gain: XpGain): string {
  const next = nextLevelAfter(gain.level);
  if (!next || next.min_xp <= gain.total) return translate('xp.gained', { n: gain.awarded });
  return translate('xp.gainedToNext', { n: gain.awarded, left: next.min_xp - gain.total, level: next.level });
}

/** Thresholds never change, so a cached Progress or ladder from before this award still holds. */
function nextLevelAfter(level: number): { level: number; min_xp: number } | undefined {
  const fromMine = queryClient.getQueryData<MyXp>(keys.myXp)?.next_level;
  if (fromMine?.level === level + 1) return fromMine;
  return queryClient.getQueryData<Level[]>(keys.levels)?.find((l) => l.level === level + 1);
}
