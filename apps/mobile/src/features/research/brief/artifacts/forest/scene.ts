import * as THREE from 'three';
import { disposeTree } from '../../../holo/materials';
import { TREE_COUNT, type Vote } from './model';

/**
 * The forest artifact's scene in plain three.js: a round yellow stage with an ink rim, nine low-poly
 * trees on a ring, a student in a mortarboard on a pedestal at the centre, and a tally ring on the
 * floor with one segment per tree. Shapes carry an ink outline (an inverted hull), so the scene reads
 * like the brief's inked cards. A tree's crown is ink when it votes "drop out" and the brief's deep
 * yellow when it votes "stay": the same two colours as the brief's "Students in the data" chart.
 *
 * `setVotes` starts a round of voting: each tree in turn pops, takes its colour and throws a ballot
 * to its tally segment; when the last lands, the halo under the student takes the forest's answer.
 * `update(t)` draws a moment and reports whether anything is still moving, so the canvas renders
 * only while it must.
 */

export interface ForestPalette {
  /** The stage's top. */
  ground: string;
  /** The stage's side, and a "stay" vote. */
  stay: string;
  /** The pedestal. */
  band: string;
  /** A "drop out" vote. */
  drop: string;
  /** Outlines, the selection ring, the mortarboard. */
  ink: string;
}

const RING = 2.2;
const DISC = 3.15;
const DISC_H = 0.3;
const TRUNK = '#8A5A2E';
const STUDENT = '#FFFFFF';
const OUTLINE = 1.07;
/** A tree's place round the ring: 0 is the front (towards the camera), counting anticlockwise from above. */
export const treeAngle = (i: number) => (i * Math.PI * 2) / TREE_COUNT;

/** When each tree's turn starts after the previous one, and how long its ballot flies (s). */
const STAGGER = 0.08;
const POP = 0.3;
const FLY = 0.5;
const LAND = 0.18;

interface TreeItem {
  group: THREE.Group;
  crown: THREE.Group;
  crownMat: THREE.MeshStandardMaterial;
  segMat: THREE.MeshStandardMaterial;
  ballot: THREE.Object3D;
  ballotMat: THREE.MeshBasicMaterial;
  select: THREE.Mesh;
  /** Where the tree's crown is, for taps (world position after the forest turns). */
  anchor: THREE.Object3D;
  from: THREE.Color;
  to: THREE.Color;
  segFrom: THREE.Color;
  t0: number;
  vote: Vote | null;
  path: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
}

export interface ForestScene {
  root: THREE.Group;
  /** Turn the stage (everything on it) to an angle round the vertical. */
  turn: (angle: number) => void;
  anchors: THREE.Object3D[];
  setPalette: (palette: ForestPalette) => void;
  setVotes: (votes: readonly Vote[], verdict: Vote, now: number, animate: boolean) => void;
  setSelected: (index: number | null) => void;
  update: (t: number) => boolean;
  dispose: () => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);

function outlined(geometry: THREE.BufferGeometry, material: THREE.Material, ink: THREE.MeshBasicMaterial, scale = OUTLINE) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, material);
  const hull = new THREE.Mesh(geometry, ink);
  hull.scale.setScalar(scale);
  group.add(hull, mesh);
  return group;
}

export function buildForest(initial: ForestPalette): ForestScene {
  let palette = initial;
  const root = new THREE.Group();
  const turntable = new THREE.Group();
  root.add(turntable);

  const colorOf = (vote: Vote) => new THREE.Color(vote === 'drop' ? palette.drop : palette.stay);

  // ---- Light: a bright sky, a warm floor bounce, one key light from the upper right ----
  root.add(new THREE.HemisphereLight('#ffffff', '#e8b44a', 1.9));
  const key = new THREE.DirectionalLight('#ffffff', 2.1);
  key.position.set(3.5, 6, 4.5);
  root.add(key);

  const inkMat = new THREE.MeshBasicMaterial({ color: palette.ink, side: THREE.BackSide });
  const inkSolid = new THREE.MeshBasicMaterial({ color: palette.ink });

  // ---- The stage: pale top, deep-yellow side, an ink rim round the top edge ----
  const groundTop = new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 0.92 });
  const groundSide = new THREE.MeshStandardMaterial({ color: palette.stay, roughness: 0.85 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(DISC, DISC + 0.06, DISC_H, 96), [groundSide, groundTop, groundSide]);
  disc.position.y = -DISC_H / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(DISC, 0.035, 8, 120), inkSolid);
  rim.rotation.x = Math.PI / 2;
  const rimLow = new THREE.Mesh(new THREE.TorusGeometry(DISC + 0.06, 0.035, 8, 120), inkSolid);
  rimLow.rotation.x = Math.PI / 2;
  rimLow.position.y = -DISC_H;
  // The ring the trees stand on, faint.
  const trackMat = new THREE.MeshBasicMaterial({ color: palette.stay, transparent: true, opacity: 0.55 });
  const track = new THREE.Mesh(new THREE.RingGeometry(RING - 0.03, RING + 0.03, 120), trackMat);
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0.004;
  turntable.add(disc, rim, rimLow, track);

  // ---- The student on a pedestal, with a halo that takes the forest's answer ----
  const bandMat = new THREE.MeshStandardMaterial({ color: palette.band, roughness: 0.8 });
  const pedestal = outlined(new THREE.CylinderGeometry(0.6, 0.66, 0.16, 48), bandMat, inkMat, 1.04);
  pedestal.position.y = 0.08;
  const haloMat = new THREE.MeshStandardMaterial({ color: palette.stay, roughness: 0.7, side: THREE.DoubleSide });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.54, 48), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.165;

  const student = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: STUDENT, roughness: 0.6 });
  const body = outlined(new THREE.CapsuleGeometry(0.17, 0.26, 6, 20), bodyMat, inkMat, 1.09);
  body.position.y = 0.17 + 0.13;
  const head = outlined(new THREE.SphereGeometry(0.15, 24, 16), bodyMat, inkMat, 1.1);
  head.position.y = 0.7;
  const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 20), inkSolid);
  capBase.position.y = 0.81;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.36), inkSolid);
  board.position.y = 0.86;
  board.rotation.y = Math.PI / 4;
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), new THREE.MeshBasicMaterial({ color: palette.stay }));
  tassel.position.set(0.17, 0.79, 0);
  student.add(body, head, capBase, board, tassel);
  student.position.y = 0.16;
  turntable.add(pedestal, halo, student);

  // ---- The trees, their tally segments and ballots ----
  const trunkGeo = new THREE.CylinderGeometry(0.07, 0.1, 0.42, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: TRUNK, roughness: 0.9 });
  const tiers: [number, number, number][] = [
    // radius, height, centre height
    [0.5, 0.6, 0.66],
    [0.4, 0.5, 0.98],
    [0.28, 0.42, 1.26],
  ];
  const tierGeos = tiers.map(([r, h]) => new THREE.ConeGeometry(r, h, 7));
  const shadowGeo = new THREE.CircleGeometry(0.55, 32);
  const shadowMat = new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.1, depthWrite: false });
  const selectGeo = new THREE.RingGeometry(0.56, 0.68, 48);
  const ballotGeo = new THREE.SphereGeometry(0.08, 16, 12);
  const half = Math.PI / TREE_COUNT;
  const gap = 0.05;

  const trees: TreeItem[] = Array.from({ length: TREE_COUNT }, (_, i) => {
    const a = treeAngle(i);
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    const group = new THREE.Group();
    group.position.set(sx * RING, 0, cz * RING);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.006;
    const select = new THREE.Mesh(selectGeo, inkSolid);
    select.rotation.x = -Math.PI / 2;
    select.position.y = 0.01;
    select.visible = false;

    const trunk = outlined(trunkGeo, trunkMat, inkMat, 1.18);
    trunk.position.y = 0.21;
    const crownMat = new THREE.MeshStandardMaterial({ color: palette.stay, roughness: 0.75, flatShading: true });
    const crown = new THREE.Group();
    tiers.forEach(([, , y], k) => {
      const tier = outlined(tierGeos[k]!, crownMat, inkMat);
      tier.position.y = y;
      // Each tree turned a little differently, so the forest isn't stamped out.
      tier.rotation.y = i * 0.7 + k * 0.4;
      crown.add(tier);
    });
    const anchor = new THREE.Object3D();
    anchor.position.y = 0.9;
    group.add(shadow, select, trunk, crown, anchor);

    // The tree's tally segment on the floor round the pedestal, pointing at the tree.
    const segMat = new THREE.MeshStandardMaterial({ color: palette.stay, roughness: 0.7, side: THREE.DoubleSide });
    const seg = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.98, 10, 1, a - Math.PI / 2 - half + gap, half * 2 - gap * 2), segMat);
    seg.rotation.x = -Math.PI / 2;
    seg.position.y = 0.012;
    const segEdge = new THREE.Mesh(new THREE.RingGeometry(0.73, 1.01, 10, 1, a - Math.PI / 2 - half + gap - 0.025, half * 2 - gap * 2 + 0.05), inkSolid);
    segEdge.rotation.x = -Math.PI / 2;
    segEdge.position.y = 0.008;

    const ballotMat = new THREE.MeshBasicMaterial({ color: palette.stay });
    const ballot = outlined(ballotGeo, ballotMat, inkMat, 1.25);
    ballot.visible = false;
    turntable.add(group, seg, segEdge, ballot);

    const start = new THREE.Vector3(sx * RING, 1.5, cz * RING);
    const end = new THREE.Vector3(sx * 0.87, 0.08, cz * 0.87);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    mid.y = 2.15;
    return {
      group,
      crown,
      crownMat,
      segMat,
      ballot,
      ballotMat,
      select,
      anchor,
      from: new THREE.Color(palette.stay),
      to: new THREE.Color(palette.stay),
      segFrom: new THREE.Color(palette.stay),
      t0: -Infinity,
      vote: null,
      path: [start, mid, end],
    };
  });

  let verdictFrom = new THREE.Color(palette.stay);
  let verdictTo = new THREE.Color(palette.stay);
  let verdictAt = -Infinity;
  let hop = false;
  let lastVerdict: Vote | null = null;
  let animating = false;
  let endAt = 0;
  let current: { votes: readonly Vote[]; verdict: Vote } | null = null;
  const scratch = new THREE.Vector3();

  const paintNow = () => {
    if (!current) return;
    trees.forEach((tree, i) => {
      const c = colorOf(current!.votes[i]!);
      tree.crownMat.color.copy(c);
      tree.segMat.color.copy(c);
      tree.ballotMat.color.copy(c);
      tree.from.copy(c);
      tree.to.copy(c);
    });
    haloMat.color.copy(colorOf(current.verdict));
  };

  return {
    root,
    turn: (angle) => {
      turntable.rotation.y = angle;
    },
    anchors: trees.map((tree) => tree.anchor),
    setPalette: (next) => {
      palette = next;
      groundTop.color.set(next.ground);
      groundSide.color.set(next.stay);
      trackMat.color.set(next.stay);
      bandMat.color.set(next.band);
      inkMat.color.set(next.ink);
      inkSolid.color.set(next.ink);
      shadowMat.color.set(next.ink);
      (tassel.material as THREE.MeshBasicMaterial).color.set(next.stay);
      paintNow();
    },
    setVotes: (votes, verdict, now, animate) => {
      current = { votes, verdict };
      if (!animate) {
        trees.forEach((tree, i) => {
          tree.vote = votes[i]!;
          tree.t0 = -Infinity;
          tree.ballot.visible = false;
          tree.crown.scale.setScalar(1);
        });
        paintNow();
        lastVerdict = verdict;
        verdictAt = -Infinity;
        hop = false;
        animating = false;
        return;
      }
      // Every tree votes again, one after another, so a change always shows; only a tree whose vote
      // changed takes a new colour.
      trees.forEach((tree, i) => {
        tree.from.copy(tree.crownMat.color);
        tree.to.copy(colorOf(votes[i]!));
        tree.segFrom.copy(tree.segMat.color);
        tree.ballotMat.color.copy(tree.to);
        tree.vote = votes[i]!;
        tree.t0 = now + 0.05 + i * STAGGER;
      });
      verdictFrom = haloMat.color.clone();
      verdictTo = colorOf(verdict);
      verdictAt = now + 0.05 + (TREE_COUNT - 1) * STAGGER + 0.12 + FLY + LAND;
      hop = lastVerdict !== null && lastVerdict !== verdict;
      lastVerdict = verdict;
      endAt = verdictAt + 0.4;
      animating = true;
    },
    setSelected: (index) => {
      trees.forEach((tree, i) => {
        tree.select.visible = i === index;
        tree.group.scale.setScalar(i === index ? 1.1 : 1);
      });
    },
    update: (t) => {
      if (!animating) return false;
      trees.forEach((tree) => {
        const k = clamp01((t - tree.t0) / POP);
        tree.crownMat.color.copy(tree.from).lerp(tree.to, easeOut(k));
        tree.crown.scale.setScalar(1 + 0.16 * Math.sin(Math.PI * k));
        const b = clamp01((t - tree.t0 - 0.12) / FLY);
        tree.ballot.visible = b > 0 && b < 1;
        if (tree.ballot.visible) {
          const [p0, p1, p2] = tree.path;
          const u = 1 - b;
          scratch
            .copy(p0)
            .multiplyScalar(u * u)
            .addScaledVector(p1, 2 * u * b)
            .addScaledVector(p2, b * b);
          tree.ballot.position.copy(scratch);
        }
        const s = clamp01((t - tree.t0 - 0.12 - FLY) / LAND);
        tree.segMat.color.copy(tree.segFrom).lerp(tree.to, s);
      });
      const h = clamp01((t - verdictAt) / 0.25);
      haloMat.color.copy(verdictFrom).lerp(verdictTo, h);
      student.position.y = 0.16 + (hop ? 0.22 * Math.sin(Math.PI * clamp01((t - verdictAt) / 0.38)) : 0);
      if (t >= endAt) {
        animating = false;
        student.position.y = 0.16;
        trees.forEach((tree) => {
          tree.ballot.visible = false;
          tree.crown.scale.setScalar(1);
        });
      }
      return true;
    },
    dispose: () => disposeTree(root),
  };
}
