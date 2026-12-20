import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import * as THREE from 'three';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Check } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { Canvas, useFrame, useThree } from '../../../holo/fiber';
import { PartLabel, RichText, Slab, SourceChip, Well } from '../../parts';
import { SpinController } from '../forest/spin';
import { answerText, copyFor, rankText, signed, type Say } from './copy';
import {
  ANSWERS,
  GPT3_START,
  SFT_POINT,
  hops,
  learn,
  nearest,
  practiceTarget,
  reward,
  score,
  type AnswerKey,
  type Point,
  type Weights,
} from './model';
import { buildReward, type RewardPalette } from './scene';

/**
 * InstructGPT's "3D Interactive Artifact" section (owner, 20 Dec 2026): the paper's three steps
 * with the reader as the labeller. A board whose height is the reward model's score holds the four
 * answers at its corners; a small robot is the model. Copy examples (step 1) moves it towards good
 * answers; ranking the answers (step 2) teaches the reward model, and the board tilts to match;
 * practising (step 3) climbs the board, on a leash back to what it copied. What the toy is, and is
 * not, is in model.ts. Rendering, touch and on-demand frames work as in the forest artifact.
 */

const STAGE_H = 300;
/** The method's three steps, as the paper draws them. */
const SOURCE = { label: 'Fig. 2', page: 3 };
const DISPLAY = { fontFamily: displayFamily('latin') };
/** The axis labels' width; the upright one is kept this far from the stage's left edge. */
const AXIS_W = 170;
const UPRIGHT_X = 16;

/** How far the reader has got: 0 GPT-3, 1 copied the examples, 2 practised. */
type Stage = 0 | 1 | 2;

function placeOf(stage: Stage, w: Weights | null): Point {
  if (stage === 0) return GPT3_START;
  if (stage === 2 && w) return practiceTarget(w, SFT_POINT);
  return SFT_POINT;
}

export function RewardArtifact({ order, pdfUrl }: { order: number; pdfUrl: string | null }) {
  const lang = useLang();
  const say = useMemo(() => copyFor(lang), [lang]);
  return (
    <Slab title={say('title')} order={order}>
      <RewardBody say={say} pdfUrl={pdfUrl} />
    </Slab>
  );
}

function RewardBody({ say, pdfUrl }: { say: Say; pdfUrl: string | null }) {
  const colors = useColors();
  const [stage, setStage] = useState<Stage>(0);
  const [ranking, setRanking] = useState<AnswerKey[]>([]);
  const w = useMemo(() => learn(ranking), [ranking]);
  const place = placeOf(stage, w);
  const like = nearest(place);

  const rank = (key: AnswerKey) => {
    if (ranking.includes(key)) return;
    tick();
    const next = [...ranking, key];
    // The last answer left is ranked last.
    if (next.length === ANSWERS.length - 1) next.push(ANSWERS.find((a) => !next.includes(a.key))!.key);
    setRanking(next);
  };
  const clear = () => {
    setRanking([]);
    if (stage === 2) setStage(1);
  };
  const restart = () => {
    setRanking([]);
    setStage(0);
  };

  return (
    <>
      <RichText text={say('intro')} variant="body" />

      <View style={[styles.prompt, { backgroundColor: colors.briefDeep, borderColor: colors.briefRim }]}>
        <PartLabel>{say('prompt')}</PartLabel>
        <AppText variant="lead">{say('promptText')}</AppText>
      </View>

      <View style={styles.figure}>
        <RewardStage say={say} stage={stage} weights={w} ranking={ranking} place={place} onRank={rank} />
        <AppText variant="caption" tone="textSecondary" align="center">
          {say('hint')}
        </AppText>
      </View>

      <View style={styles.readout} accessibilityLiveRegion="polite">
        <Meter label={say('follows')} value={place.x} />
        <Meter label={say('facts')} value={place.z} />
        <View style={styles.scoreRow}>
          <AppText variant="label" tone="textSecondary">
            {say('rewardScore')}
          </AppText>
          {w ? (
            <AppText variant="title" style={[DISPLAY, styles.score]}>
              {score(w, place)}
            </AppText>
          ) : (
            <AppText variant="label" weight="semibold">
              {say('untrained')}
            </AppText>
          )}
        </View>
        <Well>
          <AppText variant="bodyStrong">{say('answersLike', { key: like })}</AppText>
          <AppText variant="body">{`“${answerText(say, like)}”`}</AppText>
        </Well>
      </View>

      <View style={styles.steps}>
        <PartLabel>{say('stepsLabel')}</PartLabel>

        <Step n={1} title={say('step1')} text={say('step1Text')}>
          {stage >= 1 ? <DoneMark say={say} /> : <Button kind="practice" size="sm" label={say('step1Do')} onPress={() => setStage(1)} style={styles.action} />}
        </Step>

        <Step n={2} title={say('step2')} text={say('step2Text')}>
          <View style={styles.answers} accessibilityRole="list">
            {ANSWERS.map(({ key }) => {
              const at = ranking.indexOf(key);
              return (
                <Tap
                  key={key}
                  onPress={() => rank(key)}
                  disabled={at >= 0}
                  accessibilityRole="button"
                  accessibilityLabel={`${key}: ${answerText(say, key)}${at >= 0 ? `, ${rankText(say, at)}` : ''}`}
                  style={[styles.answer, { borderColor: at >= 0 ? colors.briefRim : colors.briefDeep, backgroundColor: at >= 0 ? colors.briefBand : colors.briefWell }]}
                >
                  <View style={[styles.letter, { borderColor: colors.briefRim, backgroundColor: colors.surface }]}>
                    <AppText variant="bodyStrong" style={DISPLAY}>
                      {key}
                    </AppText>
                  </View>
                  <AppText variant="body" style={styles.flex}>
                    {answerText(say, key)}
                  </AppText>
                  {at >= 0 ? (
                    <AppText variant="label" weight="bold" style={styles.rank}>
                      {rankText(say, at)}
                    </AppText>
                  ) : null}
                </Tap>
              );
            })}
          </View>
          {ranking.length > 0 ? <Button kind="ghost" size="sm" label={say('clear')} onPress={clear} style={styles.action} /> : null}
          {w ? <Learned say={say} w={w} first={ranking[0]!} /> : null}
        </Step>

        <Step n={3} title={say('step3')} text={say('step3Text')}>
          {stage === 2 ? (
            <DoneMark say={say} />
          ) : (
            <>
              <Button
                kind="practice"
                size="sm"
                label={say('step3Do')}
                disabled={stage < 1 || !w}
                onPress={() => {
                  tick();
                  setStage(2);
                }}
                style={styles.action}
              />
              {stage < 1 || !w ? (
                <AppText variant="caption" tone="textSecondary">
                  {say('step3Wait')}
                </AppText>
              ) : null}
            </>
          )}
        </Step>

        {stage > 0 || ranking.length > 0 ? <Button kind="secondary" size="sm" label={say('again')} onPress={restart} style={styles.action} /> : null}
      </View>

      <View style={styles.footnote}>
        <AppText variant="caption" tone="textSecondary" style={styles.flex}>
          {say('footnote')}
        </AppText>
        <SourceChip source={SOURCE} pdfUrl={pdfUrl} />
      </View>
    </>
  );
}

/** What the reward model learned, and a warning when it learned something the reader may not mean. */
function Learned({ say, w, first }: { say: Say; w: Weights; first: AnswerKey }) {
  const best = ANSWERS.reduce((a, b) => (reward(w, b.at) > reward(w, a.at) ? b : a)).key;
  return (
    <View style={styles.learned}>
      <RichText text={say('learned', { f: signed(w.follows), t: signed(w.facts) })} variant="body" />
      {w.facts < 0 ? <RichText text={say('learnedMyth')} variant="body" /> : null}
      {w.follows < 0 ? <RichText text={say('learnedIgnore')} variant="body" /> : null}
      {best !== first ? (
        <AppText variant="caption" tone="textSecondary">
          {say('learnedOff', { key: best })}
        </AppText>
      ) : null}
    </View>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.step}>
      <View style={[styles.node, { borderColor: colors.briefRim, backgroundColor: colors.briefBand }]}>
        <AppText variant="bodyStrong" tone="onPractice" style={[DISPLAY, styles.nodeText]}>
          {n}
        </AppText>
      </View>
      <View style={styles.stepBody}>
        <AppText variant="bodyStrong" style={styles.stepTitle}>
          {title}
        </AppText>
        <AppText variant="body">{text}</AppText>
        {children}
      </View>
    </View>
  );
}

function DoneMark({ say }: { say: Say }) {
  const colors = useColors();
  return (
    <View style={styles.done}>
      <Check size={16} weight="bold" color={colors.text} />
      <AppText variant="label" weight="bold">
        {say('done')}
      </AppText>
    </View>
  );
}

/** A 0 to 1 quality as a short bar and a percentage. */
function Meter({ label, value }: { label: string; value: number }) {
  const colors = useColors();
  const pct = Math.round(value * 100);
  return (
    <View style={styles.meter} accessible accessibilityLabel={`${label}: ${pct}%`}>
      <View style={styles.meterHead}>
        <AppText variant="label" style={styles.flex}>
          {label}
        </AppText>
        <AppText variant="label" weight="bold" style={styles.meterValue}>
          {`${pct}%`}
        </AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.briefFace, borderColor: colors.briefDeep }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: colors.text }]} />
      </View>
    </View>
  );
}

/** A label over the scene: where it is on screen, and how visible. */
interface Spot {
  x: number;
  y: number;
  o: number;
}

interface StageProps {
  say: Say;
  stage: Stage;
  weights: Weights | null;
  ranking: AnswerKey[];
  place: Point;
  onRank: (key: AnswerKey) => void;
}

function RewardStage({ say, stage, weights, ranking, place, onRank }: StageProps) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [spin] = useState(() => (reduced ? new SpinController(0, null) : new SpinController(0.8, 0)));
  // Cards A–D, the model, and the two axes.
  const spots = useSharedValue<Spot[]>(Array.from({ length: 7 }, () => ({ x: 0, y: 0, o: 0 })));

  const palette = useMemo<RewardPalette>(
    () => ({ low: colors.briefFace, high: colors.briefBack, band: colors.briefBand, ink: colors.briefRim }),
    [colors.briefFace, colors.briefBack, colors.briefBand, colors.briefRim],
  );

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .onStart(() => {
        spin.dragStart();
        spin.wake();
      })
      .onUpdate((e) => {
        spin.dragMove(e.translationX);
        spin.wake();
      })
      .onEnd((e) => {
        spin.dragEnd(e.velocityX);
        spin.wake();
      })
      .onFinalize(() => spin.dragCancel());
    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(10)
      .onEnd((e) => {
        const index = spin.hit(e.x, e.y);
        if (index !== null) onRank(ANSWERS[index]!.key);
      });
    return Gesture.Race(pan, tap);
  }, [spin, onRank]);

  return (
    <View style={[styles.stage, { backgroundColor: colors.briefWell, borderColor: colors.briefRim }]}>
      <Canvas
        style={StyleSheet.absoluteFill}
        frameloop="demand"
        flat
        dpr={[1, 2]}
        camera={{ fov: 34, position: [0, 5.0, 8.1], near: 0.1, far: 60 }}
        gl={{ antialias: true }}
        onCreated={(state) => {
          state.gl.setClearColor(new THREE.Color(colors.briefWell), 1);
          state.camera.lookAt(0, 0.35, 0);
          spin.setWake(state.invalidate);
        }}
      >
        <RewardScene palette={palette} background={colors.briefWell} stage={stage} weights={weights} ranking={ranking} spin={spin} reduced={reduced} spots={spots} />
      </Canvas>
      <GestureDetector gesture={gesture}>
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="image"
          accessibilityLabel={say('sceneLabel', { x: Math.round(place.x * 100), z: Math.round(place.z * 100) })}
        >
          {ANSWERS.map(({ key }, i) => {
            const at = ranking.indexOf(key);
            return (
              <Floating key={key} index={i} spots={spots} width={56}>
                <View style={[styles.tag, { borderColor: colors.briefRim, backgroundColor: at >= 0 ? colors.briefBand : colors.surface }]}>
                  <AppText variant="label" weight="bold" style={DISPLAY}>
                    {key}
                  </AppText>
                  {at >= 0 ? (
                    <AppText variant="caption" weight="bold">
                      {rankText(say, at)}
                    </AppText>
                  ) : null}
                </View>
              </Floating>
            );
          })}
          <Floating index={4} spots={spots} width={80}>
            <View style={[styles.modelTag, { backgroundColor: colors.text }]}>
              <AppText variant="caption" weight="bold" style={{ color: colors.briefWell }}>
                {say('model')}
              </AppText>
            </View>
          </Floating>
          {(['axisFollows', 'axisFacts'] as const).map((key, k) => (
            <Floating key={key} index={5 + k} spots={spots} width={AXIS_W} upright={k === 1}>
              <AppText variant="caption" weight="semibold" tone="textSecondary" align="center">
                {say(key)}
              </AppText>
            </Floating>
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

/** A label that follows a point of the scene, centred on it. */
function Floating({ index, spots, width, upright, children }: { index: number; spots: SharedValue<Spot[]>; width: number; upright?: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const spot = spots.get()[index];
    if (!spot) return { opacity: 0 };
    return {
      opacity: spot.o,
      transform: [{ translateX: spot.x - width / 2 }, { translateY: spot.y - 12 }, { rotate: upright ? '-90deg' : '0deg' }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.floating, { width }, style]}>
      {children}
    </Animated.View>
  );
}

interface SceneProps {
  palette: RewardPalette;
  background: string;
  stage: Stage;
  weights: Weights | null;
  ranking: AnswerKey[];
  spin: SpinController;
  reduced: boolean;
  spots: SharedValue<Spot[]>;
}

function RewardScene({ palette, background, stage, weights, ranking, spin, reduced, spots }: SceneProps) {
  const [scene] = useState(() => buildReward(palette));
  const { camera, size, gl, invalidate } = useThree();
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const shown = useRef<{ stage: Stage; weights: Weights | null } | null>(null);

  useEffect(() => () => scene.dispose(), [scene]);

  // Keep the whole board in view on a narrow card.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const back = aspect < 1.2 ? 1.2 / aspect : 1;
    camera.position.set(0, 5.0 * back, 8.1 * back);
    camera.lookAt(0, 0.35, 0);
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  useEffect(() => {
    scene.setPalette(palette);
    gl.setClearColor(new THREE.Color(background), 1);
    invalidate();
  }, [scene, palette, gl, background, invalidate]);

  useEffect(() => {
    scene.setRanks(ranking);
    invalidate();
  }, [scene, ranking, invalidate]);

  // The board tilts when the reward model learns or forgets; the robot hops when the stage moves on.
  useEffect(() => {
    const now = spin.time();
    const animate = !reduced;
    const before = shown.current;
    if (!before || before.weights !== weights) scene.setWeights(weights, now, animate && !!before);
    if (!before) {
      scene.moveModel([placeOf(stage, weights)], now, false, true);
    } else if (before.stage !== stage) {
      if (stage === 0) scene.moveModel([GPT3_START], now, false, true);
      else if (stage === 1 && before.stage === 0) scene.moveModel(hops(GPT3_START, SFT_POINT, 3, 0.5), now, animate);
      else if (stage === 1) scene.moveModel([GPT3_START, SFT_POINT], now, false, true);
      else if (weights) scene.moveModel(hops(SFT_POINT, practiceTarget(weights, SFT_POINT), 8, 0.42), now + (animate ? 0.1 : 0), animate);
    }
    scene.setAnchor(stage >= 1 ? SFT_POINT : null);
    shown.current = { stage, weights };
    invalidate();
  }, [scene, stage, weights, reduced, spin, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    scene.turn(spin.step(dt));
    const moving = scene.update(spin.time());
    const project = (o: THREE.Object3D) => {
      o.getWorldPosition(scratch).project(camera);
      return { x: ((scratch.x + 1) / 2) * size.width, y: ((1 - scratch.y) / 2) * size.height };
    };
    const cards = scene.cardAnchors.map(project);
    spin.setProjected(cards);
    const [follows, facts] = scene.axisAnchors.map(project) as [{ x: number; y: number }, { x: number; y: number }];
    // The front axis stays inside the stage; the left one stands upright at the stage's edge.
    const half = AXIS_W / 2 + 4;
    spots.set([
      ...cards.map((p) => ({ ...p, o: 1 })),
      { ...project(scene.modelAnchor), o: 1 },
      { x: Math.min(size.width - half, Math.max(half, follows.x)), y: Math.min(size.height - 18, follows.y), o: 1 },
      { x: Math.max(UPRIGHT_X, facts.x), y: facts.y, o: 1 },
    ]);
    if (moving || spin.moving()) invalidate();
  });

  // eslint-disable-next-line react/no-unknown-property -- a React Three Fiber element, not DOM
  return <primitive object={scene.root} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  prompt: { borderWidth: 2, borderRadius: radius.sm, padding: space.md, gap: space.xs },
  figure: { gap: space.sm },
  stage: { height: STAGE_H, borderRadius: radius.sm, borderWidth: 2, borderBottomWidth: 4, overflow: 'hidden' },
  floating: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 1 },
  modelTag: { borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 1 },
  readout: { gap: space.sm },
  meter: { gap: 4 },
  meterHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  meterValue: { fontVariant: ['tabular-nums'] },
  track: { height: 12, borderRadius: 3, borderWidth: 1.5, overflow: 'hidden' },
  fill: { height: '100%' },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  score: { fontSize: 22, lineHeight: 28, fontVariant: ['tabular-nums'] },
  steps: { gap: space.md },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  node: { width: 34, height: 34, borderRadius: radius.xs, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  nodeText: { fontSize: 15, lineHeight: 20 },
  stepBody: { flex: 1, gap: space.sm },
  stepTitle: { fontSize: 15, lineHeight: 20 },
  action: { alignSelf: 'flex-start' },
  answers: { gap: space.sm },
  answer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1.5, borderRadius: radius.sm, padding: space.sm },
  letter: { width: 28, height: 28, borderWidth: 1.5, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  rank: { minWidth: 30, textAlign: 'right' },
  learned: { gap: space.xs },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footnote: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
});
