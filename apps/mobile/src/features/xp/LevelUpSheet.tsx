import { StyleSheet, View } from 'react-native';
import { dismissLevelUp, useLevelUp, useMyXp, useSetTitle } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { localName } from './xp-text';

/**
 * Shown once when an action reaches a new level: the level and the alias it unlocks. Most people
 * show their level's alias automatically, so the new one is already on their profile; someone who
 * picked another alias is offered the new one instead. Mounted once at the root; onXpGain opens it.
 */
export function LevelUpSheet() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const pending = useLevelUp((s) => s.pending);
  const mine = useMyXp();
  const setTitle = useSetTitle();
  if (!pending) return null;
  const automatic = mine.data?.title_is_automatic ?? true;
  const seeProgress = () => {
    dismissLevelUp();
    go.progress();
  };

  return (
    <BottomSheet
      visible
      onClose={dismissLevelUp}
      footer={
        <View style={styles.actions}>
          {automatic ? (
            <>
              <Button label={t('common.done')} block onPress={dismissLevelUp} />
              <Button label={t('xp.seeProgress')} kind="ghost" block onPress={seeProgress} />
            </>
          ) : (
            <>
              <Button
                label={t('xp.showIt')}
                block
                loading={setTitle.isPending}
                onPress={() => setTitle.mutate(null, { onSettled: dismissLevelUp })}
              />
              <Button label={t('xp.notNow')} kind="ghost" block onPress={dismissLevelUp} />
            </>
          )}
        </View>
      }
    >
      <View style={styles.body} accessibilityLiveRegion="polite">
        <AppText variant="meta" style={{ color: colors.highlightText }}>
          {t('xp.levelN', { n: pending.level })}
        </AppText>
        <AppText variant="display" style={{ color: colors.highlightText }} accessibilityRole="header">
          {localName(pending.title, lang)}
        </AppText>
        <AppText variant="body" tone="textSecondary">
          {automatic ? t('xp.levelUpShown') : t('xp.levelUpBody')}
        </AppText>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.lg, gap: space.xs },
  actions: { gap: space.xs },
});
