import type { BriefVideo } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { FilmSlate } from '@/ui/icons';
import { PartLabel, Slab } from './parts';

/**
 * The Video tab while the explainer is being made: one yellow slab like the summary's sections,
 * saying it is coming, how long it will be and what it will cover, then one way on to the Summary.
 * No play button, scrubber or poster frame: nothing that suggests a video you could start.
 */
export function VideoPlaceholder({ video, onReadSummary }: { video: BriefVideo; onReadSummary: () => void }) {
  const t = useT();
  return (
    <View style={styles.wrap}>
      <Slab title={t('brief.videoHeading')}>
        <ComingSoon minutes={video.minutes} />
        <View style={styles.covers}>
          <PartLabel>{t('brief.videoCovers')}</PartLabel>
          {video.beats.map((beat, index) => (
            <View key={beat} style={styles.beat}>
              <AppText variant="bodyStrong" style={[styles.beatNumber, { fontFamily: displayFamily('latin') }]}>
                {index + 1}
              </AppText>
              <AppText variant="reading" style={styles.flex}>
                {beat}
              </AppText>
            </View>
          ))}
        </View>
      </Slab>
      <Animated.View entering={FadeInDown.duration(280).delay(120)}>
        <Button label={t('brief.readSummary')} kind="secondary" block onPress={onReadSummary} />
      </Animated.View>
    </View>
  );
}

/** "Coming soon · 1–2 min". Its own component so the glyph takes the card's ink (white card in dark). */
function ComingSoon({ minutes }: { minutes: BriefVideo['minutes'] }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.status} accessible accessibilityLabel={t('brief.comingSoon', minutes)}>
      <FilmSlate size={24} color={colors.text} weight="bold" />
      <AppText variant="lead" style={styles.flex}>
        {t('brief.comingSoon', minutes)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: space.lg, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  covers: { gap: space.sm },
  beat: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  beatNumber: { width: 16, fontSize: 15, lineHeight: 23 },
});
