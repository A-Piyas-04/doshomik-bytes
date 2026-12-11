import { StyleSheet, View } from 'react-native';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import { space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { FigureView } from './FigureView';
import { figuresFor, partHasContent, partNumber, type SummaryPart } from './sections';

function Paragraphs({ items, lead }: { items: string[]; lead?: boolean }) {
  return (
    <View style={styles.stack}>
      {items.map((item, index) => (
        <AppText key={index} variant={lead && index === 0 ? 'lead' : 'reading'}>
          {item}
        </AppText>
      ))}
    </View>
  );
}

/** Numbered items, mono numbers in the area's ink. Part 04 sets its first question as the lead. */
function Items({ items, ink, leadFirst }: { items: string[]; ink: string; leadFirst?: boolean }) {
  return (
    <View style={styles.items}>
      {items.map((item, index) => (
        <View key={index} style={styles.item}>
          <AppText variant="mono" style={[styles.itemNumber, { color: ink }]}>
            {partNumber(index + 1)}
          </AppText>
          <AppText variant={leadFirst && index === 0 ? 'lead' : 'reading'} style={styles.flex}>
            {item}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * One part of the paper, as both the part's sheet and the View all page show it: its text, then
 * the figures that belong to it (all of them in part 09).
 */
export function SectionBody({ part, card, ink, onOpenFigure }: { part: SummaryPart; card: CardContent; ink: string; onOpenFigure: (url: string) => void }) {
  const t = useT();
  if (!partHasContent(card, part)) {
    return (
      <AppText variant="body" tone="textSecondary">
        {t('part.notWritten')}
      </AppText>
    );
  }

  const items = (section: (typeof part.reads)[number]) => card.sections[section] ?? [];
  const figures = figuresFor(card, part);
  const [main, ...more] = part.reads;
  const mainItems = main ? items(main) : [];

  return (
    <View style={styles.body}>
      {mainItems.length ? (
        part.shape === 'list' ? (
          <Items items={mainItems} ink={ink} leadFirst={part.key === 'questions'} />
        ) : (
          <Paragraphs items={mainItems} lead={part.key === 'key_idea'} />
        )
      ) : null}
      {/* Part 08 reads findings, then how they were measured. */}
      {more.map((section) =>
        items(section).length ? (
          <View key={section} style={styles.stack}>
            <AppText variant="meta" tone="textTertiary" accessibilityRole="header">
              {t('part.howMeasured')}
            </AppText>
            <Paragraphs items={items(section)} />
          </View>
        ) : null,
      )}
      {figures.map((figure) => (
        <FigureView key={figure.id} figure={figure} onOpen={onOpenFigure} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.xxl },
  stack: { gap: space.md },
  items: { gap: space.md },
  item: { flexDirection: 'row', gap: space.md },
  itemNumber: { width: 22, paddingTop: 3 },
  flex: { flex: 1 },
});
