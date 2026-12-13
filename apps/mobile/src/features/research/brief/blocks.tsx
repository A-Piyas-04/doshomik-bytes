import type {
  BriefBarsBlock,
  BriefBlock,
  BriefContrastBlock,
  BriefFindingsBlock,
  BriefFlowBlock,
  BriefGoalsBlock,
  BriefNoteBlock,
  BriefPointsBlock,
  BriefStatsBlock,
  BriefTableBlock,
} from '@doshomik/shared/papers';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowDown, ArrowRight } from '@/ui/icons';
import { Kicker, RichText, SourceLink, Well } from './parts';

/** Numbers line up in columns. */
const TABULAR = { fontVariant: ['tabular-nums' as const] };

/** One block of a section, drawn the way its kind of content reads best. */
export function BlockView({ block, pdfUrl }: { block: BriefBlock; pdfUrl: string | null }) {
  switch (block.kind) {
    case 'contrast':
      return <Contrast block={block} />;
    case 'goals':
      return <Goals block={block} />;
    case 'flow':
      return <Flow block={block} pdfUrl={pdfUrl} />;
    case 'note':
      return <Note block={block} />;
    case 'stats':
      return <Stats block={block} />;
    case 'bars':
      return <Bars block={block} pdfUrl={pdfUrl} />;
    case 'table':
      return <Table block={block} pdfUrl={pdfUrl} />;
    case 'findings':
      return <Findings block={block} />;
    case 'points':
      return <Points block={block} pdfUrl={pdfUrl} />;
  }
}

/** Labelled statements, one under the other, split by hairlines: the problem, then why, then the gap. */
function Contrast({ block }: { block: BriefContrastBlock }) {
  const colors = useColors();
  return (
    <View>
      {block.items.map((item, index) => (
        <View key={item.label} style={[styles.contrastRow, index > 0 ? { borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth } : styles.firstRow]}>
          <Kicker>{item.label}</Kicker>
          <RichText text={item.text} />
        </View>
      ))}
    </View>
  );
}

/** What the paper set out to do: numbered, in a well, with the note on goals versus questions. */
function Goals({ block }: { block: BriefGoalsBlock }) {
  return (
    <Well>
      <View style={styles.wellHead}>
        <Kicker tone="text">{block.title}</Kicker>
        {block.note ? (
          <AppText variant="caption" tone="textSecondary">
            {block.note}
          </AppText>
        ) : null}
      </View>
      {block.items.map((item, index) => (
        <View key={item} style={styles.numbered}>
          <AppText variant="bodyStrong" tone="accent" style={[styles.goalNumber, TABULAR]}>
            {index + 1}
          </AppText>
          <View style={styles.flex}>
            <RichText text={item} variant="body" />
          </View>
        </View>
      ))}
    </Well>
  );
}

/**
 * A process as a flowchart: what goes in, each step on a numbered node joined by arrows, what comes
 * out. The nodes are outlined, not filled, so they read as a diagram and not as buttons.
 */
function Flow({ block, pdfUrl }: { block: BriefFlowBlock; pdfUrl: string | null }) {
  const colors = useColors();
  const arrow = (
    <View style={styles.arrowRail}>
      <View style={[styles.arrowLine, { backgroundColor: colors.accent }]} />
      <ArrowDown size={14} weight="bold" color={colors.accent} />
    </View>
  );
  const end = (label: string, strong: boolean) => (
    <View style={[styles.endNode, { borderColor: strong ? colors.text : colors.edge, backgroundColor: strong ? colors.surface : colors.bg }]}>
      <AppText variant="bodyStrong" tone={strong ? 'text' : 'textSecondary'}>
        {label}
      </AppText>
    </View>
  );
  return (
    <Well style={styles.flow}>
      <Kicker tone="text">{block.title}</Kicker>
      <View accessibilityRole="list">
        {block.from ? (
          <>
            {end(block.from, false)}
            {arrow}
          </>
        ) : null}
        {block.steps.map((step, index) => (
          <Fragment key={step.title}>
            {index > 0 ? arrow : null}
            <View style={styles.step}>
              <View style={[styles.stepNode, { borderColor: colors.accent, backgroundColor: colors.accentWash }]}>
                <AppText variant="bodyStrong" tone="accent" style={TABULAR}>
                  {index + 1}
                </AppText>
              </View>
              <View style={[styles.stepBody, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <AppText variant="bodyStrong" style={styles.stepTitle}>
                  {step.title}
                </AppText>
                <RichText text={step.text} variant="body" />
                {step.data ? (
                  <AppText variant="mono" tone="textSecondary">
                    {step.data}
                  </AppText>
                ) : null}
              </View>
            </View>
          </Fragment>
        ))}
        {block.to ? (
          <>
            {arrow}
            {end(block.to, true)}
          </>
        ) : null}
      </View>
      {block.source ? <SourceLink source={block.source} pdfUrl={pdfUrl} /> : null}
    </Well>
  );
}

function Note({ block }: { block: BriefNoteBlock }) {
  return (
    <View style={styles.note}>
      {block.label ? <Kicker>{block.label}</Kicker> : null}
      <RichText text={block.text} />
    </View>
  );
}

/** Numbers that matter, two to a row, each in its own well: the number big, what it counts under it. */
function Stats({ block }: { block: BriefStatsBlock }) {
  return (
    <View style={styles.stats}>
      {block.items.map((item) => (
        <Well key={item.label} style={styles.stat}>
          <AppText variant="display" style={TABULAR} accessibilityLabel={`${item.value}, ${item.label}`}>
            {item.value}
          </AppText>
          <AppText variant="label" tone="textSecondary" importantForAccessibility="no">
            {item.label}
          </AppText>
        </Well>
      ))}
    </View>
  );
}

/** Labels longer than this go above their bar, so a long label never squeezes the bar. */
const INLINE_LABEL_MAX = 15;

/**
 * A bar chart of percentages. Emphasis bars are teal on a deeper teal ledge; the rest are grey on a
 * grey ledge, so colour carries the takeaway's point. A reference value (50%, a tie) is a mark
 * through every track at the same place, which reads as one line down the chart.
 */
function Bars({ block, pdfUrl }: { block: BriefBarsBlock; pdfUrl: string | null }) {
  const t = useT();
  const colors = useColors();
  const max = block.max ?? Math.max(...block.items.map((item) => item.value));
  const stacked = !!block.reference || block.items.some((item) => item.label.length > INLINE_LABEL_MAX);
  const percent = (value: number) => `${Math.min(100, (value / max) * 100)}%` as const;
  const valueText = (item: BriefBarsBlock['items'][number]) => `${item.value}%${item.plusMinus ? ` ±${item.plusMinus}` : ''}`;

  const track = (item: BriefBarsBlock['items'][number]) => (
    <View style={[styles.track, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View
        style={[
          styles.fill,
          {
            width: percent(item.value),
            backgroundColor: item.emphasis ? colors.accent : colors.border,
            borderBottomColor: item.emphasis ? colors.accentEdge : colors.edge,
          },
        ]}
      />
      {block.reference ? <View style={[styles.reference, { left: percent(block.reference.value), backgroundColor: colors.text }]} /> : null}
    </View>
  );

  return (
    <Well>
      <View style={styles.wellHead}>
        <Kicker tone="text">{block.title}</Kicker>
        {block.lowerIsBetter || block.reference ? (
          <AppText variant="caption" tone="textSecondary">
            {[block.lowerIsBetter ? t('brief.lowerBetter') : null, block.reference ? `${block.reference.label}: ${block.reference.value}%` : null].filter(Boolean).join(' · ')}
          </AppText>
        ) : null}
      </View>
      <View style={stacked ? styles.barsStacked : styles.barsInline} accessibilityRole="list">
        {block.items.map((item) =>
          stacked ? (
            <View key={item.label} style={styles.barStacked} accessible accessibilityLabel={`${item.label}: ${valueText(item)}`}>
              <View style={styles.barHead}>
                <AppText variant="label" weight={item.emphasis ? 'semibold' : 'medium'} style={styles.flex}>
                  {item.label}
                </AppText>
                <AppText variant="bodyStrong" style={TABULAR}>
                  {valueText(item)}
                </AppText>
              </View>
              {track(item)}
            </View>
          ) : (
            <View key={item.label} style={styles.barInline} accessible accessibilityLabel={`${item.label}: ${valueText(item)}`}>
              <AppText variant="label" weight={item.emphasis ? 'semibold' : 'medium'} numberOfLines={1} style={styles.barLabel}>
                {item.label}
              </AppText>
              <View style={styles.flex}>{track(item)}</View>
              <AppText variant="label" weight="bold" style={[styles.barValue, TABULAR]}>
                {valueText(item)}
              </AppText>
            </View>
          ),
        )}
      </View>
      <RichText text={block.takeaway} variant="body" />
      <SourceLink source={block.source} pdfUrl={pdfUrl} />
    </Well>
  );
}

/** A compact table: mono header on a firm rule, rows on hairlines, numbers right-aligned in columns. */
function Table({ block, pdfUrl }: { block: BriefTableBlock; pdfUrl: string | null }) {
  const colors = useColors();
  const width = (index: number) => (index === 0 ? styles.firstCol : styles.col);
  return (
    <Well>
      <Kicker tone="text">{block.title}</Kicker>
      <View>
        <View style={[styles.tableRow, styles.tableHead, { borderBottomColor: colors.edge }]}>
          {block.columns.map((column, index) => (
            <AppText key={column.label} variant="meta" tone="textSecondary" align={column.numeric ? 'right' : 'left'} style={[width(index), styles.kickerSize]}>
              {column.label}
            </AppText>
          ))}
        </View>
        {block.rows.map((row, rowIndex) => (
          <View
            key={row[0]}
            style={[styles.tableRow, rowIndex > 0 ? { borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth } : null]}
            accessible
            accessibilityLabel={row.map((cell, index) => `${block.columns[index]?.label}: ${cell}`).join(', ')}
          >
            {row.map((cell, index) => {
              const numeric = block.columns[index]?.numeric;
              return (
                <AppText
                  key={index}
                  variant={numeric ? 'bodyStrong' : 'body'}
                  weight={index === 0 ? 'semibold' : undefined}
                  align={numeric ? 'right' : 'left'}
                  style={[width(index), numeric ? TABULAR : null]}
                >
                  {cell}
                </AppText>
              );
            })}
          </View>
        ))}
      </View>
      {block.takeaway ? <RichText text={block.takeaway} variant="body" /> : null}
      <SourceLink source={block.source} pdfUrl={pdfUrl} />
    </Well>
  );
}

/** Results as figure and meaning: the figure in a fixed column, what it means beside it. */
function Findings({ block }: { block: BriefFindingsBlock }) {
  const colors = useColors();
  return (
    <View>
      {block.items.map((item, index) => (
        <View key={item.head} style={[styles.finding, index > 0 ? { borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth } : styles.firstRow]}>
          <AppText variant="headline" tone={item.gain ? 'accent' : 'text'} style={[styles.findingValue, TABULAR]}>
            {item.value}
          </AppText>
          <View style={styles.findingBody}>
            <AppText variant="bodyStrong" style={styles.stepTitle}>
              {item.head}
            </AppText>
            <RichText text={item.text} variant="body" />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Limitations or future work, with who says so and where. A limitation is marked with a square,
 * a future direction with an arrow forward.
 */
function Points({ block, pdfUrl }: { block: BriefPointsBlock; pdfUrl: string | null }) {
  const t = useT();
  const colors = useColors();
  const ahead = block.role === 'future';
  const who = block.attribution === 'authors' ? t('brief.fromAuthors') : t('brief.fromEditors');
  return (
    <View style={styles.points}>
      <View style={styles.pointsHead}>
        <AppText variant="bodyStrong" style={styles.stepTitle} accessibilityRole="header">
          {block.title}
        </AppText>
        {block.source ? (
          <SourceLink source={block.source} pdfUrl={pdfUrl} prefix={`${who} · ${block.source.label}`} />
        ) : (
          <AppText variant="caption" tone="textSecondary">
            {who}
          </AppText>
        )}
      </View>
      {block.items.map((item) => (
        <View key={item.head} style={styles.point}>
          <View style={styles.pointMark}>
            {ahead ? <ArrowRight size={14} weight="bold" color={colors.accent} /> : <View style={[styles.square, { backgroundColor: colors.text }]} />}
          </View>
          <View style={styles.flex}>
            <RichText text={`**${/[.?!]$/.test(item.head) ? item.head : `${item.head}.`}** ${item.text}`} variant="body" />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  firstRow: { paddingTop: 0 },
  kickerSize: { fontSize: 11.5, lineHeight: 15 },
  contrastRow: { gap: space.xs, paddingVertical: space.sm + 2 },
  wellHead: { gap: 2 },
  numbered: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  goalNumber: { width: 16, fontSize: 15, lineHeight: 20 },
  flow: { gap: space.md },
  step: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  stepNode: { width: 30, height: 30, borderRadius: radius.xs, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  stepBody: { flex: 1, gap: 3, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  stepTitle: { fontSize: 15, lineHeight: 20 },
  // The arrow sits under the step nodes' centre (30 / 2).
  arrowRail: { width: 30, alignItems: 'center', height: 26, justifyContent: 'flex-end' },
  arrowLine: { position: 'absolute', top: 0, bottom: 8, width: 2 },
  endNode: { alignSelf: 'flex-start', borderWidth: 1.5, borderRadius: radius.xs, paddingHorizontal: space.md, paddingVertical: 6 },
  note: { gap: space.xs },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Two to a row: half the row less half the gap.
  stat: { flexBasis: '47%', flexGrow: 1, gap: 2, paddingVertical: space.sm + 2 },
  barsStacked: { gap: space.sm + 2 },
  barsInline: { gap: 7 },
  barStacked: { gap: 4 },
  barHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  barInline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  barLabel: { width: 104 },
  barValue: { width: 44, textAlign: 'right' },
  track: { height: 14, borderRadius: 3, borderWidth: 1, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderBottomWidth: 3, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  reference: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1 },
  tableRow: { flexDirection: 'row', gap: space.sm, paddingVertical: 7, alignItems: 'baseline' },
  tableHead: { borderBottomWidth: 1.5, paddingTop: 0 },
  firstCol: { flex: 1.5 },
  col: { flex: 1 },
  finding: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm + 2 },
  findingValue: { width: 64 },
  findingBody: { flex: 1, gap: 2 },
  points: { gap: space.sm },
  pointsHead: { gap: 1 },
  point: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  pointMark: { width: 14, height: 20, alignItems: 'center', justifyContent: 'center' },
  square: { width: 6, height: 6, borderRadius: 1 },
});
