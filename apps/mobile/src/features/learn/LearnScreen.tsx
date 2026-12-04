import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFields } from '@/api/research';
import { useLang, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { LevelIndicator } from '../xp/LevelIndicator';
import { ALL, fieldName } from '../fields';
import { AreaFilter, FilterNote } from './AreaFilter';
import { PracticePane } from './PracticePane';
import { StudyPane, type StudyView } from './StudyPane';

type Pane = 'study' | 'practice';

/**
 * The Learn tab: the title with your level (opens Progress), then Study | Practice. Study has its
 * own tabs (Courses, External free, Concepts). The area is a filter, not a tab: one button on
 * the right of each pane's bar, kept when switching tabs.
 */
export function LearnScreen() {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [pane, setPane] = useState<Pane>('study');
  const [view, setView] = useState<StudyView>('courses');
  const [area, setArea] = useState(ALL);
  const field = area === ALL ? undefined : area;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <AppText variant="display" accessibilityRole="header">
          {t('learn.title')}
        </AppText>
        <LevelIndicator />
      </View>
      <SegmentedTabs
        options={[
          { value: 'study', label: t('learn.study') },
          { value: 'practice', label: t('learn.practice') },
        ]}
        value={pane}
        onChange={setPane}
      />
      {pane === 'study' ? (
        <>
          <View style={[styles.bar, { borderBottomColor: colors.divider }]}>
            <SegmentedTabs
              stretch={false}
              style={styles.subTabs}
              options={[
                { value: 'courses', label: t('learn.courses') },
                { value: 'external', label: t('learn.externalFree') },
                { value: 'concepts', label: t('learn.concepts') },
              ]}
              value={view}
              onChange={setView}
            />
            <AreaFilter value={area} onChange={setArea} />
          </View>
          <FilterNote value={area} onClear={() => setArea(ALL)} />
          <StudyPane view={view} field={field} />
        </>
      ) : (
        <>
          <PracticeBar area={area} onArea={setArea} />
          <PracticePane field={field} />
        </>
      )}
    </View>
  );
}

/** Practice's bar: what the questions are drawn from, and the area filter. */
function PracticeBar({ area, onArea }: { area: string; onArea: (area: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const current = fields.data?.find((f) => f.slug === area);
  return (
    <View style={[styles.bar, styles.practiceBar, { borderBottomColor: colors.divider }]}>
      <AppText variant="label" tone="textSecondary" style={styles.flex}>
        {current ? t('practice.fromArea', { area: fieldName(current, lang) }) : t('practice.fromAll')}
      </AppText>
      <AreaFilter value={area} onChange={onArea} />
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
      <PracticeBar area={area} onArea={setArea} />
      <PracticePane field={area === ALL ? undefined : area} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  // The same height as every other tab's header (Home, Reels), so switching tabs never shifts the content.
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, height: layout.headerHeight },
  // The filter's 44 dp target ends 6 dp from the edge, so its 22 dp glyph lines up with the 16 dp edge.
  bar: { flexDirection: 'row', alignItems: 'center', paddingRight: layout.screenPadding - 11, borderBottomWidth: StyleSheet.hairlineWidth },
  subTabs: { flex: 1, borderBottomWidth: 0 },
  practiceBar: { paddingLeft: layout.screenPadding, height: layout.headerHeight, gap: space.md },
});
