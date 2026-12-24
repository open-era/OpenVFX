import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { dialDrum, dialFrame, dialPawl } from '../../shapes/dial-drums.ts';

type Knob = 'count' | 'size' | 'teeth' | 'stagger' | 'sparks' | 'burst' | 'glint' | 'dust';

const DURATION = 1.7;
/** Seconds before the first drum starts to turn. */
const T0 = 0.14;
/** Seconds one drum takes to snap through one tooth. */
const ROT_DUR = 0.16;
/** Share of the turn when the pawl drops off the tooth crest into the next valley. */
const CLICK_FRAC = 0.88;
/** Angle of the pawl on the drum rim, radians (upper right). */
const PAWL = (55 * Math.PI) / 180;
/** Distance between neighbouring drum centres, in drum radii. */
const PITCH = 2.7;
/** Height of each drum centre above the floor, in drum radii. */
const DRUM_CENTRE = 1.03;
const DRUM_VALLEY = 0.64;
const DRUM_DEPTH = 0.46;
const PAWL_DEPTH = 0.16;
const PAWL_REACH = 1.42;
const PAWL_KICK = 0.46;
const PAWL_SCALE = 1.15;
const FRAME_DEPTH = 0.18;
const FRAME_BACK = 0.44;
const FRAME_TOP = 2.6;
const FRAME_MARGIN = 1.08;
const PAWL_FRONT = -0.16;
/** Foreshortening of ground heights in a flat 2D host (cos 30 degrees). */
const FLAT_H = Math.sqrt(0.75);
const SPARK_DRAG = 3;
const SPARK_GRAVITY = 5.2;
const DUST_DRAG = 2.6;
const DUST_GRAVITY = 4.2;
const GLINT_LIFE = 0.16;
const FADE_START = DURATION - 0.26;
const FADE_END = DURATION - 0.02;

/** Toothed dial drum outline in drum-radius units: one deep index slot and asymmetric ratchet teeth. */
function drumOutline(teeth: number): Vec2[] {
  const pts: Vec2[] = [];
  const step = TAU / teeth;
  for (let k = 0; k < teeth; k += 1) {
    const a = PAWL - 0.92 * step + k * step;
    const at = (off: number, r: number): void => {
      const t = a + off * step;
      pts.push([Math.cos(t) * r, Math.sin(t) * r]);
    };
    at(0, DRUM_VALLEY);
    at(0.66, 1);
    if (k === 0) {
      // One dial tooth carries a deep V slot: the index mark that turns one step per click.
      at(0.68, 1);
      at(0.75, 0.34);
      at(0.82, 1);
    }
    at(0.84, 1);
    at(0.87, DRUM_VALLEY);
  }
  return pts;
}

/** Pawl lever outline in drum-radius units, pivot at the origin, nose pointing at the drum rim. */
function pawlOutline(): Vec2[] {
  const ux = -Math.cos(PAWL);
  const uz = -Math.sin(PAWL);
  const wx = Math.sin(PAWL);
  const wz = -Math.cos(PAWL);
  const shape: readonly Vec2[] = [
    [0.13, 0.18], [-0.16, 0.12], [-0.18, -0.05], [-0.11, -0.17],
    [0.11, -0.17], [0.32, -0.1], [0.58, -0.08], [0.72, -0.18], [0.79, -0.08],
    [0.71, 0.08], [0.36, 0.11],
  ];
  return shape.map(([s, t]) => [s * ux + t * wx, s * uz + t * wz] as Vec2);
}

/** Back plate standing on the floor behind the row, its top edge notched into an index pointer above each drum. */
function frameOutline(count: number): Vec2[] {
  const half = ((count - 1) / 2) * PITCH + FRAME_MARGIN;
  const pts: Vec2[] = [[-half, 0], [half, 0], [half, FRAME_TOP]];
  for (let i = count - 1; i >= 0; i -= 1) {
    const x = (i - (count - 1) / 2) * PITCH;
    pts.push([x + 0.21, FRAME_TOP], [x, FRAME_TOP - 0.42], [x - 0.21, FRAME_TOP]);
  }
  pts.push([-half, FRAME_TOP]);
  return pts;
}

interface Spark {
  i: number;
  delay: number;
  life: number;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  aspect: number;
  role: Role;
}

interface Puff {
  i: number;
  delay: number;
  life: number;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  rot: number;
  role: Role;
}

function build(fx: Fx<Knob>): void {
  const { count, size, teeth, stagger, sparks, burst, glint, dust } = fx.p as Record<Knob, number>;
  const calm = fx.reduced === true;
  const rand = fx.rand;
  const k = Math.sqrt(fx.intensity);
  const R = size * k;
  const n = Math.max(2, Math.round(count));
  const nTeeth = Math.max(5, Math.round(teeth));
  const step = TAU / nTeeth;
  const pitch = PITCH * R;
  const H = DRUM_CENTRE * R;
  const frameHalf = ((n - 1) / 2) * PITCH + FRAME_MARGIN;
  const xOf = (i: number): number => (i - (n - 1) / 2) * pitch;
  const turnStart = (i: number): number => T0 + i * stagger;
  const clickAt = (i: number): number => turnStart(i) + ROT_DUR * CLICK_FRAC;

  const grow = (t: number): number => ease.outCubic(clamp01(t / 0.08));
  const fade = (t: number): number => 1 - ease.smooth(clamp01((t - FADE_START) / (FADE_END - FADE_START)));

  // One seeded start offset per drum so two plays are not the same picture.
  const startPhase = Array.from({ length: n }, () => rand.range(-0.035, 0.035));
  const glintRot = Array.from({ length: n }, () => rand.range(-0.35, 0.35));

  // A drum snaps one tooth forward when its time comes: fast out, a short hard stop and a small back-settle.
  const spin = (t: number, i: number): number => {
    const p = clamp01((t - turnStart(i)) / ROT_DUR);
    if (calm) return ease.smooth(p);
    const base = 1 - (1 - p) ** 3;
    const tt = t - (turnStart(i) + ROT_DUR);
    const settle = tt > 0 ? -0.09 * Math.exp(-tt / 0.055) * Math.sin(tt / 0.03) : 0;
    return base + settle;
  };
  // The pawl rides up the gentle back of the tooth, snaps off its crest into the next valley and rebounds.
  const pawlTilt = (t: number, i: number): number => {
    const start = turnStart(i);
    const p = clamp01((t - start) / ROT_DUR);
    if (calm) return 0.02 + 0.2 * Math.sin(Math.PI * p);
    let lift = 0;
    if (p > 0.08 && p <= 0.74) lift = ease.smooth((p - 0.08) / 0.66);
    else if (p > 0.74 && p <= 0.86) lift = 1;
    else if (p > 0.86 && p <= 0.92) lift = 1 - ease.outCubic((p - 0.86) / 0.06);
    else if (p > 0.92) {
      const tt = t - (start + ROT_DUR * 0.92);
      lift = tt < 0.12 ? Math.max(0, 0.2 * Math.exp(-tt / 0.045) * Math.sin((Math.PI * tt) / 0.09)) : 0;
    }
    return 0.02 + PAWL_KICK * lift;
  };

  const contactX = (i: number): number => xOf(i) + 0.86 * R * Math.cos(PAWL);
  // Mark coordinates are upright view axes (x right, y up, z toward the viewer); the emission height matches the
  // flat projection of the pawl contact so the burst stays on the pawl in the 2D view.
  const contactY = FLAT_H * (DRUM_CENTRE * R + 0.86 * R * Math.sin(PAWL)) + 0.5 * PAWL_FRONT * R;
  const contactZ = 0.27 * R;
  const glintSize = glint * R;

  // ---- 1. The frame: a solid back plate standing on the floor, notched into an index pointer above each drum.
  fx.mesh({
    name: 'frame', dur: DURATION, geometry: { kind: 'extrude', outline: frameOutline(n), depth: FRAME_DEPTH, bevel: 0.02 },
    pos: [0, FRAME_BACK * R, 0], size: (u) => R * grow(u * DURATION), variation: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.3, emissive: 0.05,
    alpha: (u) => fade(u * DURATION),
    fallback: {
      shape: dialFrame,
      spec: {
        dur: DURATION, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
        pos: [0, FLAT_H * (FRAME_TOP / 2) * R + 0.5 * FRAME_BACK * R],
        size: [u => frameHalf * R * grow(u * DURATION), u => FLAT_H * (FRAME_TOP / 2) * R * grow(u * DURATION)],
        alpha: (u) => fade(u * DURATION),
        p: { count: n },
      },
    },
  });

  // ---- 2. The dial drums: thick toothed solids lined up on the row, each clicking one tooth in its turn.
  const drumSolid = { kind: 'extrude' as const, outline: drumOutline(nTeeth), depth: DRUM_DEPTH };
  for (let i = 0; i < n; i += 1) {
    const x = xOf(i);
    const phase = startPhase[i] ?? 0;
    const turn = (u: number): number => (phase + spin(u * DURATION, i)) * step;
    fx.mesh({
      name: 'drums', dur: DURATION, geometry: drumSolid,
      pos: [x, 0, H], size: (u) => R * grow(u * DURATION), variation: 0,
      tilt: turn,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.3, emissive: 0.08,
      alpha: (u) => fade(u * DURATION),
      fallback: {
        shape: dialDrum,
        spec: {
          dur: DURATION, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
          pos: [x, FLAT_H * H],
          size: [u => (R / 0.98) * grow(u * DURATION), u => (FLAT_H * R / 0.98) * grow(u * DURATION)],
          alpha: (u) => fade(u * DURATION),
          p: { teeth: nTeeth, turn },
        },
      },
    });
  }

  // ---- 3. The pawls: hooked levers pivoting above each drum shoulder, kicked up and snapping down at each click.
  const pawlSolid = { kind: 'extrude' as const, outline: pawlOutline(), depth: PAWL_DEPTH, bevel: 0.018 };
  for (let i = 0; i < n; i += 1) {
    const px = xOf(i) + PAWL_REACH * Math.cos(PAWL) * R;
    const pz = H + PAWL_REACH * Math.sin(PAWL) * R;
    const tilt = (u: number): number => pawlTilt(u * DURATION, i);
    fx.mesh({
      name: 'pawls', dur: DURATION, geometry: pawlSolid,
      pos: [px, PAWL_FRONT * R, pz], size: (u) => R * PAWL_SCALE * grow(u * DURATION), variation: 0,
      tilt,
      color: 'core', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.1,
      alpha: (u) => fade(u * DURATION),
      fallback: {
        shape: dialPawl,
        spec: {
          dur: DURATION, color: 'core', color2: 'secondary', color3: 'accent', glow: 0.12,
          pos: [px, FLAT_H * pz + 0.5 * PAWL_FRONT * R],
          size: [u => R * PAWL_SCALE * grow(u * DURATION), u => FLAT_H * R * PAWL_SCALE * grow(u * DURATION)],
          alpha: (u) => fade(u * DURATION),
          p: { turn: tilt },
        },
      },
    });
  }

  // ---- 4. The click glints: one bright flare in front of each pawl as it drops into the next valley.
  fx.sim({
    name: 'glints', facing: 'upright',
    init: () => 0,
    step: (_s, _dt, _t, _rng, _io) => {},
    draw(_s, pen, t, io) {
      if (io.partOff('glints')) return;
      for (let i = 0; i < n; i += 1) {
        const age = t - clickAt(i);
        if (age >= 0 && age < GLINT_LIFE) {
          const u = age / GLINT_LIFE;
          const pulse = u < 0.3 ? ease.out(u / 0.3) : (1 - (u - 0.3) / 0.7) ** 1.4;
          const s = glintSize * pulse;
          if (s > 0) {
            pen.mark({
              x: contactX(i), y: contactY, z: contactZ, size: s, sprite: 'flare', color: 'core',
              alpha: 1, rot: glintRot[i] ?? 0, glow: 1,
            });
          }
        }
      }
    },
  });

  // ---- 5. Spark bursts: a small three-dimensional spray flung off each pawl contact, falling under the game's gravity.
  const perSpark = Math.max(1, Math.round(sparks * fx.intensity));
  const sparkList: Spark[] = [];
  const sparkRoles: readonly Role[] = ['core', 'accent', 'primary', 'accent', 'core'];
  for (let j = 0; j < perSpark; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const phi = rand.range(0.2, Math.PI - 0.2);
      const speed = burst * rand.range(1.8, 3.8);
      sparkList.push({
        i, delay: rand.range(0, 0.025), life: rand.range(0.22, 0.31),
        ox: contactX(i) + rand.range(-0.06, 0.06) * R, oy: contactY + rand.range(-0.06, 0.06) * R,
        oz: contactZ + rand.range(-0.04, 0.06) * R,
        vx: Math.cos(phi) * speed, vy: Math.sin(phi) * speed, vz: rand.range(-0.9, 0.9) * speed * 0.55,
        size: rand.range(0.24, 0.4) * R, aspect: rand.range(1.8, 3.2),
        role: sparkRoles[(j + i) % sparkRoles.length] ?? 'accent',
      });
    }
  }
  fx.sim({
    name: 'sparks', facing: 'upright',
    init: () => 0,
    step: (_s, _dt, _t, _rng, _io) => {},
    draw(_s, pen, t, io) {
      if (io.partOff('sparks')) return;
      const live = Math.min(sparkList.length, Math.max(1, Math.round(sparkList.length * io.density)));
      const grav = SPARK_GRAVITY * io.gravity;
      const floorY = io.floor ? io.floor.y : null;
      for (let q = 0; q < live; q += 1) {
        const p = sparkList[q]!;
        const age = t - (clickAt(p.i) + p.delay);
        if (age > 0 && age < p.life * 0.94) {
          const u = age / p.life;
          const travel = (1 - Math.exp(-SPARK_DRAG * age)) / SPARK_DRAG;
          const x = p.ox + p.vx * travel + 0.5 * io.wind * age * age;
          let y = p.oy + p.vy * travel - 0.5 * grav * age * age;
          const z = p.oz + p.vz * travel;
          if (floorY !== null && y < floorY) y = floorY;
          const shrink = u < 0.5 ? 1 : Math.max(0, 1 - (u - 0.5) / 0.4) ** 1.1;
          const size = p.size * shrink;
          if (size > 0) {
            const decay = Math.exp(-SPARK_DRAG * age);
            const vxNow = p.vx * decay + io.wind * age;
            const vyNow = p.vy * decay - grav * age;
            pen.mark({
              x, y, z, size, sprite: 'spark', color: p.role, aspect: p.aspect,
              rot: Math.atan2(vyNow, vxNow), alpha: 1, glow: 0.85,
            });
          }
        }
      }
    },
  });

  // ---- 6. Dust puffs: a low ring of dust kicked off the floor around the foot of each clicking drum.
  const perDust = Math.max(1, Math.round(dust * fx.intensity));
  const dustList: Puff[] = [];
  for (let j = 0; j < perDust; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const side = rand.next() < 0.5 ? -1 : 1;
      dustList.push({
        i, delay: rand.range(0, 0.04), life: rand.range(0.22, 0.3),
        ox: xOf(i) + side * rand.range(0.42, 1.0) * R, oy: rand.range(0.03, 0.08) * R, oz: rand.range(0.08, 0.34) * R,
        vx: side * rand.range(0.15, 0.55) * burst + rand.range(-0.08, 0.08),
        vy: rand.range(0.35, 0.8) * burst, vz: rand.range(0, 0.22) * burst,
        size: rand.range(0.2, 0.34) * R, rot: rand.angle(),
        role: (j + i) % 3 === 0 ? 'primary' : 'secondary',
      });
    }
  }
  fx.sim({
    name: 'dust', facing: 'upright',
    init: () => 0,
    step: (_s, _dt, _t, _rng, _io) => {},
    draw(_s, pen, t, io) {
      if (io.partOff('dust')) return;
      const live = Math.min(dustList.length, Math.max(1, Math.round(dustList.length * io.density)));
      const grav = DUST_GRAVITY * io.gravity;
      const floorY = io.floor ? io.floor.y : null;
      for (let q = 0; q < live; q += 1) {
        const p = dustList[q]!;
        const age = t - (clickAt(p.i) + p.delay);
        if (age > 0 && age < p.life * 0.92) {
          const u = age / p.life;
          const travel = (1 - Math.exp(-DUST_DRAG * age)) / DUST_DRAG;
          const x = p.ox + p.vx * travel + 0.5 * io.wind * age * age;
          let y = p.oy + p.vy * travel - 0.5 * grav * age * age;
          const z = p.oz + p.vz * travel;
          if (floorY !== null && y < floorY) y = floorY;
          const fadeOut = 1 - clamp01((u - 0.4) / 0.5);
          const size = p.size * ease.outCubic(clamp01(u / 0.28)) * (fadeOut <= 0 ? 0 : fadeOut ** 1.2);
          if (size > 0) {
            pen.mark({ x, y, z, size, sprite: 'puff', color: p.role, aspect: 1, rot: p.rot, alpha: 1, glow: 0.12 });
          }
        }
      }
    },
  });

  for (let i = 0; i < n; i += 1) {
    fx.sound('click', { at: clickAt(i), pitch: 0.92 + 0.06 * i, volume: 0.52 });
  }
  fx.feel({ at: clickAt(n - 1), shake: 0.06 });
}

export default defineEffect({
  id: 'tech.dial-drum-sequence',
  title: 'Dial drums ratcheting in sequence',
  category: 'tech',
  use: 'Place on a lock, counter or machine panel to show its dial drums clicking forward one tooth at a time from left to right.',
  find: {
    en: ['dial drums ratcheting in sequence', 'combination lock drums clicking', 'ratchet dial wheels turning in order', 'counter drums clicking one after another', 'mechanical dial drum lock'],
    zh: ['拨盘鼓依次棘轮转动', '密码锁转鼓依次咔哒', '机械计数轮逐个跳格', '转鼓棘轮顺次卡位'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 3.6,
  kind: 'orbit',
  objects: ['drums', 'pawls', 'frame'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of dial drums in the row.' },
    size: { default: 0.36, min: 0.27, max: 0.45, about: 'Radius of each dial drum.' },
    teeth: { default: 8, min: 5, max: 12, about: 'Ratchet teeth around each drum; every click advances one tooth.' },
    stagger: { default: 0.22, min: 0.14, max: 0.26, about: 'Seconds between one drum clicking and the next.' },
    sparks: { default: 11, min: 4, max: 18, about: 'Sparks thrown off at each click.' },
    burst: { default: 1, min: 0.6, max: 1.4, about: 'Reach and speed of the spark burst at each click.' },
    glint: { default: 1.6, min: 1, max: 2.2, about: 'Size of the bright click glint, in drum radii.' },
    dust: { default: 5, min: 2, max: 10, about: 'Dust puffs kicked up at each click.' },
  },
  variants: {
    brass: {
      about: 'Warm brass drums with broad slow clicks for a heavy antique lock.',
      colors: ['#e7a24e', '#703444', '#fff2c4'], speed: 0.9,
      params: { teeth: 6, size: 0.4, dust: 7, glint: 1.8 },
    },
    quick: {
      about: 'Five slim drums snap through fast tight clicks like a counter reset.',
      colors: ['#4fd0ff', '#1d3d8f', '#e8fbff'], speed: 1.3,
      params: { count: 5, teeth: 10, stagger: 0.15, sparks: 13, burst: 1.2, size: 0.32 },
    },
    compact: {
      about: 'A small two-drum lock with just a couple of quiet clicks.',
      params: { count: 2, size: 0.29, teeth: 6, dust: 3, sparks: 6, glint: 1.3 },
    },
    storm: {
      about: 'Big drums throwing a wide shower of sparks and dust at every click.',
      colors: ['#ff7a45', '#5c1b33', '#ffe6a8'],
      params: { size: 0.43, burst: 1.35, sparks: 17, dust: 10, glint: 2.1, stagger: 0.24 }, speed: 0.95,
    },
  },
  build,
  reduced: build,
});
