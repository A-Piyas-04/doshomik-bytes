import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useComments, useMe, type Thread } from '@/api/social';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { PaperPlaneTilt } from '@/ui/icons';
import { RowsSkeleton } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { CommentRow } from '../../social/CommentRow';
import { CommentsSheet } from '../../social/CommentsSheet';
import { useCommentMenu } from '../../social/CommentThread';
import { Slab } from './parts';

/** How many of the newest comments the summary shows before "See all". */
const PREVIEW = 3;
/** The panel's own height changes (loading → rows, a row added or removed) glide instead of jumping. */
const GLIDE = LinearTransition.duration(240);

/**
 * The paper's discussion at the end of its Summary: the same thread, data and rules as the
 * discussion screen, as the page's last slab. The composer row and "See all" open the whole thread
 * in a sheet that slides up over the page (and slides away again), with the composer focused when
 * you came to write. The newest comments show here with Reply and the long-press menu (delete
 * yours, report others'); rows fade in and out, and the skeleton fades into them.
 */
export function DiscussionPanel({ paperId }: { paperId: string }) {
  const t = useT();
  const colors = useColors();
  const thread: Thread = { kind: 'papers', id: paperId };
  const comments = useComments(thread);
  const onLongPress = useCommentMenu(thread);
  const [sheet, setSheet] = useState<{ focus: boolean } | null>(null);
  const preview = comments.items.slice(0, PREVIEW);
  const total = comments.items.length;
  const countLabel = total ? (comments.hasNextPage ? `${total}+` : String(total)) : null;
  const open = (focus: boolean) => setSheet({ focus });

  const count = countLabel ? (
    <View style={[styles.count, { borderColor: colors.onPractice }]}>
      <AppText variant="label" weight="bold" tone="onPractice" style={styles.countText}>
        {countLabel}
      </AppText>
    </View>
  ) : null;

  return (
    <>
      <Slab title={t('brief.discussion')} aside={count} order={5} bodyStyle={styles.body}>
        <ComposerRow onPress={() => open(true)} />

        <Animated.View layout={GLIDE}>
          {comments.isPending ? (
            <Animated.View key="loading" exiting={FadeOut.duration(150)} style={styles.loading}>
              <RowsSkeleton rows={2} avatar />
            </Animated.View>
          ) : comments.isError ? (
            <Animated.View key="error" entering={FadeIn.duration(200)} style={styles.message}>
              <AppText variant="body" tone="textSecondary" style={styles.flex}>
                {t('common.errorTitle')}
              </AppText>
              <Button label={t('common.retry')} kind="secondary" size="sm" onPress={() => void comments.refetch()} />
            </Animated.View>
          ) : preview.length === 0 ? (
            <Animated.View key="empty" entering={FadeIn.duration(200)} style={styles.message}>
              <AppText variant="body" tone="textSecondary">
                {t('brief.discussionEmpty')}
              </AppText>
            </Animated.View>
          ) : (
            <View style={[styles.rows, { borderTopColor: colors.briefDeep }]}>
              {preview.map((comment, index) => (
                <Animated.View key={comment.id} entering={FadeInDown.duration(240).delay(index * 60)} exiting={FadeOut.duration(160)} layout={GLIDE}>
                  <CommentRow comment={comment} onReply={() => open(true)} onLongPress={onLongPress} />
                </Animated.View>
              ))}
            </View>
          )}

          {total > PREVIEW || comments.hasNextPage ? (
            <Animated.View entering={FadeIn.duration(200)} style={[styles.foot, { borderTopColor: colors.briefDeep }]}>
              <Button label={t('brief.seeAllComments', { n: countLabel ?? '' })} kind="ghost" size="sm" onPress={() => open(false)} />
            </Animated.View>
          ) : null}
        </Animated.View>
      </Slab>

      <CommentsSheet thread={sheet ? thread : null} focus={sheet?.focus} title={t('brief.discussion')} count={total} onClose={() => setSheet(null)} />
    </>
  );
}

/** The composer row. Its own component so it reads the card's palette (white card in the dark theme). */
function ComposerRow({ onPress }: { onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const me = useMe();
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={t('brief.composer')} accessibilityHint={t('brief.composerHint')} style={styles.composer}>
      <Avatar url={me.data?.avatar_url} name={me.data?.display_name ?? me.data?.username ?? '?'} size={32} />
      <View style={[styles.field, { backgroundColor: colors.briefWell, borderColor: colors.briefRim }]}>
        <AppText variant="body" tone="textSecondary" numberOfLines={1} style={styles.flex}>
          {t('brief.composer')}
        </AppText>
        <PaperPlaneTilt size={18} color={colors.text} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 0, paddingTop: space.md, paddingBottom: space.xs, gap: space.xs },
  count: { minWidth: 26, height: 24, paddingHorizontal: 6, borderRadius: radius.xs, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  countText: { fontSize: 12, lineHeight: 16 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xs },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, borderRadius: radius.sm, borderWidth: 1.5, paddingHorizontal: space.md },
  message: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  loading: { paddingVertical: space.xs, marginTop: space.sm },
  rows: { borderTopWidth: 1.5, paddingVertical: space.xs, marginTop: space.sm },
  foot: { borderTopWidth: 1.5, paddingHorizontal: space.xs, paddingVertical: space.xs },
});
