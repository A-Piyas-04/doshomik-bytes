import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { Level, XpEvent, XpRule } from '@/api/types';
import { useLevels, useMyXp, useXpEvents, useXpRules } from '@/api/xp';
import { relativeTime, useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Check } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Bone, Pulse, RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Heading } from '../learn/Section';
import { AliasSheet } from './AliasSheet';
import { ProgressBar } from './LevelMeter';
import { localName } from './xp-text';

/**
 * Progress: the level and its alias, how far to the next one, the alias shown on the profile,
 * recent XP, ways to earn more, and the whole ladder.
 */
export function ProgressScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const xp = useMyXp();
  const levels = useLevels();
  const recent = useXpEvents(5);
  const rules = useXpRules();
  const [choosing, setChoosing] = useState(false);
  const data = xp.data;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('xp.title')} />
      {xp.isError ? <ErrorState onRetry={() => void xp.refetch()} /> : null}
      {xp.isPending ? <HeadSkeleton /> : null}
      {data ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={xp.isRefetching}
              onRefresh={() => {
                void xp.refetch();
                void recent.refetch();
              }}
              tintColor={colors.accent}
            />
          }
        >
          <View style={styles.head}>
            <AppText variant="meta" style={{ color: colors.highlightText }}>
              {t('xp.levelN', { n: data.level.level })}
            </AppText>
            <AppText variant="display" style={{ color: colors.highlightText }} accessibilityRole="header">
              {localName(data.level.title, lang)}
            </AppText>
            <View style={styles.totals}>
              <AppText variant="title">{t('xp.amount', { n: data.total })}</AppText>
              {data.today > 0 ? (
                <AppText variant="label" style={{ color: colors.highlightText }}>
                  {t('xp.today', { n: data.today })}
                </AppText>
              ) : null}
            </View>
            <ProgressBar value={data.progress} height={6} style={styles.bar} />
            {data.next_level ? (
              <>
                <View style={styles.ends}>
                  <AppText variant="mono" tone="textTertiary">
                    {data.level.min_xp}
                  </AppText>
                  <AppText variant="mono" tone="textTertiary">
                    {data.next_level.min_xp}
                  </AppText>
                </View>
                <AppText variant="body" tone="textSecondary">
                  {`${t('xp.toNext', { n: data.next_level.xp_to_go, level: data.next_level.level })} · ${localName(data.next_level.title, lang)}`}
                </AppText>
              </>
            ) : (
              <AppText variant="body" tone="textSecondary">
                {t('xp.topLevel')}
              </AppText>
            )}
          </View>

          <Tap feedback="fill" onPress={() => setChoosing(true)} style={[styles.alias, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
            <View style={styles.flex}>
              <AppText variant="caption" tone="textSecondary">
                {t('xp.shownAs')}
              </AppText>
              <AppText variant="bodyStrong" style={{ color: colors.highlightText }}>
                {localName(data.title, lang)}
              </AppText>
            </View>
            <AppText variant="label" tone="accent" weight="semibold">
              {t('xp.change')}
            </AppText>
          </Tap>

          <Heading label={t('xp.recent')} action={recent.items.length ? t('common.seeAll') : undefined} onAction={go.xpHistory} />
          <View style={[styles.surface, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
            {recent.isPending ? <RowsSkeleton rows={2} /> : null}
            {!recent.isPending && recent.items.length === 0 ? (
              <AppText variant="body" tone="textSecondary" style={styles.pad}>
                {t('xp.historyEmpty')}
              </AppText>
            ) : null}
            {recent.items.map((event, index) => (
              <View key={event.id}>
                {index > 0 ? <Divider inset={layout.screenPadding + AMOUNT_WIDTH} /> : null}
                <XpEventRow event={event} />
              </View>
            ))}
          </View>

          {rules.data?.length ? (
            <>
              <Heading label={t('xp.waysToEarn')} />
              <View style={[styles.surface, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                {rules.data.map((rule, index) => (
                  <View key={rule.code}>
                    {index > 0 ? <Divider /> : null}
                    <RuleRow rule={rule} />
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {levels.data ? (
            <>
              <Heading label={t('xp.levels')} />
              <View style={[styles.surface, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                {levels.data.map((level, index) => (
                  <View key={level.level}>
                    {index > 0 ? <Divider inset={layout.screenPadding + LEVEL_WIDTH} /> : null}
                    <LevelRow level={level} current={data.level.level} />
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      ) : null}
      <AliasSheet visible={choosing} onClose={() => setChoosing(false)} />
    </View>
  );
}

const AMOUNT_WIDTH = 52;
const LEVEL_WIDTH = 32;

/** One award: the amount, what earned it, when. Deductions by staff show in the danger colour. */
export function XpEventRow({ event }: { event: XpEvent }) {
  const lang = useLang();
  const colors = useColors();
  const gain = event.amount > 0;
  const detail = event.target?.title ?? event.note;
  return (
    <View style={styles.eventRow}>
      <AppText variant="mono" weight="bold" style={[styles.amount, { color: gain ? colors.highlightText : colors.danger }]}>
        {gain ? `+${event.amount}` : String(event.amount)}
      </AppText>
      <View style={styles.flex}>
        <AppText variant="body" weight="medium" numberOfLines={1}>
          {localName(event, lang)}
        </AppText>
        {detail ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
            {detail}
          </AppText>
        ) : null}
      </View>
      <AppText variant="caption" tone="textTertiary" style={styles.when}>
        {relativeTime(event.created_at, lang)}
      </AppText>
    </View>
  );
}

function RuleRow({ rule }: { rule: XpRule }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  return (
    <View style={styles.ruleRow}>
      <View style={styles.flex}>
        <AppText variant="body">{localName(rule, lang)}</AppText>
        {rule.daily_cap ? (
          <AppText variant="caption" tone="textSecondary">
            {t('xp.capPerDay', { n: rule.daily_cap })}
          </AppText>
        ) : null}
      </View>
      <AppText variant="mono" weight="bold" style={{ color: colors.highlightText }}>
        {`+${rule.xp}`}
      </AppText>
    </View>
  );
}

function LevelRow({ level, current }: { level: Level; current: number }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const reached = level.level <= current;
  const isCurrent = level.level === current;
  return (
    <View style={styles.levelRow} accessibilityState={{ selected: isCurrent }}>
      <AppText variant="mono" tone={reached ? 'text' : 'textTertiary'} style={styles.levelNumber}>
        {level.level}
      </AppText>
      <AppText variant="body" weight={isCurrent ? 'bold' : 'regular'} tone={reached ? 'text' : 'textTertiary'} style={styles.flex}>
        {localName(level.title, lang)}
      </AppText>
      <AppText variant="mono" tone="textTertiary">
        {level.min_xp}
      </AppText>
      <View style={styles.levelState}>
        {isCurrent ? (
          <AppText variant="micro" tone="text">
            {t('xp.you')}
          </AppText>
        ) : reached ? (
          <Check size={16} weight="bold" color={colors.accent} />
        ) : null}
      </View>
    </View>
  );
}

function HeadSkeleton() {
  return (
    <Pulse style={styles.head}>
      <Bone width={60} height={10} />
      <Bone width="55%" height={28} />
      <Bone width="30%" height={18} />
      <Bone width="100%" height={6} />
    </Pulse>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x5 },
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.xl, gap: space.xs },
  totals: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, marginTop: space.sm },
  bar: { marginTop: space.sm },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  alias: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  surface: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  pad: { padding: layout.screenPadding },
  eventRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  amount: { width: AMOUNT_WIDTH, paddingTop: 2 },
  when: { paddingTop: 2, marginLeft: space.sm },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, minHeight: 44 },
  levelNumber: { width: LEVEL_WIDTH - space.sm },
  levelState: { width: 28, alignItems: 'flex-end' },
});
