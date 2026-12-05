import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCourses, useLearnItems } from '@/api/learn';
import type { LearnItem } from '@/api/types';
import { useT } from '@/i18n';
import { space } from '@/theme/tokens';
import { Divider } from '@/ui/Bits';
import { Article, Globe, GraduationCap } from '@/ui/icons';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { ConceptRow, CourseRow, ROW_TEXT_INSET, type Concept } from './rows';
import { Rows } from './Section';

export type StudyView = 'courses' | 'external' | 'concepts';

/**
 * Learn's list, one sub-tab at a time, inside Learn's scroll (under the tiles and the sticky
 * tabs). Courses: our courses. External free: free courses on other sites. Concepts: the concepts
 * that have lessons. Lists are rows on one surface.
 */
export function StudyPane({ view, field }: { view: StudyView; field: string | undefined }) {
  const t = useT();
  const courses = useCourses(field);
  const items = useLearnItems({ field });

  const ours = courses.items.filter((course) => !course.external_url);
  const outside = courses.items.filter((course) => !!course.external_url);
  const concepts = useMemo(() => groupByConcept(items.items), [items.items]);
  const list = view === 'external' ? outside : ours;

  return (
    <View style={styles.body}>
      {view === 'concepts' ? (
        <>
          {items.isPending ? <RowsSkeleton rows={4} /> : null}
          {items.isError ? <ErrorState onRetry={() => void items.refetch()} /> : null}
          {!items.isPending && !items.isError && concepts.length === 0 ? <EmptyState icon={Article} message={t('learn.empty')} /> : null}
          {concepts.length ? (
            <Rows>
              {concepts.map((concept, index) => (
                <View key={concept.slug ?? 'none'}>
                  {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                  <ConceptRow concept={concept} />
                </View>
              ))}
            </Rows>
          ) : null}
        </>
      ) : (
        <>
          {courses.isPending ? <RowsSkeleton rows={4} /> : null}
          {courses.isError ? <ErrorState onRetry={() => void courses.refetch()} /> : null}
          {!courses.isPending && !courses.isError && list.length === 0 ? (
            <EmptyState icon={view === 'external' ? Globe : GraduationCap} message={t(view === 'external' ? 'learn.noExternal' : 'learn.noCourses')} />
          ) : null}
          {list.length ? (
            <Rows>
              {list.map((course, index) => (
                <View key={course.id}>
                  {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                  <CourseRow course={course} />
                </View>
              ))}
            </Rows>
          ) : null}
        </>
      )}
    </View>
  );
}

function groupByConcept(items: LearnItem[]): Concept[] {
  const byTopic = new Map<string, Concept>();
  for (const item of items) {
    const key = item.topic?.slug ?? '';
    const concept = byTopic.get(key) ?? { slug: item.topic?.slug ?? null, name: item.topic?.name ?? '', field: item.topic?.field ?? null, counts: {} };
    concept.counts[item.kind] = (concept.counts[item.kind] ?? 0) + 1;
    byTopic.set(key, concept);
  }
  return [...byTopic.values()].filter((concept) => concept.slug).sort((a, b) => a.name.localeCompare(b.name));
}

const styles = StyleSheet.create({
  body: { paddingTop: space.md, paddingBottom: space.x5 },
});
