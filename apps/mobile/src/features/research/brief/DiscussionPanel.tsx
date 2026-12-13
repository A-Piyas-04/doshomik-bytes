import { StyleSheet, View } from 'react-native';
import { useComments, useMe, type Thread } from '@/api/social';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { PaperPlaneTilt } from '@/ui/icons';
import { BLOCK } from '@/ui/Raised';
import { RowsSkeleton } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { CommentRow } from '../../social/CommentRow';
import { useCommentMenu } from '../../social/CommentThread';
import { useSheetEdge } from './parts';

/** How many of the newest comments the summary shows before "See all". */
const PREVIEW = 3;

/**
 * The paper's discussion at the end of its Summary: the same thread, data and rules as the
 * discussion screen, laid out compactly. The composer row opens that screen with the keyboard up,
 * where replies, long threads and the keyboard are already handled; the newest comments show here
 * with Reply, their replies and the long-press menu (delete yours, report others'). It sits on the
 * same ledge as the five sections, so it reads as the page's last section.
 */
export function DiscussionPanel({ paperId }: { paperId: string }) {
  const t = useT();
  const colors = useColors();
  const edge = useSheetEdge();
  const me = useMe();
  const thread: Thread = { kind: 'papers', id: paperId };
  const comments = useComments(thread);
  const onLongPress = useCommentMenu(thread);
  const preview = comments.items.slice(0, PREVIEW);
  const total = comments.items.length;
  const countLabel = total ? (comments.hasNextPage ? `${total}+` : String(total)) : null;
  const openThread = (focus?: boolean) => go.comments('papers', paperId, focus);

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: edge }]}>
      <View style={[styles.head, { backgroundColor: colors.bg, borderBottomColor: colors.edge }]}>
        <AppText variant="title" accessibilityRole="header" style={styles.flex}>
          {t('brief.discussion')}
        </AppText>
        {countLabel ? (
          <AppText variant="bodyStrong" tone="textSecondary">
            {countLabel}
          </AppText>
        ) : null}
      </View>

      <Tap
        onPress={() => openThread(true)}
        accessibilityRole="button"
        accessibilityLabel={t('brief.composer')}
        accessibilityHint={t('brief.composerHint')}
        style={styles.composer}
      >
        <Avatar url={me.data?.avatar_url} name={me.data?.display_name ?? me.data?.username ?? '?'} size={32} />
        <View style={[styles.field, { backgroundColor: colors.bg, borderColor: colors.border }]}>
          <AppText variant="body" tone="textTertiary" numberOfLines={1} style={styles.flex}>
            {t('brief.composer')}
          </AppText>
          <PaperPlaneTilt size={18} color={colors.textTertiary} />
        </View>
      </Tap>

      {comments.isPending ? (
        <RowsSkeleton rows={2} avatar />
      ) : comments.isError ? (
        <View style={styles.message}>
          <AppText variant="body" tone="textSecondary" style={styles.flex}>
            {t('common.errorTitle')}
          </AppText>
          <Button label={t('common.retry')} kind="secondary" size="sm" onPress={() => void comments.refetch()} />
        </View>
      ) : preview.length === 0 ? (
        <AppText variant="body" tone="textSecondary" style={styles.message}>
          {t('brief.discussionEmpty')}
        </AppText>
      ) : (
        <View style={[styles.comments, { borderTopColor: colors.divider }]}>
          {preview.map((comment) => (
            <CommentRow key={comment.id} comment={comment} onReply={() => openThread(true)} onLongPress={onLongPress} />
          ))}
        </View>
      )}

      {total > PREVIEW || comments.hasNextPage ? (
        <View style={[styles.foot, { borderTopColor: colors.divider }]}>
          <Button label={t('brief.seeAllComments', { n: countLabel ?? '' })} kind="ghost" size="sm" onPress={() => openThread()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: { borderRadius: radius.md, borderWidth: BLOCK.side, borderBottomWidth: BLOCK.bottom, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, paddingHorizontal: space.md + 2, paddingVertical: space.md, borderBottomWidth: 1 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md + 2, paddingVertical: space.md },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md },
  message: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md + 2, paddingBottom: space.lg },
  comments: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: space.xs },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.xs, paddingVertical: space.xs },
});
