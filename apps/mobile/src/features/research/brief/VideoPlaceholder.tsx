import type { BriefVideo } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { FilmSlate } from '@/ui/icons';
import { block } from '@/ui/Raised';
import { Kicker, useSheetEdge } from './parts';

/**
 * The Video tab while the explainer is being made. A raised slate block says what is coming and
 * how long it will be, then what it will cover, then one way on to the Summary. There is no play
 * button, scrubber or poster frame: nothing that suggests a video you could start (owner, 13 Dec 2026).
 * The block is kept short so the cover list and the button stay on the first screen.
 */
export function VideoPlaceholder({ video, onReadSummary }: { video: BriefVideo; onReadSummary: () => void }) {
  const t = useT();
  const colors = useColors();
  const edge = useSheetEdge();
  return (
    <View style={styles.wrap}>
      <View
        style={[styles.slate, block(colors.bannerFace, colors.bannerEdge)]}
        accessible
        accessibilityLabel={`${t('brief.videoLabel')}. ${t('brief.videoTitle')}. ${t('brief.videoBody', video.minutes)}`}
      >
        <View style={styles.slateTop}>
          <AppText variant="meta" tone="bannerAccent" style={styles.kicker}>
            {t('brief.videoLabel')}
          </AppText>
          <FilmSlate size={22} color={colors.bannerAccent} />
        </View>
        <AppText variant="headline" tone="onBanner">
          {t('brief.videoTitle')}
        </AppText>
        <AppText variant="body" tone="onBanner">
          {t('brief.videoBody', video.minutes)}
        </AppText>
      </View>

      <View style={[styles.covers, { backgroundColor: colors.surface, borderColor: edge }]}>
        <Kicker tone="text">{t('brief.videoCovers')}</Kicker>
        {video.beats.map((beat, index) => (
          <View key={beat} style={styles.beat}>
            <AppText variant="bodyStrong" tone="accent" style={styles.beatNumber}>
              {index + 1}
            </AppText>
            <AppText variant="body" style={styles.flex}>
              {beat}
            </AppText>
          </View>
        ))}
      </View>

      <Button label={t('brief.readSummary')} kind="secondary" block onPress={onReadSummary} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: space.md, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  slate: { borderRadius: radius.md, padding: space.lg, gap: space.sm },
  slateTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.xs },
  kicker: { fontSize: 11.5, lineHeight: 15 },
  covers: { borderRadius: radius.md, borderWidth: 1.5, borderBottomWidth: 4, padding: space.md + 2, gap: space.sm },
  beat: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  beatNumber: { width: 14, fontSize: 15, lineHeight: 20 },
});
