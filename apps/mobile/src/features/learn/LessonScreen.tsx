import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ApiError } from '@/api/client';
import { useCompleteLearnItem, useCourse, useLearnItem, useSaveProgress } from '@/api/learn';
import type { LearnItem, LearnItemDetail } from '@/api/types';
import { useT } from '@/i18n';
import { hostOf, openExternal } from '@/lib/share';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowUpRight, Article, CaretLeft, CaretRight, Check, PlayCircle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { HtmlLesson } from './HtmlLesson';
import { LessonVideo } from './LessonVideo';
import { KIND_LABEL, useKindLine } from './rows';

/** True when the URL is a file a player can stream (our HLS, or an mp4 link). */
const playable = (url: string) => /\.(m3u8|mp4|webm|mov)(\?|$)/i.test(url);

/** Interactive and diagram lessons are an HTML page; the item's text is what to try or look for. */
const isPage = (item: LearnItemDetail): item is LearnItemDetail & { html: string } => (item.kind === 'interactive' || item.kind === 'diagram') && !!item.html;

/**
 * One lesson or note: the concept it belongs to, the title, the media, the text. An interactive
 * or diagram lesson puts its text first, as the instruction, then its page at full width. At the
 * bottom, Mark as done (which pays XP the first time), or inside a course, Previous · 4 of 8 · Next.
 */
export function LessonScreen({ id, courseId, step }: { id: string; courseId?: string; step?: number }) {
  const t = useT();
  const colors = useColors();
  const item = useLearnItem(id);
  const complete = useCompleteLearnItem();
  const course = useCourse(courseId ?? '', !!courseId);
  const progress = useSaveProgress(courseId ?? '');
  const kindLine = useKindLine();
  const area = useArea(item.data?.topic?.field);

  if (item.isPending) {
    return (
      <View style={[styles.root, { backgroundColor: colors.surface }]}>
        <ScreenHeader surface />
        <Pulse style={styles.skeleton}>
          <Bone width="30%" height={10} />
          <Bone width="80%" height={24} />
          <Bone width="100%" height={200} />
        </Pulse>
      </View>
    );
  }
  if (item.isError || !item.data) {
    const missing = item.error instanceof ApiError && item.error.status === 404;
    return (
      <View style={[styles.root, { backgroundColor: colors.surface }]}>
        <ScreenHeader surface />
        {missing ? <EmptyState icon={Article} message={t('post.unavailable')} /> : <ErrorState onRetry={() => void item.refetch()} />}
      </View>
    );
  }

  const data = item.data;
  const done = data.completed_by_me;
  const inCourse = !!courseId && !!step && !!course.data;

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <ScreenHeader surface title={inCourse ? course.data!.title : t(KIND_LABEL[data.kind] ?? 'learn.lesson')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          {data.topic ? (
            <Tap onPress={() => go.topic(data.topic!.slug)} hitSlop={8} style={styles.topic}>
              <AppText variant="label" weight="semibold" style={{ color: area.ink }}>
                {data.topic.name}
              </AppText>
            </Tap>
          ) : null}
          <AppText variant="display" accessibilityRole="header">
            {data.title}
          </AppText>
          <AppText variant="caption" tone="textSecondary">
            {kindLine(data)}
          </AppText>
        </View>
        {isPage(data) ? (
          <>
            {data.body ? (
              <View style={styles.instruction}>
                <AppText variant="body">{data.body}</AppText>
              </View>
            ) : null}
            <HtmlLesson html={data.html} title={data.title} />
          </>
        ) : (
          <>
            <Media item={data} />
            {data.body ? (
              <View style={styles.body}>
                <AppText variant="reading">{data.body}</AppText>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <View style={[styles.bar, { borderTopColor: colors.divider }]}>
        {inCourse ? (
          <CourseStepper
            step={step!}
            total={course.data!.items.length}
            saving={progress.isPending}
            onPrevious={() => {
              const prev = course.data!.items[step! - 2];
              if (prev) go.courseStep(prev.id, { id: courseId!, step: step! - 1 });
            }}
            onNext={() => {
              const next = course.data!.items[step!];
              const reached = course.data!.my_progress?.last_position ?? 0;
              const save = (after: () => void) => (step! > reached ? progress.mutate(step!, { onSuccess: after }) : after());
              if (next) save(() => go.courseStep(next.id, { id: courseId!, step: step! + 1 }));
              else save(() => router.back());
            }}
          />
        ) : done ? (
          <View style={styles.doneRow}>
            <Check size={18} weight="bold" color={colors.accent} />
            <AppText variant="bodyStrong" tone="accent" style={styles.flex}>
              {t('learn.done')}
            </AppText>
            <Button label={t('learn.undo')} kind="ghost" size="sm" accessibilityLabel={t('learn.undoDone')} onPress={() => complete.mutate({ id, done: false })} />
          </View>
        ) : (
          <Button label={t('learn.markDone')} block onPress={() => complete.mutate({ id, done: true })} />
        )}
      </View>
    </View>
  );
}

/** Inside a course: Previous · 4 of 8 · Next. Next records the step reached (and its XP). */
function CourseStepper({ step, total, saving, onPrevious, onNext }: { step: number; total: number; saving: boolean; onPrevious: () => void; onNext: () => void }) {
  const t = useT();
  return (
    <View style={styles.stepper}>
      <Button label={t('common.previous')} icon={CaretLeft} kind="secondary" size="sm" disabled={step <= 1} onPress={onPrevious} />
      <AppText variant="mono" tone="textSecondary" style={styles.stepText}>
        {t('learn.stepOf', { n: step, total })}
      </AppText>
      <Button label={step >= total ? t('learn.finish') : t('common.next')} trailingIcon={step >= total ? undefined : CaretRight} size="sm" loading={saving} onPress={onNext} />
    </View>
  );
}

function Media({ item }: { item: LearnItem }) {
  const t = useT();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const mediaWidth = Math.min(width, 720);
  const source = item.media?.url ?? item.media_url;
  if (!source) return null;

  if (item.kind === 'image') {
    return (
      <Tap onPress={() => go.image(item.media?.full_url ?? source)} accessibilityLabel={item.title}>
        <Image source={{ uri: source }} style={{ width: mediaWidth, height: mediaWidth * 0.66, backgroundColor: colors.bg }} contentFit="contain" />
      </Tap>
    );
  }
  if (item.kind === 'video' && playable(source)) {
    const aspect = item.media?.width && item.media.height ? item.media.width / item.media.height : 16 / 9;
    return <LessonVideo uri={source} poster={item.media?.thumbnail_url ?? null} aspect={aspect} />;
  }
  // An outside video page (YouTube, Coursera…): open it where it lives.
  return (
    <View style={[styles.external, { borderColor: colors.divider, backgroundColor: colors.bg }]}>
      <PlayCircle size={32} color={colors.textSecondary} />
      <AppText variant="body" tone="textSecondary" style={styles.flex} numberOfLines={1}>
        {hostOf(source)}
      </AppText>
      <Button label={t('learn.watchOn', { site: hostOf(source) })} trailingIcon={ArrowUpRight} size="sm" onPress={() => void openExternal(source)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  skeleton: { padding: layout.screenPadding, gap: space.md },
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, paddingBottom: space.lg, gap: space.xs },
  topic: { alignSelf: 'flex-start' },
  instruction: { paddingHorizontal: layout.screenPadding, paddingBottom: space.lg, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  body: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  external: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginHorizontal: layout.screenPadding,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    padding: space.md,
  },
  bar: { paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepText: { flex: 1, textAlign: 'center' },
});
