import { ScrollView, StyleSheet, View } from 'react-native';
import { useFields } from '@/api/research';
import { useLang, useT } from '@/i18n';
import { useAreaPalette } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tap } from '@/ui/Tap';
import { ALL, shortFieldName } from '../fields';

/**
 * The area filter for Learn: plain words in a scrolling row, the chosen one in ink with a 2 dp
 * underline in its area's colour. No chips: this is navigation, not a set of tags.
 */
export function AreaStrip({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const palette = useAreaPalette();
  const fields = useFields();
  const options = [{ value: ALL, label: t('common.all'), mark: colors.text }].concat(
    (fields.data ?? []).map((field) => ({ value: field.slug, label: shortFieldName(field, lang), mark: palette(field.slug).solid })),
  );

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="tablist">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Tap key={option.value} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onChange(option.value)} style={styles.tab}>
              <AppText variant="label" weight={selected ? 'semibold' : 'medium'} tone={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
                {option.label}
              </AppText>
              <View style={[styles.mark, { backgroundColor: selected ? option.mark : 'transparent' }]} />
            </Tap>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: layout.screenPadding - space.sm },
  tab: { height: 40, paddingHorizontal: space.sm, justifyContent: 'center' },
  mark: { position: 'absolute', left: space.sm, right: space.sm, bottom: 0, height: 2 },
});
