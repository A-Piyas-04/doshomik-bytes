import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { LevelMeter } from '../xp/LevelMeter';
import { ALL } from '../fields';
import { AreaStrip } from './AreaStrip';
import { PracticePane } from './PracticePane';
import { StudyPane } from './StudyPane';

type Pane = 'study' | 'practice';

/**
 * The Learn tab: the title with your level (opens Progress), Study | Practice, and the area strip
 * both panes share.
 */
export function LearnScreen() {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [pane, setPane] = useState<Pane>('study');
  const [area, setArea] = useState(ALL);
  const field = area === ALL ? undefined : area;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <AppText variant="display" accessibilityRole="header">
          {t('learn.title')}
        </AppText>
        <LevelMeter />
      </View>
      <SegmentedTabs
        options={[
          { value: 'study', label: t('learn.study') },
          { value: 'practice', label: t('learn.practice') },
        ]}
        value={pane}
        onChange={setPane}
      />
      <AreaStrip value={area} onChange={setArea} />
      <View style={[styles.rule, { backgroundColor: colors.divider }]} />
      {pane === 'study' ? <StudyPane field={field} /> : <PracticePane field={field} />}
    </View>
  );
}

/** Practice on its own (`/practice`, from links): the same pane under a back header. */
export function PracticeScreen() {
  const t = useT();
  const colors = useColors();
  const [area, setArea] = useState(ALL);
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('practice.title')} divider={false} />
      <AreaStrip value={area} onChange={setArea} />
      <View style={[styles.rule, { backgroundColor: colors.divider }]} />
      <PracticePane field={area === ALL ? undefined : area} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, height: 58 },
  rule: { height: StyleSheet.hairlineWidth },
});
