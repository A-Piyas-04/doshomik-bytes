import type { BriefSection, BriefSectionKey, PaperBrief } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import { useLang, useT, type MessageKey } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { BLOCK } from '@/ui/Raised';
import { BlockView } from './blocks';
import { useSheetEdge } from './parts';

const TITLE: Record<BriefSectionKey, MessageKey> = {
  problem: 'brief.problem',
  method: 'brief.method',
  data: 'brief.data',
  results: 'brief.results',
  limits: 'brief.limits',
};

/**
 * One of the five sections: a white sheet standing on a 4 dp ledge, on the page colour, so each
 * section is its own object. Its head is a band in the page colour (number, title, the section's
 * point in serif) and its blocks follow on white, all open: nothing to tap to read.
 */
export function BriefSectionView({ section, n, pdfUrl }: { section: BriefSection; n: number; pdfUrl: string | null }) {
  const t = useT();
  const colors = useColors();
  const edge = useSheetEdge();
  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: edge }]}>
      <View style={[styles.head, { backgroundColor: colors.bg, borderBottomColor: colors.edge }]}>
        <View style={styles.titleRow}>
          <AppText variant="title" tone="accent" style={styles.number}>
            {String(n).padStart(2, '0')}
          </AppText>
          <AppText variant="title" accessibilityRole="header" style={styles.flex}>
            {t(TITLE[section.key])}
          </AppText>
        </View>
        <AppText variant="paperRow" style={styles.lead}>
          {section.lead}
        </AppText>
      </View>
      <View style={styles.body}>
        {section.blocks.map((block, index) => (
          <BlockView key={`${block.kind}-${index}`} block={block} pdfUrl={pdfUrl} />
        ))}
      </View>
    </View>
  );
}

/**
 * The Summary tab of a paper with a brief: the five sections one after another, every word in view,
 * then where the numbers were checked. The page scrolls; nothing opens.
 */
export function BriefSummary({ brief, pdfUrl }: { brief: PaperBrief; pdfUrl: string | null }) {
  const t = useT();
  const lang = useLang();
  return (
    <View style={styles.list}>
      {lang !== brief.lang ? (
        <AppText variant="caption" tone="textSecondary">
          {t('brief.onlyEnglish')}
        </AppText>
      ) : null}
      {brief.sections.map((section, index) => (
        <BriefSectionView key={section.key} section={section} n={index + 1} pdfUrl={pdfUrl} />
      ))}
      <AppText variant="caption" tone="textSecondary" style={styles.checked}>
        {t('brief.checked', { version: brief.checkedAgainst })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: space.md + 2, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  section: { borderRadius: radius.md, borderWidth: BLOCK.side, borderBottomWidth: BLOCK.bottom, overflow: 'hidden' },
  head: { paddingHorizontal: space.md + 2, paddingTop: space.md, paddingBottom: space.md, gap: space.xs, borderBottomWidth: 1 },
  titleRow: { flexDirection: 'row', gap: space.sm, alignItems: 'baseline' },
  number: { minWidth: 24 },
  lead: { fontSize: 16, lineHeight: 22 },
  body: { paddingHorizontal: space.md + 2, paddingTop: space.md, paddingBottom: space.md + 2, gap: space.md + 2 },
  checked: { paddingHorizontal: space.xs },
});
