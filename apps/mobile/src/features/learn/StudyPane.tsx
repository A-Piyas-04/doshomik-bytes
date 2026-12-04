import { createElement, useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useCourse, useCourses, useLearnItems, useMyCourses } from '@/api/learn';
import type { Course, LearnItem } from '@/api/types';
import { countKey, useLang, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { ArrowRight, Article, Globe, GraduationCap } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { fieldName } from '../fields';
import { kindIcon, minutesOf } from './kinds';
import { ConceptRow, CourseRow, ROW_TEXT_INSET, useCourseXp, type Concept } from './rows';
import { Rows } from './Section';

export type StudyView = 'courses' | 'external' | 'concepts';

/**
 * Study, one sub-tab at a time. Courses: where you left off (or where to start), then our
 * courses. External free: free courses on other sites. Concepts: the concepts that have lessons.
 * Lists are rows on one surface; the single ink block is the next step.
 */
export function StudyPane({ view, field }: { view: StudyView; field: string | undefined }) {
  const t = useT();
  const colors = useColors();
  const mine = useMyCourses();
  const courses = useCourses(field);
  const items = useLearnItems({ field });

  const ours = courses.items.filter((course) => !course.external_url);
  const outside = courses.items.filter((course) => !!course.external_url);
  // The course in progress, within the area filter (so it never contradicts the list under it).
  const resume = mine.items.find(
    (course) =>
      !course.external_url &&
      !course.my_progress?.completed_at &&
      (course.my_progress?.last_position ?? 0) > 0 &&
      (!field || course.field?.slug === field),
  );
  const startWith = resume ? undefined : ours.find((course) => !course.my_progress);
  const concepts = useMemo(() => groupByConcept(items.items), [items.items]);
  const list = view === 'external' ? outside : ours;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={courses.isRefetching || items.isRefetching}
          onRefresh={() => {
            tick();
            void courses.refetch();
            void items.refetch();
            void mine.refetch();
          }}
          tintColor={colors.accent}
        />
      }
    >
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
          {view === 'courses' ? resume ? <ContinueCard course={resume} /> : startWith ? <ContinueCard course={startWith} fresh /> : null : null}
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
    </ScrollView>
  );
}

/**
 * The one ink block: the course you're in, or the first one to start. The course title leads (the
 * block's largest type, serif like every course title); under it the next lesson as its own line,
 * with its kind; then the progress in words and as a bar; then one clear action that opens that
 * lesson. The title opens the course.
 */
function ContinueCard({ course, fresh }: { course: Course; fresh?: boolean }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const courseXp = useCourseXp();
  const detail = useCourse(course.id);
  const reached = course.my_progress?.last_position ?? 0;
  const next = detail.data?.items[Math.min(reached, (detail.data?.items.length ?? 1) - 1)];
  const percent = course.item_count ? Math.round((reached / course.item_count) * 100) : 0;
  const eyebrow = [fresh ? t('learn.startWith') : t('learn.continueLearning'), course.field ? fieldName(course.field, lang) : null].filter(Boolean).join(' · ');
  const openNext = () => (next ? go.lesson(next.id, { id: course.id, step: next.step }) : go.course(course.id));
  const ink = { color: colors.onBanner };

  return (
    <View style={[styles.card, { backgroundColor: colors.banner }]}>
      <Tap feedback="none" onPress={() => go.course(course.id)} accessibilityLabel={`${eyebrow}: ${course.title}`} style={styles.head}>
        <AppText variant="label" weight="semibold" style={ink} numberOfLines={1}>
          {eyebrow}
        </AppText>
        <AppText variant="paperTitle" style={ink} numberOfLines={2}>
          {course.title}
        </AppText>
      </Tap>

      {next ? (
        <View style={styles.next}>
          {createElement(kindIcon(next.kind), { size: 22, color: colors.onBanner })}
          <View style={styles.flex}>
            <AppText variant="caption" style={ink} numberOfLines={1}>
              {[t('learn.upNextLesson', { n: next.step }), minutesOf(next, t)].filter(Boolean).join(' · ')}
            </AppText>
            <AppText variant="bodyStrong" style={ink} numberOfLines={2}>
              {next.title}
            </AppText>
          </View>
        </View>
      ) : null}

      {fresh ? (
        <AppText variant="caption" style={ink}>
          {[t(countKey(course.item_count, 'learn.lessonOne', 'learn.lessonCount'), { n: course.item_count }), courseXp(course.item_count) ? t('learn.upToXp', { n: courseXp(course.item_count) }) : null]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      ) : (
        <View style={styles.progress}>
          <View style={styles.progressLine}>
            <AppText variant="caption" style={ink}>
              {t('learn.lessonsDone', { done: reached, total: course.item_count })}
            </AppText>
            <AppText variant="mono" style={ink}>{`${percent}%`}</AppText>
          </View>
          <ProgressBar value={course.item_count ? reached / course.item_count : 0} color={colors.onBanner} track={colors.bannerTrack} />
        </View>
      )}

      <Tap onPress={openNext} style={[styles.action, { backgroundColor: colors.onBanner }]} accessibilityLabel={next ? `${fresh ? t('learn.startCourse') : t('learn.resume')}: ${next.title}` : undefined}>
        <AppText variant="bodyStrong" style={{ color: colors.banner }}>
          {fresh ? t('learn.startCourse') : t('learn.resume')}
        </AppText>
        <ArrowRight size={16} weight="bold" color={colors.banner} />
      </Tap>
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
  scroll: { paddingTop: space.md, paddingBottom: space.x5 },
  flex: { flex: 1, gap: space.xxs },
  card: { marginHorizontal: layout.screenPadding, marginBottom: space.lg, padding: space.lg, borderRadius: radius.md, gap: space.lg },
  head: { gap: space.xs },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  progress: { gap: space.sm },
  progressLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  action: { height: 44, borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
