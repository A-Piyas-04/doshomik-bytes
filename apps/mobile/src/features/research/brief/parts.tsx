import type { BriefSource } from '@doshomik/shared/papers';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { openExternal } from '@/lib/share';
import { useColors, useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import type { Palette } from '@/theme/tokens';
import type { TypeName } from '@/theme/typography';
import { AppText } from '@/ui/AppText';
import { ArrowUpRight } from '@/ui/icons';
import { Tap } from '@/ui/Tap';

/**
 * Text with `**key terms**` set in bold ink. Everything else keeps the variant and tone, so a bold
 * run stands out by weight, never by a new colour.
 */
export function RichText({ text, variant = 'reading', tone = 'text' }: { text: string; variant?: TypeName; tone?: keyof Palette }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  if (parts.length === 1) {
    return (
      <AppText variant={variant} tone={tone}>
        {text}
      </AppText>
    );
  }
  return (
    <AppText variant={variant} tone={tone}>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <AppText key={index} variant={variant} weight="bold" tone="text">
            {part}
          </AppText>
        ) : (
          part
        ),
      )}
    </AppText>
  );
}

/**
 * A small label above a block ("THE PROBLEM", "HOW IT WAS TESTED"): the app's mono label, a step up
 * from `meta` so it stays easy to read on a phone.
 */
export function Kicker({ children, tone = 'textSecondary' }: { children: string; tone?: keyof Palette }) {
  return (
    <AppText variant="meta" tone={tone} style={styles.kicker} accessibilityRole="header">
      {children}
    </AppText>
  );
}

/**
 * Where a chart or a point comes from, as a link to that page of the paper's PDF: "Redrawn from
 * Figure 2 · p. 3 ↗". It tells the reader the drawing is ours and the facts are the paper's.
 */
export function SourceLink({ source, pdfUrl, prefix }: { source: BriefSource; pdfUrl: string | null; prefix?: string }) {
  const t = useT();
  const colors = useColors();
  const label = [prefix ?? t('brief.redrawn', { label: source.label }), source.page ? t('brief.pageLink', { page: source.page }) : null]
    .filter(Boolean)
    .join(' · ');
  if (!pdfUrl) {
    return (
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
    );
  }
  const url = source.page ? `${pdfUrl}#page=${source.page}` : pdfUrl;
  return (
    <Tap
      onPress={() => void openExternal(url)}
      accessibilityRole="link"
      accessibilityHint={t('brief.openOriginalHint')}
      hitSlop={{ top: 8, bottom: 8 }}
      style={styles.source}
    >
      <AppText variant="caption" weight="semibold" tone="textSecondary">
        {label}
      </AppText>
      <ArrowUpRight size={12} color={colors.textSecondary} weight="bold" />
    </Tap>
  );
}

/**
 * A sunken well inside a section: the page colour, with its thicker edge on top instead of below,
 * so it reads as pressed into the white sheet. Wells hold figures, numbers and lists, never text you
 * tap, so nothing inside a section looks like a button.
 */
export function Well({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.well, { backgroundColor: colors.bg, borderColor: colors.border, borderTopColor: colors.edge }, style]}>{children}</View>;
}

/**
 * The firm edge of the brief's sheets (the five sections, the discussion, the video's cover list):
 * ink in the light theme, as on the lesson pages' paper sheets, and a light slate in the dark one,
 * where an ink edge would vanish. Rim 1.5 dp, ledge 4 dp: the page's strongest depth, so each
 * section reads as its own object (owner, 13 Dec 2026: "strong 3D effects").
 */
export function useSheetEdge(): string {
  const colors = useColors();
  const { scheme } = useTheme();
  return scheme === 'dark' ? colors.textTertiary : colors.text;
}

const styles = StyleSheet.create({
  kicker: { fontSize: 11.5, lineHeight: 15 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', minHeight: 24 },
  well: { borderRadius: radius.sm, borderWidth: 1, borderTopWidth: 2.5, padding: space.md, gap: space.sm },
});
