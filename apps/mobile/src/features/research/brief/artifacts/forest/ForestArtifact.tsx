import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import * as THREE from 'three';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight } from '@/ui/icons';
import { Segmented } from '@/ui/Segmented';
import { Canvas, useFrame, useThree } from '../../../holo/fiber';
import { PartLabel, RichText, Slab, SourceChip, Well } from '../../parts';
import { copyFor, questionText, voteText, type Say } from './copy';
import { AGES, FOREST, START_STUDENT, TREE_COUNT, verdict, votes, walk, type Age, type Student, type Vote } from './model';
import { buildForest, treeAngle, type ForestPalette } from './scene';
import { SpinController } from './spin';

/**
 * The student dropout paper's "3D Interactive Artifact" section (owner, 17 Dec 2026): a toy Random
 * Forest in 3D. Build a student with three details; nine trees each ask their questions and vote,
 * and the majority is the forest's answer. Drag to turn the forest; tap a tree to bring it to the
 * front and read the questions it asked. What the toy is, and is not, is in model.ts.
 *
 * The scene renders with React Three Fiber (expo-gl on native, a canvas on the web), on demand:
 * frames are drawn only while something moves, so the card costs nothing while it is read. Touch is
 * read by a layer above the canvas (Gesture Handler), which lets vertical swipes scroll the page.
 */

const STAGE_H = 300;
/** Where the paper reports the risk factors the trees lean on (Cox regression). */
const SOURCE = { label: '§4.3', page: 13 };

export function ForestArtifact({ order, pdfUrl }: { order: number; pdfUrl: string | null }) {
  const lang = useLang();
  const say = useMemo(() => copyFor(lang), [lang]);
  return (
    <Slab title={say('title')} order={order}>
      <ForestBody say={say} pdfUrl={pdfUrl} />
    </Slab>
  );
}

function ForestBody({ say, pdfUrl }: { say: Say; pdfUrl: string | null }) {
  const colors = useColors();
  const [student, setStudent] = useState<Student>(START_STUDENT);
  const [selected, setSelected] = useState<number | null>(null);
  const all = useMemo(() => votes(student), [student]);
  const answer = verdict(all);
  const drops = all.filter((v) => v === 'drop').length;

  // A light tap when the forest changes its mind.
  const lastAnswer = useRef(answer);
  useEffect(() => {
    if (lastAnswer.current !== answer) tick();
    lastAnswer.current = answer;
  }, [answer]);

  const change = (next: Partial<Student>) => setStudent((s) => ({ ...s, ...next }));
  const swatch = (vote: Vote) => (vote === 'drop' ? colors.text : colors.briefBack);

  return (
    <>
      <RichText text={say('intro')} variant="body" />

      <View style={styles.figure}>
        <ForestStage votes={all} answer={answer} selected={selected} onSelect={setSelected} say={say} drops={drops} />
        <View style={styles.legend} importantForAccessibility="no-hide-descendants">
          {(['drop', 'stay'] as const).map((vote) => (
            <View key={vote} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: swatch(vote), borderColor: colors.briefRim }]} />
              <AppText variant="caption" tone="textSecondary">
                {voteText(say, vote)}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.tally} accessibilityLiveRegion="polite">
        <RichText text={say('tally', { n: drops, total: TREE_COUNT })} variant="lead" />
        <View style={styles.verdict}>
          <View style={[styles.verdictMark, { backgroundColor: swatch(answer), borderColor: colors.briefRim }]} />
          <AppText variant="bodyStrong">{say(answer === 'drop' ? 'verdictDrop' : 'verdictStay')}</AppText>
        </View>
      </View>

      {selected === null ? (
        <AppText variant="caption" tone="textSecondary">
          {say('hint')}
        </AppText>
      ) : (
        <TreePath index={selected} student={student} say={say} swatch={swatch} />
      )}

      <View style={styles.controls}>
        <PartLabel>{say('build')}</PartLabel>
        <Control label={say('citizenship')}>
          <Segmented
            label={say('citizenship')}
            value={student.citizenship}
            onChange={(citizenship) => change({ citizenship })}
            options={[
              { value: 'domestic', label: say('domestic') },
              { value: 'international', label: say('international') },
            ]}
          />
        </Control>
        <Control label={say('gender')}>
          <Segmented
            label={say('gender')}
            value={student.gender}
            onChange={(gender) => change({ gender })}
            options={[
              { value: 'woman', label: say('woman') },
              { value: 'man', label: say('man') },
            ]}
          />
        </Control>
        <Control label={say('age')}>
          <Segmented
            label={say('age')}
            value={String(student.age)}
            onChange={(age) => change({ age: Number(age) as Age })}
            options={AGES.map((age) => ({ value: String(age), label: String(age) }))}
          />
        </Control>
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

function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.control}>
      <AppText variant="label" tone="textSecondary">
        {label}
      </AppText>
      {children}
    </View>
  );
}

/** The questions one tree asked this student, each with its answer, ending in the tree's vote. */
function TreePath({ index, student, say, swatch }: { index: number; student: Student; say: Say; swatch: (vote: Vote) => string }) {
  const colors = useColors();
  const path = walk(FOREST[index]!, student);
  return (
    <Well>
      <View style={styles.pathHead}>
        <AppText variant="bodyStrong">{say('tree', { i: index + 1 })}</AppText>
        <View style={styles.pathVote}>
          <AppText variant="label" tone="textSecondary">
            {say('votes')}
          </AppText>
          <View style={[styles.verdictMark, { backgroundColor: swatch(path.vote), borderColor: colors.briefRim }]} />
          <AppText variant="label" weight="bold">
            {voteText(say, path.vote)}
          </AppText>
        </View>
      </View>
      <View style={styles.steps} accessibilityRole="list">
        {path.steps.map((step, k) => (
          <View key={k} style={styles.step}>
            {k > 0 ? <ArrowRight size={12} weight="bold" color={colors.textSecondary} /> : null}
            <AppText variant="label">{questionText(say, step.question)}</AppText>
            <View style={[styles.answer, { borderColor: colors.briefRim, backgroundColor: colors.briefBand }]}>
              <AppText variant="caption" weight="bold">
                {say(step.answer ? 'yes' : 'no')}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </Well>
  );
}

interface StageProps {
  votes: Vote[];
  answer: Vote;
  selected: number | null;
  onSelect: (index: number | null) => void;
  say: Say;
  drops: number;
}

function ForestStage({ votes: all, answer, selected, onSelect, say, drops }: StageProps) {
  const colors = useColors();
  const reduced = useReducedMotion();
  // On first sight the forest turns into place, unless motion is reduced.
  const [spin] = useState(() => (reduced ? new SpinController(0, null) : new SpinController(1.5, 0)));

  const palette = useMemo<ForestPalette>(
    () => ({ ground: colors.briefFace, stay: colors.briefBack, band: colors.briefBand, drop: colors.text, ink: colors.briefRim }),
    [colors.briefFace, colors.briefBack, colors.briefBand, colors.text, colors.briefRim],
  );

  const select = (index: number | null) => {
    if (index !== null) {
      tick();
      spin.spinTo(-treeAngle(index));
    }
    onSelect(index);
    spin.wake();
  };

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
        if (index !== null) tick();
        if (index !== null) spin.spinTo(-treeAngle(index));
        onSelect(index);
        spin.wake();
      });
    return Gesture.Race(pan, tap);
  }, [spin, onSelect]);

  const step = (by: number) => select((((selected ?? (by > 0 ? -1 : 0)) + by) % TREE_COUNT + TREE_COUNT) % TREE_COUNT);

  return (
    <View style={[styles.stage, { backgroundColor: colors.briefWell, borderColor: colors.briefRim }]}>
      <Canvas
        style={StyleSheet.absoluteFill}
        frameloop="demand"
        flat
        dpr={[1, 2]}
        camera={{ fov: 34, position: [0, 5.1, 9.6], near: 0.1, far: 60 }}
        gl={{ antialias: true }}
        onCreated={(state) => {
          state.gl.setClearColor(new THREE.Color(colors.briefWell), 1);
          state.camera.lookAt(0, 0.45, 0);
          spin.setWake(state.invalidate);
        }}
      >
        <ForestScene palette={palette} votes={all} answer={answer} selected={selected} spin={spin} reduced={reduced} background={colors.briefWell} />
      </Canvas>
      <GestureDetector gesture={gesture}>
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={say('sceneLabel', { n: drops, total: TREE_COUNT })}
          accessibilityHint={say('sceneHint')}
          accessibilityValue={{ text: selected === null ? undefined : say('tree', { i: selected + 1 }) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        />
      </GestureDetector>
    </View>
  );
}

interface SceneProps {
  palette: ForestPalette;
  votes: Vote[];
  answer: Vote;
  selected: number | null;
  spin: SpinController;
  reduced: boolean;
  background: string;
}

function ForestScene({ palette, votes: all, answer, selected, spin, reduced, background }: SceneProps) {
  const [scene] = useState(() => buildForest(palette));
  const { camera, size, gl, invalidate } = useThree();
  const first = useRef(true);
  const scratch = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => () => scene.dispose(), [scene]);

  // Keep the whole stage in view on a narrow card: step the camera back as the canvas narrows.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const back = aspect < 1.15 ? 1.15 / aspect : 1;
    camera.position.set(0, 5.1 * back, 9.6 * back);
    camera.lookAt(0, 0.45, 0);
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  useEffect(() => {
    scene.setPalette(palette);
    gl.setClearColor(new THREE.Color(background), 1);
    invalidate();
  }, [scene, palette, gl, background, invalidate]);

  useEffect(() => {
    // The first round waits for the turn into place; later rounds start at once.
    const delay = first.current && !reduced ? 0.55 : 0;
    first.current = false;
    scene.setVotes(all, answer, spin.time() + delay, !reduced);
    invalidate();
  }, [scene, all, answer, reduced, spin, invalidate]);

  useEffect(() => {
    scene.setSelected(selected);
    invalidate();
  }, [scene, selected, invalidate]);

  useFrame((_, delta) => {
    // On demand, the first frame after a pause reports the whole pause: cap it.
    const dt = Math.min(delta, 1 / 30);
    scene.turn(spin.step(dt));
    const voting = scene.update(spin.time());
    // Where each tree's crown is on screen, for taps.
    spin.setProjected(
      scene.anchors.map((anchor) => {
        anchor.getWorldPosition(scratch).project(camera);
        return { x: ((scratch.x + 1) / 2) * size.width, y: ((1 - scratch.y) / 2) * size.height };
      }),
    );
    if (voting || spin.moving()) invalidate();
  });

  // eslint-disable-next-line react/no-unknown-property -- a React Three Fiber element, not DOM
  return <primitive object={scene.root} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  figure: { gap: space.sm },
  stage: { height: STAGE_H, borderRadius: radius.sm, borderWidth: 2, borderBottomWidth: 4, overflow: 'hidden' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 2, borderWidth: 1.5 },
  tally: { gap: space.xs },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  verdictMark: { width: 14, height: 14, borderRadius: 3, borderWidth: 1.5 },
  pathHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  pathVote: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: space.sm, columnGap: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  answer: { borderWidth: 1.5, borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 1 },
  controls: { gap: space.md },
  control: { gap: 6 },
  footnote: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
});
