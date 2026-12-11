import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTopics } from '@/api/learn';
import { useLang } from '@/i18n';
import { useArea, useWashBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { Chip } from '@/ui/Chips';
import { IconButton } from '@/ui/IconButton';
import { BookmarkSimple, Check, CheckCircle, Clock, Flame, Path, Plant, Plus, Spiral, Tree, type IconComponent } from '@/ui/icons';
import { EDGE, RaisedTap } from '@/ui/Raised';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { Wash } from '@/ui/Wash';
import { areaIcon, fieldName, shortFieldName } from '../fields';
import { useRxActions } from './data';
import type { Difficulty, RxPaper, RxTrail } from './model';
import { useRx } from './store';
import { useRxT, type RxKey } from './strings';
import { toast } from '@/ui/Toast';
import { tick } from '@/lib/haptics';

// ---------- Small helpers ----------

const DIFF: Record<Difficulty, { key: RxKey; icon: IconComponent; tone: 'accent' | 'highlight' | 'neutral' }> = {
  beginner: { key: 'rx.diff.beginner', icon: Plant, tone: 'accent' },
  intermediate: { key: 'rx.diff.intermediate', icon: Tree, tone: 'highlight' },
  advanced: { key: 'rx.diff.advanced', icon: Flame, tone: 'neutral' },
};

export function DifficultyTag({ difficulty }: { difficulty: Difficulty }) {
  const t = useRxT();
  const d = DIFF[difficulty];
  return <Tag label={t(d.key)} tone={d.tone} icon={d.icon} />;
}

export function DomainTag({ slug, name }: { slug: string; name: string | null }) {
  const lang = useLang();
  const area = useArea(slug);
  return <Tag label={shortFieldName({ slug, name: name ?? slug }, lang)} color={area} icon={areaIcon(slug)} />;
}

/** "1 h 10 min" or "45 min". */
export function useDuration() {
  const t = useRxT();
  return (minutes: number) => (minutes >= 60 ? t('rx.hours', { h: Math.floor(minutes / 60), m: minutes % 60 }) : t('rx.minutesShort', { n: minutes }));
}

/** The headline in the reader's language (Bangla when written), else the original title. */
export function headlineOf(paper: RxPaper, lang: 'en' | 'bn'): string {
  const h = paper.editorial?.headline;
  if (!h) return paper.title;
  return (lang === 'bn' && h.bn) || h.en;
}

/** Real topic names by slug (the Learn topics), with a readable fallback. */
export function useTopicNames() {
  const topics = useTopics();
  return useMemo(() => {
    const map = new Map((topics.data ?? []).map((tp) => [tp.slug, tp.name]));
    return (slug: string) => map.get(slug) ?? slug.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  }, [topics.data]);
}

export function StatusTag({ status }: { status: RxPaper['status'] }) {
  const t = useRxT();
  if (status === 'none') return null;
  return <Tag label={t(status === 'completed' ? 'rx.status.completed' : 'rx.status.reading')} tone="accent" icon={status === 'completed' ? CheckCircle : undefined} />;
}

// ---------- Paper card ----------

interface CardProps {
  paper: RxPaper;
  onOpen: (key: string) => void;
  /** `rail`: fixed width for horizontal shelves; `card`: a full-width list card. */
  variant?: 'card' | 'rail';
  reason?: string | null;
  style?: StyleProp<ViewStyle>;
}

/**
 * A paper as V2 lists it: the same raised card as V1's (1.5 dp edge, 3 dp ledge, the area's wash
 * fading down, pressing in), but led by a curiosity headline instead of the academic title, with
 * difficulty and reading time instead of an abstract. The bookmark sits beside the tap target.
 */
export const RxPaperCard = memo(function RxPaperCard({ paper, onOpen, variant = 'card', reason, style }: CardProps) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const area = useArea(paper.domain);
  const actions = useRxActions();
  const [pressed, setPressed] = useState(false);
  const rail = variant === 'rail';

  return (
    <View
      style={[
        styles.card,
        rail ? styles.rail : styles.full,
        { backgroundColor: colors.surface, borderColor: colors.edge },
        pressed ? styles.pressed : null,
        style,
      ]}
    >
      <Wash color={area.solid} />
      <Tap
        feedback="none"
        onPress={() => onOpen(paper.key)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityLabel={headlineOf(paper, lang)}
        style={[styles.cardInner, rail ? styles.railInner : null]}
      >
        <View style={styles.tags}>
          <DomainTag slug={paper.domain} name={paper.domainName} />
          <DifficultyTag difficulty={paper.difficulty} />
        </View>
        {reason ? (
          <AppText variant="caption" tone="accent" weight="semibold" numberOfLines={1}>
            {reason}
          </AppText>
        ) : null}
        <AppText variant="title" numberOfLines={3} style={rail ? styles.railTitle : null}>
          {headlineOf(paper, lang)}
        </AppText>
        <AppText variant="caption" tone="textTertiary" numberOfLines={rail ? 1 : 2}>
          {paper.title}
          {paper.year ? ` · ${paper.year}` : ''}
        </AppText>
        <View style={styles.footer}>
          <Clock size={14} color={colors.textTertiary} />
          <AppText variant="caption" tone="textSecondary">
            {t('rx.minutes', { n: paper.minutes })}
          </AppText>
          <StatusTag status={paper.status} />
        </View>
      </Tap>
      <IconButton
        icon={BookmarkSimple}
        weight={paper.saved ? 'fill' : 'regular'}
        color={paper.saved ? colors.accent : colors.textSecondary}
        size={22}
        label={paper.saved ? t('rx.unsave') : t('rx.save')}
        selected={paper.saved}
        onPress={() => actions.toggleSave(paper)}
        style={styles.save}
      />
    </View>
  );
});

/** A horizontal shelf of rail cards. */
export function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
      {children}
    </ScrollView>
  );
}

// ---------- Topic follow chip ----------

export function FollowChip({ slug, name }: { slug: string; name: string }) {
  const t = useRxT();
  const following = useRx((s) => s.follows.includes(slug));
  const toggle = useRx((s) => s.toggleFollow);
  return (
    <Chip
      label={name}
      icon={following ? Check : Plus}
      selected={following}
      onPress={() => {
        tick();
        toggle(slug);
        toast(t(following ? 'rx.unfollowed' : 'rx.followed', { topic: name }));
      }}
    />
  );
}

// ---------- Trail card ----------

/**
 * A trail as a washed tile on its ledge (like V1's reading-path tiles): its kind, title, size and
 * time, and progress once started. Evolution trails show their years as a strip.
 */
export function TrailCard({ trail, onOpen, width }: { trail: RxTrail; onOpen: (id: string) => void; width?: number }) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const area = useArea(String(trail.domain));
  const washBlock = useWashBlock();
  const duration = useDuration();
  const { face, edge } = washBlock(trail.kind === 'evolution' ? colors.highlight : area.solid);
  const title = trailTitle(trail, lang, t);
  const years = trail.kind === 'evolution' ? trail.steps.map((s) => s.year ?? s.item?.year).filter(Boolean) : [];

  return (
    <RaisedTap onPress={() => onOpen(trail.id)} face={face} edge={edge} style={[styles.trail, width ? { width } : null]} accessibilityLabel={title}>
      <View style={styles.tags}>
        <Tag label={t(trail.kind === 'evolution' ? 'rx.kind.evolution' : 'rx.kind.learning')} tone={trail.kind === 'evolution' ? 'highlight' : 'accent'} icon={trail.kind === 'evolution' ? Spiral : Path} />
        {trail.source === 'roadmap' ? <Tag label={t('rx.fromTeam')} /> : <DifficultyTag difficulty={trail.difficulty} />}
      </View>
      <AppText variant="title" numberOfLines={2}>
        {title}
      </AppText>
      {years.length ? (
        <AppText variant="mono" tone="textSecondary" numberOfLines={1} style={styles.years}>
          {years.join(' → ')}
        </AppText>
      ) : null}
      <AppText variant="caption" tone="textSecondary">
        {t('rx.trailMeta', { n: trail.total, time: duration(trail.minutes) })}
      </AppText>
      {trail.started || trail.done > 0 ? (
        <View style={styles.trailProgress}>
          <ProgressBar value={trail.total ? trail.done / trail.total : 0} color={colors.accent} track={colors.surface} height={6} />
          <AppText variant="caption" weight="semibold" tone="accent">
            {trail.completed ? t('rx.trailDone') : t('rx.trailProgress', { done: trail.done, total: trail.total })}
          </AppText>
        </View>
      ) : null}
    </RaisedTap>
  );
}

export function trailTitle(trail: Pick<RxTrail, 'title' | 'source'>, lang: 'en' | 'bn', t: ReturnType<typeof useRxT>): string {
  if (trail.source === 'roadmap') return t('rx.roadmapTitle', { field: trail.title.en });
  return (lang === 'bn' && trail.title.bn) || trail.title.en;
}

/** "Machine learning fundamentals" for a domain slug, in the reader's language where known. */
export function useDomainName() {
  const lang = useLang();
  return (slug: string, name?: string | null) => fieldName({ slug, name: name ?? slug }, lang);
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom, overflow: 'hidden' },
  full: { marginHorizontal: layout.screenPadding },
  rail: { width: 264 },
  pressed: { borderBottomWidth: EDGE.pressed, marginTop: EDGE.bottom - EDGE.pressed },
  cardInner: { padding: space.lg, paddingRight: 48, gap: space.sm },
  railInner: { minHeight: 200 },
  railTitle: { minHeight: 72 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: 'auto', paddingTop: space.xs },
  save: { position: 'absolute', top: space.xs, right: space.xs },
  shelf: { paddingHorizontal: layout.screenPadding, gap: space.md, paddingBottom: space.xs },
  trail: { padding: space.lg, gap: space.sm, borderRadius: radius.md },
  years: { fontSize: 12 },
  trailProgress: { gap: space.xs, marginTop: space.xs },
});
