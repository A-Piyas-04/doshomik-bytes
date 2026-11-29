import { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useCourse, useCourses, useLearnItems, useMyCourses } from '@/api/learn';
import type { Course, LearnItem } from '@/api/types';
import { countKey, useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Article, CaretRight, GraduationCap } from '@/ui/icons';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ProgressBar } from '../xp/LevelMeter';
import { fieldName } from '../fields';
import { AreaName, CourseRow } from './rows';
import { Heading, Rows } from './Section';

/**
 * Study: where you left off (or where to start), our courses, free courses elsewhere, then the
 * concepts that have lessons. Lists are rows on one surface; the single ink block is the next step.
 */
export function StudyPane({ field }: { field: string | undefined }) {
  const t = useT();
  const colors = useColors();
  const mine = useMyCourses();
  const courses = useCourses(field);
  const items = useLearnItems({ field });

  const ours = courses.items.filter((course) => !course.external_url);
  const outside = courses.items.filter((course) => !!course.external_url);
  const resume = mine.items.find((course) => !course.external_url && !course.my_progress?.completed_at && (course.my_progress?.last_position ?? 0) > 0);
  const startWith = resume ? undefined : ours.find((course) => !course.my_progress);

  const concepts = useMemo(() => groupByConcept(items.items), [items.items]);

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={courses.isRefetching || items.isRefetching}
          onRefresh={() => {
            void courses.refetch();
            void items.refetch();
            void mine.refetch();
          }}
          tintColor={colors.accent}
        />
      }
    >
      {resume ? <UpNext course={resume} /> : startWith ? <UpNext course={startWith} fresh /> : null}

      {courses.isPending ? <RowsSkeleton rows={3} /> : null}
      {courses.isError ? <ErrorState onRetry={() => void courses.refetch()} /> : null}

      {ours.length ? (
        <>
          <Heading label={t('learn.courses')} />
          <Rows>
            {ours.map((course, index) => (
              <View key={course.id}>
                {index > 0 ? <Divider /> : null}
                <CourseRow course={course} />
              </View>
            ))}
          </Rows>
        </>
      ) : null}

      {outside.length ? (
        <>
          <Heading label={t('learn.freeElsewhere')} />
          <Rows>
            {outside.map((course, index) => (
              <View key={course.id}>
                {index > 0 ? <Divider /> : null}
                <CourseRow course={course} />
              </View>
            ))}
          </Rows>
        </>
      ) : null}

      {!courses.isPending && !courses.isError && courses.items.length === 0 ? <EmptyState icon={GraduationCap} message={t('learn.noCourses')} /> : null}

      <Heading label={t('learn.concepts')} />
      {items.isPending ? <RowsSkeleton rows={3} /> : null}
      {!items.isPending && concepts.length === 0 ? <EmptyState icon={Article} message={t('learn.empty')} /> : null}
      {concepts.length ? (
        <Rows>
          {concepts.map((concept, index) => (
            <View key={concept.slug ?? 'none'}>
              {index > 0 ? <Divider /> : null}
              <ConceptRow concept={concept} />
            </View>
          ))}
        </Rows>
      ) : null}
    </ScrollView>
  );
}

/**
 * The one ink block: the course you're in, with the next step by name, or the first course to
 * start. The whole block opens the course.
 */
function UpNext({ course, fresh }: { course: Course; fresh?: boolean }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const detail = useCourse(course.id, !fresh);
  const reached = course.my_progress?.last_position ?? 0;
  const next = detail.data?.items[reached];
  const label = fresh ? t('learn.startWith') : t('learn.continue');
  const meta = [label, course.field ? fieldName(course.field, lang) : null].filter(Boolean).join(' · ');

  return (
    <Tap onPress={() => go.course(course.id)} style={[styles.upNext, { backgroundColor: colors.banner }]} accessibilityLabel={`${label}: ${course.title}`}>
      <AppText variant="meta" style={{ color: colors.onBanner }}>
        {meta}
      </AppText>
      <AppText variant="title" style={{ color: colors.onBanner }} numberOfLines={2}>
        {course.title}
      </AppText>
      {next ? (
        <AppText variant="body" style={{ color: colors.onBanner }} numberOfLines={1}>
          {t('learn.nextStep', { n: next.step, title: next.title })}
        </AppText>
      ) : null}
      <View style={styles.upNextFoot}>
        {fresh ? (
          <AppText variant="label" style={[styles.flex, { color: colors.onBanner }]}>
            {t(countKey(course.item_count, 'learn.lessonOne', 'learn.lessonCount'), { n: course.item_count })}
          </AppText>
        ) : (
          <>
            <ProgressBar value={course.item_count ? reached / course.item_count : 0} color={colors.onBanner} track={colors.textSecondary} height={3} style={styles.flex} />
            <AppText variant="mono" style={{ color: colors.onBanner }}>
              {`${reached}/${course.item_count}`}
            </AppText>
          </>
        )}
        <View style={styles.go}>
          <AppText variant="label" weight="semibold" style={{ color: colors.onBanner }}>
            {fresh ? t('learn.start') : t('learn.continue')}
          </AppText>
          <CaretRight size={14} weight="bold" color={colors.onBanner} />
        </View>
      </View>
    </Tap>
  );
}

interface Concept {
  slug: string | null;
  name: string;
  field: string | null;
  counts: Record<string, number>;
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

/** A concept with lessons: its name, its area, and what kinds of lessons it has. Opens the topic. */
function ConceptRow({ concept }: { concept: Concept }) {
  const t = useT();
  const colors = useColors();
  const kinds = [
    concept.counts.video ? t(countKey(concept.counts.video, 'learn.videoOne', 'learn.videos'), { n: concept.counts.video }) : null,
    concept.counts.text ? t(countKey(concept.counts.text, 'learn.noteOne', 'learn.notes'), { n: concept.counts.text }) : null,
    concept.counts.image ? t(countKey(concept.counts.image, 'learn.figureOne', 'learn.figures'), { n: concept.counts.image }) : null,
  ].filter(Boolean);
  return (
    <Tap feedback="fill" onPress={() => go.topic(concept.slug!)} style={styles.concept}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {concept.name}
        </AppText>
        <View style={styles.conceptMeta}>
          <AreaName slug={concept.field} separator />
          <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
            {kinds.join(', ')}
          </AppText>
        </View>
      </View>
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: space.x5 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  upNext: { marginHorizontal: layout.screenPadding, marginTop: space.lg, padding: space.lg, borderRadius: radius.md, gap: space.xs },
  upNextFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm },
  go: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  concept: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  conceptMeta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
