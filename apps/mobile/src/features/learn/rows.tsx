import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Course, LearnItem, Ref } from '@/api/types';
import { useFields } from '@/api/research';
import { useRuleXp } from '@/api/xp';
import { countKey, useLang, useT, type MessageKey } from '@/i18n';
import { hostOf } from '@/lib/share';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowUpRight, Article, CaretRight, Check, FlowArrow, HandTap, ImageGlyph, PlayCircle, type IconComponent } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { ProgressBar } from '../xp/LevelMeter';
import { fieldName } from '../fields';

export const KIND_ICON: Record<string, IconComponent> = { video: PlayCircle, image: ImageGlyph, text: Article, interactive: HandTap, diagram: FlowArrow };
export const KIND_LABEL: Record<string, MessageKey> = {
  video: 'learn.video',
  image: 'learn.figure',
  text: 'learn.note',
  interactive: 'learn.interactive',
  diagram: 'learn.diagram',
};

/** "Video · 4 min", "Note". */
export function useKindLine(): (item: Pick<LearnItem, 'kind' | 'duration_seconds'>) => string {
  const t = useT();
  return (item) => {
    const minutes = item.duration_seconds ? t('common.minutes', { n: Math.max(1, Math.round(item.duration_seconds / 60)) }) : null;
    return [t(KIND_LABEL[item.kind] ?? 'learn.lesson'), minutes].filter(Boolean).join(' · ');
  };
}

/** The most XP one of our courses can pay: each lesson, halfway (2 steps or more) and finishing. */
export function useCourseXp(): (steps: number) => number {
  const xpOf = useRuleXp();
  return (steps) => steps * xpOf('learn_item.completed') + (steps >= 2 ? xpOf('course.halfway') : 0) + (steps > 0 ? xpOf('course.completed') : 0);
}

/**
 * The area's name in its own colour: the one place an area colour shows in a Learn row. Takes the
 * area by slug (topics carry only the slug) and names it from the cached list of areas.
 */
export function AreaName({ slug, variant = 'caption', separator }: { slug: string | null | undefined; variant?: 'caption' | 'label'; separator?: boolean }) {
  const lang = useLang();
  const area = useArea(slug);
  const fields = useFields();
  const field: Ref | undefined = fields.data?.find((f) => f.slug === slug);
  if (!slug || !field) return null;
  return (
    <>
      <AppText variant={variant} weight="semibold" style={{ color: area.ink }} numberOfLines={1}>
        {fieldName(field, lang)}
      </AppText>
      {separator ? (
        <AppText variant={variant} tone="textTertiary">
          ·
        </AppText>
      ) : null}
    </>
  );
}

/** A lesson or note: its kind glyph, the title, the kind and length. */
export const LessonRow = memo(function LessonRow({ item, done }: { item: Pick<LearnItem, 'id' | 'title' | 'kind' | 'duration_seconds'>; done?: boolean }) {
  const colors = useColors();
  const kindLine = useKindLine();
  const Icon = KIND_ICON[item.kind] ?? Article;
  return (
    <Tap feedback="fill" onPress={() => go.lesson(item.id)} style={styles.row}>
      <Icon size={20} color={colors.textSecondary} />
      <View style={styles.text}>
        <AppText variant="body" weight="medium" numberOfLines={2}>
          {item.title}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {kindLine(item)}
        </AppText>
      </View>
      {done ? <Check size={18} weight="bold" color={colors.accent} /> : null}
    </Tap>
  );
});

/**
 * A course. Ours: the area, lesson count and what it can pay, then how far you got (a thin bar
 * once started, a check when finished). Outside: the site it runs on and its XP for finishing.
 */
export const CourseRow = memo(function CourseRow({ course }: { course: Course }) {
  const t = useT();
  const colors = useColors();
  const courseXp = useCourseXp();
  const xpOf = useRuleXp();
  const outside = !!course.external_url;
  const done = !!course.my_progress?.completed_at;
  const reached = course.my_progress?.last_position ?? 0;
  const started = !outside && !!course.my_progress && !done;
  const reward = outside ? xpOf('external_course.completed') : courseXp(course.item_count);

  return (
    <Tap feedback="fill" onPress={() => go.course(course.id)} style={styles.course} accessibilityLabel={course.title}>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {course.title}
        </AppText>
        <View style={styles.meta}>
          <AreaName slug={course.field?.slug} separator />
          {outside ? (
            <>
              <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
                {hostOf(course.external_url!)}
              </AppText>
              <ArrowUpRight size={12} weight="bold" color={colors.textSecondary} />
            </>
          ) : (
            <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
              {[t(countKey(course.item_count, 'learn.lessonOne', 'learn.lessonCount'), { n: course.item_count }), reward && !done ? t('learn.upToXp', { n: reward }) : null].filter(Boolean).join(' · ')}
            </AppText>
          )}
        </View>
        {started ? <ProgressBar value={course.item_count ? reached / course.item_count : 0} height={3} style={styles.bar} /> : null}
      </View>
      <View style={styles.trailing}>
        {done ? (
          <View accessible accessibilityLabel={t('learn.completed')}>
            <Check size={18} weight="bold" color={colors.accent} />
          </View>
        ) : started ? (
          <AppText variant="mono" tone="text">{`${reached}/${course.item_count}`}</AppText>
        ) : outside && reward ? (
          <AppText variant="mono" style={{ color: colors.highlightText }}>{`+${reward}`}</AppText>
        ) : (
          <CaretRight size={16} color={colors.textTertiary} />
        )}
      </View>
    </Tap>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 56 },
  course: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  text: { flex: 1, gap: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  shrink: { flexShrink: 1 },
  bar: { marginTop: space.xs, maxWidth: 200 },
  trailing: { minWidth: 32, alignItems: 'flex-end' },
});
