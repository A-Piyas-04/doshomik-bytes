import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import * as THREE from 'three';
import type { Field } from '@/api/types';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { AppText } from '@/ui/AppText';
import { fieldName } from '../../fields';
import { Canvas, useFrame, useThree } from './fiber';
import { HOLO_TINT } from './materials';
import { RingController } from './ring';
import { buildStage } from './stage';

/**
 * The Roadmaps pane's field picker, as a real 3D hologram (owner, 12 Dec 2026: "a realistic
 * holographic 3D model from scratch", outside the app's design rules for this piece only).
 *
 * Five models, one per field, orbit over a projector on a dark stage, rendered in WebGL with
 * React Three Fiber (expo-gl on native, a canvas on the web). Swipe sideways to turn the ring: the
 * finger moves it directly, and on release a spring carries the swipe's speed and lands on the
 * nearest field. Tap a model at the side to turn it to the front; tap the one in front to open its
 * roadmap. The ring settling on a field reports it (`onFront`); the caption follows the field
 * passing the front as you drag.
 *
 * Touch is read by an invisible layer above the canvas (Gesture Handler), never by the canvas, so
 * swipes and taps behave the same on every platform. The ring's physics live in a RingController
 * outside React, so a frame never waits on a render. The renderer stops when `active` is false.
 */

const STAGE_H = 380;

export interface HoloRingHandle {
  spinTo: (slug: string) => void;
}

interface Props {
  fields: Field[];
  initial: string | undefined;
  onFront: (slug: string) => void;
  onOpen: (slug: string) => void;
  /** Render only while the pane is on screen. */
  active: boolean;
}

export const HoloRing = forwardRef<HoloRingHandle, Props>(function HoloRing({ fields, initial, onFront, onOpen, active }, ref) {
  const lang = useLang();
  const reduced = useReducedMotion();
  const n = fields.length;
  const [ring] = useState(() => new RingController(n, Math.max(0, fields.findIndex((f) => f.slug === initial))));
  const [passing, setPassing] = useState(ring.passingIndex());
  const slugs = useMemo(() => fields.map((f) => f.slug), [fields]);

  // The controller calls back into React only when a field passes the front or the ring settles.
  useEffect(() => {
    ring.listen({
      pass: (index) => {
        tick();
        setPassing(index);
      },
      settle: (index) => onFront(fields[index]!.slug),
    });
  }, [ring, fields, onFront]);

  useImperativeHandle(ref, () => ({ spinTo: (slug) => ring.spinTo(Math.max(0, fields.findIndex((f) => f.slug === slug))) }), [ring, fields]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .onStart(() => ring.dragStart())
      .onUpdate((e) => ring.dragMove(e.translationX))
      .onEnd((e) => ring.dragEnd(e.velocityX))
      .onFinalize(() => ring.dragCancel());
    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(10)
      .onEnd((e) => {
        const index = ring.hit(e.x, e.y);
        if (index === null) return;
        if (index === ring.frontIndex()) onOpen(fields[index]!.slug);
        else ring.spinTo(index);
      });
    return Gesture.Race(pan, tap);
  }, [ring, fields, onOpen]);

  const front = fields[passing]!;
  const turn = (by: number) => ring.spinTo(ring.frontIndex() + by);

  return (
    <View style={styles.stage}>
      <Canvas
        style={StyleSheet.absoluteFill}
        frameloop={active ? 'always' : 'never'}
        dpr={[1, 2]}
        camera={{ fov: 34, position: [0, 2.0, 8.4], near: 0.1, far: 60 }}
        gl={{ antialias: true }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(new THREE.Color('#02050b'), 1);
          camera.lookAt(0, 0.98, 0);
        }}
      >
        <HoloScene slugs={slugs} ring={ring} reduced={reduced} />
      </Canvas>

      <GestureDetector gesture={gesture}>
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={fieldName(front, lang)}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment') turn(1);
            else if (e.nativeEvent.actionName === 'decrement') turn(-1);
            else onOpen(front.slug);
          }}
        >
          <View pointerEvents="none" style={styles.caption}>
            <Animated.View key={front.slug} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={styles.captionInner}>
              <AppText variant="meta" style={[styles.index, { color: HOLO_TINT[front.slug] ?? '#6FE7FF' }]}>
                {String(passing + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </AppText>
              <AppText variant="display" style={styles.name} numberOfLines={1}>
                {fieldName(front, lang)}
              </AppText>
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
    </View>
  );
});

function HoloScene({ slugs, ring, reduced }: { slugs: string[]; ring: RingController; reduced: boolean }) {
  const stage = useMemo(() => buildStage(slugs), [slugs]);
  const { camera, size } = useThree();
  const scratch = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => () => stage.dispose(), [stage]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const pos = ring.step(dt);
    stage.update(pos, ring.time(), dt, reduced);
    // Where each model is on screen, for taps.
    ring.setProjected(
      stage.items.map((item) => {
        scratch.setFromMatrixPosition(item.anchor.matrixWorld).project(camera);
        return { x: ((scratch.x + 1) / 2) * size.width, y: ((1 - scratch.y) / 2) * size.height };
      }),
    );
  });

  // eslint-disable-next-line react/no-unknown-property -- a React Three Fiber element, not DOM
  return <primitive object={stage.root} />;
}

const styles = StyleSheet.create({
  stage: { height: STAGE_H, backgroundColor: '#02050b', overflow: 'hidden' },
  caption: { position: 'absolute', left: 0, right: 0, top: 20, alignItems: 'center' },
  captionInner: { alignItems: 'center', gap: 4 },
  index: { letterSpacing: 3 },
  name: { color: '#F2F8FF', letterSpacing: 0.5 },
});
