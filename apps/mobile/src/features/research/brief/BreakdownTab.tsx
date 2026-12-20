import { BRIEF_SECTION_ORDER, type BriefSectionKey } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { MediaView } from '@/api/types';
import { useT, type MessageKey } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { FilmSlate } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { SECTION_TITLE } from './BriefSummary';
import { Slab } from './parts';
import { useTabSwap } from './useTabSwap';
import { Player } from './VideoTab';

/** The short name of each part on its button; the slab carries the full section title. */
const PART: Record<BriefSectionKey, MessageKey> = {
  problem: 'brief.part.problem',
  method: 'brief.part.method',
  data: 'brief.part.data',
  results: 'brief.part.results',
  limits: 'brief.part.limits',
};

export type SectionVideos = Partial<Record<BriefSectionKey, MediaView>>;

/**
 * The Breakdown tab of a brief paper (owner, 20 Dec 2026): the paper again, but as five short
 * portrait videos, 30–40 s each, one per section of the Summary, where the Video tab is one
 * overview of the whole paper. Frontend notes §44.
 *
 * - A row of five parts, short names only, each a small raised yellow block; the one playing is
 *   pressed in, a deeper yellow.
 * - Under it, one yellow slab titled like the Summary's section, holding that part's video
 *   (served by the API, paper_section_videos, §2.24 of the Prototype 2 notes) in the same player
 *   as the overview, or "coming soon" until the video is in.
 * - One player at a time: changing part swaps the slab, sliding the way you went, and the video
 *   starts over from its poster.
 * - A Next button walks the parts in order; on the last it leads on to the Summary.
 */
export function BreakdownTab({ videos, onReadSummary }: { videos: SectionVideos; onReadSummary: () => void }) {
  const t = useT();
  const swap = useTabSwap<BriefSectionKey>(BRIEF_SECTION_ORDER[0]!, BRIEF_SECTION_ORDER, true);
  const index = BRIEF_SECTION_ORDER.indexOf(swap.selected);
  const next = BRIEF_SECTION_ORDER[index + 1];
  const video = videos[swap.tab];
  const playable = video?.url ? { ...video, url: video.url } : null;

  return (
    <View style={styles.wrap}>
      <PartPicker selected={swap.selected} onChange={swap.change} />
      <Animated.View style={swap.style}>
        <Slab title={t(SECTION_TITLE[swap.tab])}>
          {/* Keyed by part, so each part gets a fresh player, starting from its poster. */}
          {playable ? <Player key={swap.tab} media={playable} /> : <PartComingSoon />}
        </Slab>
      </Animated.View>
      <Animated.View entering={FadeInDown.duration(280).delay(120)}>
        {next ? (
          <Button label={t('brief.nextPart', { part: t(PART[next]) })} kind="secondary" block onPress={() => swap.change(next)} />
        ) : (
          <Button label={t('brief.readSummary')} kind="secondary" block onPress={onReadSummary} />
        )}
      </Animated.View>
    </View>
  );
}

/** The five parts as small raised blocks in one row. Equal widths, so the row never wraps. */
function PartPicker({ selected, onChange }: { selected: BriefSectionKey; onChange: (part: BriefSectionKey) => void }) {
  const t = useT();
  const colors = useColors();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={t('brief.parts')} style={styles.picker}>
      {BRIEF_SECTION_ORDER.map((part) => {
        const on = part === selected;
        return (
          <Tap
            key={part}
            feedback="none"
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t(SECTION_TITLE[part])}
            onPress={() => onChange(part)}
            style={[
              styles.part,
              { borderColor: colors.briefRim, backgroundColor: on ? colors.briefDeep : colors.briefFace },
              on ? styles.partOn : null,
            ]}
          >
            <AppText variant="caption" weight={on ? 'bold' : 'semibold'} tone="onPractice" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {t(PART[part])}
            </AppText>
          </Tap>
        );
      })}
    </View>
  );
}

/** "Coming soon · 30–40 sec": its own component so the glyph takes the card's ink (white card in dark). */
function PartComingSoon() {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.status} accessible accessibilityLabel={t('brief.partComingSoon')}>
      <FilmSlate size={24} color={colors.text} weight="bold" />
      <AppText variant="lead" style={styles.flex}>
        {t('brief.partComingSoon')}
      </AppText>
    </View>
  );
}

/** The raised edge of a part: a 1.5 dp rim and a 3 dp ledge; pressed in, 1 dp and 2 dp lower. */
const LEDGE = 3;
const LEDGE_IN = 1;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: space.lg, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  // A fixed height, so pressing a part in moves its face, not the row.
  picker: { flexDirection: 'row', gap: space.xs + 2, height: 40 },
  part: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderBottomWidth: LEDGE,
  },
  partOn: { borderBottomWidth: LEDGE_IN, marginTop: LEDGE - LEDGE_IN, height: 40 - (LEDGE - LEDGE_IN) },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
