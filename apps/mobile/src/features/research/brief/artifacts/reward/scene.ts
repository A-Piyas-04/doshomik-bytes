import * as THREE from 'three';
import { disposeTree } from '../../../holo/materials';
import { ANSWERS, rewardRange, reward, type Point, type Ranking, type Weights } from './model';

/**
 * The reward artifact's scene in plain three.js: a thick square board whose top is the reward
 * model's score (flat until it has learned, then tilted so preferred answers sit higher, deeper
 * yellow for more reward), the four answers as cards on its corners, and the model as a small ink
 * robot standing on it. After step 1 a ring marks where the model copied the examples, and a leash
 * runs from it to the robot (the paper's penalty for drifting). Dots mark the robot's past stops.
 *
 * Board coordinates: `x` (does what was asked) runs left to right, `z` (sticks to facts) from the
 * front to the back. `update(t)` draws a moment and reports whether anything is still moving, so
 * the canvas renders only while it must.
 */

export interface RewardPalette {
  /** The board's low ground. */
  low: string;
  /** The board's high ground and its sides. */
  high: string;
  /** A ranked card. */
  band: string;
  /** Outlines, grid, the robot. */
  ink: string;
}

const SIZE = 4;
const N = 16;
const BASE = -0.22;
const FLAT = 0.5;
const LOW = 0.12;
const RISE = 1.35;
const TILT = 0.8;
const HOP = 0.34;
const CARD = { w: 0.52, h: 0.66, d: 0.06 };
const CORNER = 0.09;
const TRAIL = 24;

const wx = (x: number) => (x - 0.5) * SIZE;
const wz = (z: number) => (0.5 - z) * SIZE;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);

type Height = (x: number, z: number) => number;

function heightOf(w: Weights | null): Height {
  if (!w) return () => FLAT;
  const { min, max } = rewardRange(w);
  if (max - min < 1e-9) return () => FLAT;
  return (x, z) => LOW + (RISE * (reward(w, { x, z }) - min)) / (max - min);
}

export interface RewardScene {
  root: THREE.Group;
  turn: (angle: number) => void;
  /** The four cards' centres, in ANSWERS order; the robot's head; the two axes' labels. */
  cardAnchors: THREE.Object3D[];
  modelAnchor: THREE.Object3D;
  axisAnchors: [THREE.Object3D, THREE.Object3D];
  setPalette: (palette: RewardPalette) => void;
  setWeights: (w: Weights | null, now: number, animate: boolean) => void;
  setRanks: (ranking: Ranking) => void;
  /** Hop through `stops` from where the robot is; `restart` puts it at stops[0] first and clears the trail. */
  moveModel: (stops: Point[], now: number, animate: boolean, restart?: boolean) => void;
  setAnchor: (p: Point | null) => void;
  update: (t: number) => boolean;
  dispose: () => void;
}

export function buildReward(initial: RewardPalette): RewardScene {
  let palette = initial;
  const root = new THREE.Group();
  const table = new THREE.Group();
  root.add(table);

  root.add(new THREE.HemisphereLight('#ffffff', '#e8b44a', 1.9));
  const key = new THREE.DirectionalLight('#ffffff', 2.1);
  key.position.set(3.5, 6, 4.5);
  root.add(key);

  const inkSolid = new THREE.MeshBasicMaterial({ color: palette.ink });
  const inkHull = new THREE.MeshBasicMaterial({ color: palette.ink, side: THREE.BackSide });
  const low = new THREE.Color(palette.low);
  const high = new THREE.Color(palette.high);

  // ---- The board: the reward surface on top, deep-yellow sides down to a flat base ----
  const topGeo = new THREE.BufferGeometry();
  const topPos = new Float32Array((N + 1) * (N + 1) * 3);
  const topCol = new Float32Array((N + 1) * (N + 1) * 3);
  const topIdx: number[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      topIdx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
    }
  topGeo.setAttribute('position', new THREE.BufferAttribute(topPos, 3));
  topGeo.setAttribute('color', new THREE.BufferAttribute(topCol, 3));
  topGeo.setIndex(topIdx);
  const topMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  table.add(new THREE.Mesh(topGeo, topMat));

  const wallGeo = new THREE.BufferGeometry();
  const wallPos = new Float32Array(4 * (N + 1) * 2 * 3);
  const wallIdx: number[] = [];
  for (let s = 0; s < 4; s++)
    for (let i = 0; i < N; i++) {
      const a = s * (N + 1) * 2 + i * 2;
      wallIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  wallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos, 3));
  wallGeo.setIndex(wallIdx);
  const wallMat = new THREE.MeshStandardMaterial({ color: palette.high, roughness: 0.85, side: THREE.DoubleSide });
  table.add(new THREE.Mesh(wallGeo, wallMat));

  // Grid lines on the surface (faint), and the board's edges (solid).
  const GRID = 4;
  const gridGeo = new THREE.BufferGeometry();
  const gridPos = new Float32Array((GRID - 1) * 2 * N * 2 * 3);
  gridGeo.setAttribute('position', new THREE.BufferAttribute(gridPos, 3));
  const gridMat = new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.28 });
  table.add(new THREE.LineSegments(gridGeo, gridMat));
  const edgeGeo = new THREE.BufferGeometry();
  const edgePos = new Float32Array((4 * N * 2 + 4 * 2 + 4 * 2) * 3);
  edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
  table.add(new THREE.LineSegments(edgeGeo, inkSolid));

  // ---- The answer cards on the corners ----
  const cardGeo = new THREE.BoxGeometry(CARD.w, CARD.h, CARD.d);
  const lineGeo = new THREE.BoxGeometry(CARD.w * 0.62, 0.035, 0.01);
  const cards = ANSWERS.map((answer) => {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
    const hull = new THREE.Mesh(cardGeo, inkHull);
    hull.scale.set(1.08, 1.06, 1.4);
    const face = new THREE.Mesh(cardGeo, mat);
    group.add(hull, face);
    // Three lines of "writing" on the card.
    [0.12, 0, -0.12].forEach((y, k) => {
      const line = new THREE.Mesh(lineGeo, inkSolid);
      line.position.set(k === 2 ? -0.05 : 0, y - 0.04, CARD.d / 2 + 0.006);
      if (k === 2) line.scale.x = 0.7;
      group.add(line);
    });
    const anchor = new THREE.Object3D();
    anchor.position.y = CARD.h / 2 + 0.16;
    group.add(anchor);
    const at = { x: answer.at.x === 1 ? 1 - CORNER : CORNER, z: answer.at.z === 1 ? 1 - CORNER : CORNER };
    table.add(group);
    return { key: answer.key, group, mat, anchor, at };
  });

  // ---- The model: a small ink robot ----
  const robot = new THREE.Group();
  const inkLit = new THREE.MeshStandardMaterial({ color: palette.ink, roughness: 0.45 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.16, 6, 18), inkLit);
  body.position.y = 0.15 + 0.08;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 22, 16), inkLit);
  head.position.y = 0.6;
  const visorMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), visorMat);
  visor.position.set(0, 0.62, 0.13);
  const bulbMat = new THREE.MeshBasicMaterial({ color: palette.high });
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), inkSolid);
  antenna.position.y = 0.8;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), bulbMat);
  bulb.position.y = 0.88;
  const shadowMat = new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.14, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  const modelAnchor = new THREE.Object3D();
  modelAnchor.position.y = 1.02;
  robot.add(body, head, visor, antenna, bulb, modelAnchor);
  table.add(robot, shadow);

  // ---- Where step 1 left the model, and the leash back to it ----
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.24, 32), inkSolid);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  const leashGeo = new THREE.BufferGeometry();
  const leashPos = new Float32Array(6);
  leashGeo.setAttribute('position', new THREE.BufferAttribute(leashPos, 3));
  const leash = new THREE.Line(leashGeo, inkSolid);
  leash.visible = false;
  table.add(ring, leash);

  // ---- The trail of past stops ----
  const dotGeo = new THREE.SphereGeometry(0.045, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.45 });
  const dots = Array.from({ length: TRAIL }, () => {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.visible = false;
    table.add(dot);
    return dot;
  });

  // ---- The axes' label points, just off the front and left edges ----
  const axisFollows = new THREE.Object3D();
  axisFollows.position.set(0, BASE - 0.1, SIZE / 2 + 0.45);
  const axisFacts = new THREE.Object3D();
  axisFacts.position.set(-SIZE / 2 - 1.0, BASE - 0.1, 0);
  table.add(axisFollows, axisFacts);

  // ---- State ----
  let hFrom: Height = heightOf(null);
  let hTo: Height = hFrom;
  let tiltAt = -Infinity;
  let pos: Point = { x: 0.5, z: 0.5 };
  let queue: { from: Point; to: Point; at: number }[] = [];
  let trail: { p: Point; at: number }[] = [];
  let anchorAt: Point | null = null;
  let now = 0;

  const height: Height = (x, z) => {
    const k = ease(clamp01((now - tiltAt) / TILT));
    return k >= 1 ? hTo(x, z) : hFrom(x, z) + (hTo(x, z) - hFrom(x, z)) * k;
  };

  const scratch = new THREE.Color();
  const drawBoard = () => {
    let minH = Infinity;
    let maxH = -Infinity;
    for (const [x, z] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const v = height(x, z);
      minH = Math.min(minH, v);
      maxH = Math.max(maxH, v);
    }
    const spread = maxH - minH;
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const x = i / N;
        const z = j / N;
        const h = height(x, z);
        const v = (j * (N + 1) + i) * 3;
        topPos[v] = wx(x);
        topPos[v + 1] = h;
        topPos[v + 2] = wz(z);
        scratch.copy(low).lerp(high, spread < 1e-6 ? 0.15 : (h - minH) / spread);
        topCol[v] = scratch.r;
        topCol[v + 1] = scratch.g;
        topCol[v + 2] = scratch.b;
      }
    topGeo.attributes.position!.needsUpdate = true;
    topGeo.attributes.color!.needsUpdate = true;
    topGeo.computeVertexNormals();

    // Walls: front (z 0), back (z 1), left (x 0), right (x 1).
    const sides: ((u: number) => Point)[] = [(u) => ({ x: u, z: 0 }), (u) => ({ x: u, z: 1 }), (u) => ({ x: 0, z: u }), (u) => ({ x: 1, z: u })];
    sides.forEach((side, s) => {
      for (let i = 0; i <= N; i++) {
        const p = side(i / N);
        const v = (s * (N + 1) * 2 + i * 2) * 3;
        wallPos[v] = wx(p.x);
        wallPos[v + 1] = height(p.x, p.z);
        wallPos[v + 2] = wz(p.z);
        wallPos[v + 3] = wx(p.x);
        wallPos[v + 4] = BASE;
        wallPos[v + 5] = wz(p.z);
      }
    });
    wallGeo.attributes.position!.needsUpdate = true;
    wallGeo.computeVertexNormals();

    let g = 0;
    const put = (arr: Float32Array, at: number, p: Point, lift = 0.006) => {
      arr[at] = wx(p.x);
      arr[at + 1] = height(p.x, p.z) + lift;
      arr[at + 2] = wz(p.z);
    };
    for (let k = 1; k < GRID; k++) {
      const c = k / GRID;
      for (let i = 0; i < N; i++) {
        put(gridPos, g, { x: i / N, z: c });
        put(gridPos, g + 3, { x: (i + 1) / N, z: c });
        put(gridPos, g + 6, { x: c, z: i / N });
        put(gridPos, g + 9, { x: c, z: (i + 1) / N });
        g += 12;
      }
    }
    gridGeo.attributes.position!.needsUpdate = true;

    let e = 0;
    sides.forEach((side) => {
      for (let i = 0; i < N; i++) {
        put(edgePos, e, side(i / N), 0.004);
        put(edgePos, e + 3, side((i + 1) / N), 0.004);
        e += 6;
      }
    });
    const corners: Point[] = [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 1, z: 1 },
      { x: 0, z: 1 },
    ];
    corners.forEach((c, k) => {
      put(edgePos, e, c, 0);
      edgePos[e + 3] = wx(c.x);
      edgePos[e + 4] = BASE;
      edgePos[e + 5] = wz(c.z);
      const d = corners[(k + 1) % 4]!;
      edgePos[e + 6] = wx(c.x);
      edgePos[e + 7] = BASE;
      edgePos[e + 8] = wz(c.z);
      edgePos[e + 9] = wx(d.x);
      edgePos[e + 10] = BASE;
      edgePos[e + 11] = wz(d.z);
      e += 12;
    });
    edgeGeo.attributes.position!.needsUpdate = true;

    for (const card of cards) card.group.position.set(wx(card.at.x), height(card.at.x, card.at.z) + CARD.h / 2 + 0.02, wz(card.at.z));
    if (anchorAt) {
      ring.position.set(wx(anchorAt.x), height(anchorAt.x, anchorAt.z) + 0.012, wz(anchorAt.z));
    }
  };

  const placeRobot = (p: Point, lift: number) => {
    const ground = height(p.x, p.z);
    robot.position.set(wx(p.x), ground + lift, wz(p.z));
    shadow.position.set(wx(p.x), ground + 0.01, wz(p.z));
    shadowMat.opacity = 0.14 * (1 - Math.min(1, lift * 2.5));
    if (anchorAt && leash.visible) {
      leashPos[0] = wx(anchorAt.x);
      leashPos[1] = height(anchorAt.x, anchorAt.z) + 0.03;
      leashPos[2] = wz(anchorAt.z);
      leashPos[3] = robot.position.x;
      leashPos[4] = robot.position.y + 0.16;
      leashPos[5] = robot.position.z;
      leashGeo.attributes.position!.needsUpdate = true;
    }
  };

  const drawTrail = () => {
    const reached = trail.filter((s) => s.at <= now).slice(-TRAIL);
    dots.forEach((dot, i) => {
      const stop = reached[i];
      dot.visible = !!stop;
      if (stop) dot.position.set(wx(stop.p.x), height(stop.p.x, stop.p.z) + 0.05, wz(stop.p.z));
    });
  };

  const frame = () => {
    drawBoard();
    let lift = 0;
    const active = queue.find((hop) => now < hop.at + HOP);
    if (active && now >= active.at) {
      const k = clamp01((now - active.at) / HOP);
      const e = ease(k);
      pos = { x: active.from.x + (active.to.x - active.from.x) * e, z: active.from.z + (active.to.z - active.from.z) * e };
      lift = 0.3 * Math.sin(Math.PI * k);
    } else if (!active && queue.length) {
      pos = queue[queue.length - 1]!.to;
      queue = [];
    }
    placeRobot(pos, lift);
    drawTrail();
  };

  frame();

  return {
    root,
    turn: (angle) => {
      table.rotation.y = angle;
    },
    cardAnchors: cards.map((card) => card.anchor),
    modelAnchor,
    axisAnchors: [axisFollows, axisFacts],
    setPalette: (next) => {
      palette = next;
      low.set(next.low);
      high.set(next.high);
      wallMat.color.set(next.high);
      inkSolid.color.set(next.ink);
      inkHull.color.set(next.ink);
      inkLit.color.set(next.ink);
      gridMat.color.set(next.ink);
      dotMat.color.set(next.ink);
      shadowMat.color.set(next.ink);
      bulbMat.color.set(next.high);
      frame();
    },
    setWeights: (w, at, animate) => {
      // Tilt from the board as it stands now, even mid-tilt.
      const k = ease(clamp01((now - tiltAt) / TILT));
      const a = hFrom;
      const b = hTo;
      hFrom = k >= 1 ? b : (x, z) => a(x, z) + (b(x, z) - a(x, z)) * k;
      hTo = heightOf(w);
      tiltAt = animate ? at : -Infinity;
      if (!animate) frame();
    },
    setRanks: (ranking) => {
      for (const card of cards) card.mat.color.set(ranking.includes(card.key) ? palette.band : '#ffffff');
    },
    moveModel: (stops, at, animate, restart) => {
      if (restart) {
        trail = [];
        queue = [];
        pos = stops[0] ?? pos;
        stops = stops.slice(1);
      }
      // A dot marks each place the robot leaves.
      if (!animate) {
        let from = pos;
        for (const p of stops) {
          trail.push({ p: from, at: -Infinity });
          from = p;
        }
        pos = from;
        queue = [];
        frame();
        return;
      }
      let from = queue.length ? queue[queue.length - 1]!.to : pos;
      let start = Math.max(at, queue.length ? queue[queue.length - 1]!.at + HOP : at);
      for (const p of stops) {
        queue.push({ from, to: p, at: start });
        trail.push({ p: from, at: start });
        from = p;
        start += HOP;
      }
    },
    setAnchor: (p) => {
      anchorAt = p;
      ring.visible = !!p;
      leash.visible = !!p;
      frame();
    },
    update: (t) => {
      now = t;
      frame();
      const tilting = now < tiltAt + TILT;
      return tilting || queue.length > 0;
    },
    dispose: () => disposeTree(root),
  };
}
