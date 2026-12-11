import { StyleSheet, View } from 'react-native';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import { layout } from '@/theme/tokens';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { ArrowLeft, ArrowRight } from '@/ui/icons';
import { SectionBody } from './SectionBody';
import { PART_COUNT, PARTS, partNumber } from './sections';

interface SectionSheetProps {
  card: CardContent;
  /** The open part's index (0–10), or null when closed. */
  index: number | null;
  ink: string;
  onChange: (index: number) => void;
  onClose: () => void;
  onOpenFigure: (url: string) => void;
}

/**
 * One part of the paper in a sheet: "04 / 11", its title and guide, a ✕, the part itself, and
 * Previous and Next to walk the parts in order without going back to the binder.
 */
export function SectionSheet({ card, index, ink, onChange, onClose, onOpenFigure }: SectionSheetProps) {
  const t = useT();
  const part = index === null ? null : PARTS[index];
  if (!part || index === null) return null;
  const previous = index > 0 ? PARTS[index - 1]! : null;
  const next = index < PART_COUNT - 1 ? PARTS[index + 1]! : null;
  return (
    <BottomSheet
      visible
      onClose={onClose}
      closeButton
      contentKey={part.key}
      maxHeight="88%"
      eyebrow={`${partNumber(part.n)} / ${PART_COUNT}`}
      title={t(part.title)}
      subtitle={t(part.guide)}
      footer={
        <View style={styles.footer}>
          {previous ? (
            <Button kind="ghost" size="sm" icon={ArrowLeft} label={t('part.previous')} accessibilityHint={t(previous.title)} onPress={() => onChange(index - 1)} />
          ) : (
            <View />
          )}
          {next ? (
            <Button kind="ghost" size="sm" trailingIcon={ArrowRight} label={t('part.next')} accessibilityHint={t(next.title)} onPress={() => onChange(index + 1)} />
          ) : null}
        </View>
      }
    >
      <View style={styles.body}>
        <SectionBody part={part} card={card} ink={ink} onOpenFigure={onOpenFigure} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
