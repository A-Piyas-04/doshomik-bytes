import { StyleSheet, View } from 'react-native';
import { useToggleSave } from '@/api/research';
import type { Step } from '@/api/types';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { PaperRow } from './PaperRow';
import { useColors } from '@/theme/theme';

/** "3 of 8 read", from the reading step of each paper in a path. */
export function pathProgress(steps: Step[]) {
  const read = steps.filter((s) => s.paper.my_step > 0).length;
  const next = steps.find((s) => s.paper.my_step === 0)?.step ?? null;
  return { read, total: steps.length, next };
}

/**
 * A roadmap's papers as a vertical timeline, the rows of its card (RoadmapBody), like a course's
 * journey: a mono step number in a square on a rail (filled teal once read, outlined teal on the
 * next one), the paper, and the line on why it comes at that point. The first unread step is
 * marked Next.
 */
export function Timeline({ steps }: { steps: Step[] }) {
  const t = useT();
  const colors = useColors();
  const toggleSave = useToggleSave();
  const { next } = pathProgress(steps);
  return (
    <View style={styles.list}>
      {steps.map((item, index) => {
        const done = item.paper.my_step > 0;
        const isNext = item.step === next;
        return (
          <View key={item.paper.id} style={styles.step}>
            <View style={styles.rail}>
              <View style={[styles.segment, { backgroundColor: index === 0 ? 'transparent' : colors.border }]} />
              <View
                style={[
                  styles.number,
                  { borderColor: done || isNext ? colors.accent : colors.border, backgroundColor: done ? colors.accent : colors.surface },
                ]}
              >
                <AppText variant="mono" weight="medium" style={{ color: done ? colors.onAccent : isNext ? colors.accent : colors.textSecondary, fontSize: 12 }}>
                  {String(item.step).padStart(2, '0')}
                </AppText>
              </View>
              <View style={[styles.segment, styles.grow, { backgroundColor: index === steps.length - 1 ? 'transparent' : colors.border }]} />
            </View>
            <View style={styles.body}>
              <PaperRow paper={item.paper} variant="row" compact inset={0} onOpen={go.paper} onToggleSave={(id, save) => toggleSave.mutate({ id, save })} />
              {isNext ? (
                <View style={styles.nextTag}>
                  <Tag label={t('roadmap.next')} tone="highlight" />
                </View>
              ) : null}
              {item.note ? (
                <AppText variant="body" tone="textSecondary" italic style={styles.note}>
                  {item.note}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: space.xs },
  step: { flexDirection: 'row', paddingLeft: space.lg },
  rail: { width: 30, alignItems: 'center' },
  segment: { width: 2, height: 18 },
  grow: { flex: 1 },
  // A square like a course step's marker.
  number: { width: 30, height: 30, borderRadius: radius.xs, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, paddingLeft: space.md, paddingBottom: space.lg },
  nextTag: { marginTop: -space.sm, marginBottom: space.sm },
  note: { paddingRight: space.lg, marginTop: -space.sm },
});
