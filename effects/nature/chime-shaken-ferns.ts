import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { chimeTube } from '../../shapes/nature-chime-shaken-ferns.ts';

type Controls = 'fronds' | 'spread' | 'height' | 'shudder' | 'chimes' | 'swing' | 'droplets' | 'dropSize' | 'fling' | 'ringReach';

interface Tube { x: number; away: number; top: number; len: number; ring: number; pitch: number }

interface Frond {
  i: number; dx: number; dz: number; rootX: number; rootZ: number;
  reach: number; tall: number; pairs: number; phase: number; release: number;
}

interface Splash { x: number; away: number; at: number; size: number; odd: boolean }

const DURATION = 2;
const TILT = 0.66;
const GRAV = 8.6;
const DRAG = 0.55;

/** Hanging seats for the chime cluster, in units before intensity scaling: x, away, top, length, strike time. */
const SEATS: readonly (readonly [number, number, number, number, number])[] = [
  [-0.74, 0.16, 2.1, 0.82, 0.08],
  [0.62, -0.22, 2.16, 0.94, 0.34],
  [-0.14, -0.38, 2.06, 0.66, 0.2],
  [1.02, 0.28, 2.04, 0.58, 0.48],
  [-1.06, -0.28, 2.06, 0.72, 0.14],
];

/** Where a droplet launched with these forces lands, so the splash rings sit under real drops. */
function landOf(v: number, r0: number, y0: number): { radius: number; time: number } {
  const vy = v * Math.sin(TILT);
  const vx = v * Math.cos(TILT);
  const t = (vy + Math.sqrt(vy * vy + 2 * GRAV * y0)) / GRAV;
  const travel = vx * (1 - Math.exp(-DRAG * t)) / DRAG;
  return { radius: r0 + travel, time: t };
}

function buildFx(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const dur = DURATION;

  // ---- 1. The chime cluster hanging over the ferns, placed at depth in the scene.
  const nTubes = Math.max(2, Math.min(SEATS.length, Math.round(p.chimes)));
  const widen = 0.78 + 0.22 * p.spread;
  const tubes: Tube[] = SEATS.slice(0, nTubes).map(([x, away, top, len, ring]) => ({
    x: x * widen * k, away: away * k, top: top * k, len: len * k, ring,
    pitch: 0.94 + Math.abs(x) * 0.26 + (away + 0.4) * 0.18,
  }));
  const waves = [tubes[0]!.ring + 0.04, tubes[1]!.ring + 0.04];

  const swingAt = (tube: Tube, t: number): number => {
    const tau = t - tube.ring;
    const amp = p.swing * (calm ? 0.4 : 1);
    const kick = tau > 0 ? Math.exp(-2.4 * tau) * Math.sin(8.6 * tau) * 2 : 0;
    const idle = 0.06 * Math.sin(t * 2.1 + tube.x * 3.1);
    return amp * (kick + idle);
  };

  const shakeAt = (t: number): number => {
    let v = 0;
    for (const tube of tubes) {
      const tau = t - tube.ring;
      if (tau > 0 && tau < 1.7) v += Math.exp(-3.7 * tau) * Math.sin(10.6 * tau);
    }
    return v * (calm ? 0.32 : 1);
  };

  // ---- 2. Fern fronds: arching spines rooted around the origin, fanning across x and into depth.
  const nFronds = Math.max(2, Math.round(p.fronds));
  const fronds: Frond[] = Array.from({ length: nFronds }, (_, i) => {
    const side = nFronds === 1 ? 0 : 2 * i / (nFronds - 1) - 1;
    const a = side + fx.rand.range(-0.1, 0.1);
    const dxr = Math.sin(a * 1.16);
    const dzr = Math.cos(a * 1.24) * 0.82 + 0.14;
    const h = Math.hypot(dxr, dzr) || 1;
    return {
      i, dx: dxr / h, dz: dzr / h,
      rootX: fx.rand.range(-0.13, 0.13) * k,
      rootZ: fx.rand.range(-0.13, 0.13) * k,
      reach: p.spread * fx.rand.range(0.74, 1.04) * k,
      tall: p.height * fx.rand.range(0.78, 1.05) * k,
      pairs: 12 + (i % 2),
      phase: fx.rand.range(0, TAU),
      release: (i % 2 === 0 ? waves[0]! : waves[1]!) + fx.rand.range(0.03, 0.17),
    };
  }).sort((a, b) => b.dz - a.dz);

  const spine = (fr: Frond, s: number, t: number): [number, number, number] => {
    const w = shakeAt(t);
    const sway = Math.sin(t * 1.6 + fr.phase) * (calm ? 0.004 : 0.012);
    const lat = p.shudder * (0.3 * w + sway) * Math.pow(s, 1.45) * k;
    const bob = p.shudder * 0.1 * w * Math.pow(s, 1.7) * k;
    const r = fr.reach * (0.06 + 0.94 * s);
    return [
      fr.rootX + fr.dx * r - fr.dz * lat,
      fr.tall * (1.55 * s - 0.68 * s * s) + bob,
      fr.rootZ + fr.dz * r + fr.dx * lat,
    ];
  };

  const thinFronds = (density: number): Frond[] => density >= 0.999 ? fronds
    : fronds.filter((f) => Math.ceil((f.i + 1) * density) !== Math.ceil(f.i * density));

  const tinted = fx.recoloured('ferns');
  const leafRole: Role = tinted ? 'primary' : 'good';
  const stemRole: Role = tinted ? 'secondary' : 'good';
  const tipRole: Role = tinted ? 'accent' : 'good';

  // ---- 3. Floor marks: flat splash rings where shaken droplets land, one ground layer of marks.
  const splashes: Splash[] = [];
  const perWave = Math.max(2, Math.min(6, Math.round(p.droplets / 10)));
  const splashSize = (0.2 + 0.075 * p.fling) * k;
  for (const w of waves) {
    for (let j = 0; j < perWave; j++) {
      const v = p.fling * fx.rand.range(0.55, 1.1);
      const r0 = fx.rand.range(0.12, 0.85) * p.spread * k;
      const y0 = p.height * fx.rand.range(0.74, 1.02) * k;
      const land = landOf(v, r0, y0);
      const a = fx.rand.angle();
      splashes.push({
        x: Math.cos(a) * land.radius, away: Math.sin(a) * land.radius * 0.55,
        at: w + 0.07 + land.time, size: splashSize, odd: j % 2 === 1,
      });
    }
  }
  fx.sim({
    name: 'splashes', space: 'ground', init: () => null, step() {},
    draw(_, pen, t) {
      for (const sp of splashes) {
        const age = t - sp.at;
        if (age >= 0 && age < 0.46) {
          const pr = age / 0.46;
          const grow = ease.outCubic(clamp01(pr / 0.72));
          const shut = clamp01((pr - 0.78) / 0.22);
          const r = sp.size * (0.2 + 0.76 * grow) * (1 - shut * shut);
          if (r > 0.01) {
            // The ripple is a ring of small beads laid on the floor, so it stays flat in every view.
            const beads = Math.max(6, Math.min(16, Math.round((TAU * sp.size) / (0.075 * k))));
            const half = Math.min(0.052 * k, (TAU * r) / beads * 0.62) * (r / sp.size);
            for (let i = 0; i < beads; i++) {
              const th = (TAU * i) / beads + (sp.odd ? 0.3 : 0);
              pen.mark({
                x: sp.x + r * Math.cos(th), y: sp.away + r * Math.sin(th), z: 0.06 * k,
                size: half, sprite: 'disc', color: sp.odd ? 'accent' : 'primary', glow: 0.6,
              });
            }
          }
        }
      }
    },
  });

  // ---- 4. The ferns themselves: arching spines, paired leaflets and the dew resting on them, all in 3D.
  const fernFade = (t: number): number => 1 - ease.inOut(clamp01((t - 1.56) / 0.3));
  const beadBase = p.dropSize * k;
  fx.sim({
    name: 'ferns', init: () => null, step() {},
    draw(_, pen, t, io) {
      const env = fernFade(t);
      if (env <= 0.002) return;
      const visible = thinFronds(clamp01(io.density));
      for (const fr of visible) {
        const segs = 8;
        for (let j = 0; j < segs; j++) {
          const s0 = 0.05 + (j / segs) * 0.93;
          const s1 = 0.05 + ((j + 1) / segs) * 0.93;
          const a = spine(fr, s0, t);
          const b = spine(fr, s1, t);
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const len = Math.hypot(dx, dy);
          const w = Math.max(0.02 * k, 0.036 * k * (1 - 0.4 * s0)) * env;
          pen.mark({
            x: (a[0] + b[0]) * 0.5, y: (a[1] + b[1]) * 0.5, z: (a[2] + b[2]) * 0.5,
            size: w, aspect: Math.max(1.2, len * 0.5 / w), rot: Math.atan2(dy, dx),
            sprite: 'disc', color: stemRole, glow: 0.12,
          });
        }
        const tipStart = Math.floor(fr.pairs * 0.58);
        for (let j = 0; j < fr.pairs; j++) {
          const s = 0.12 + 0.86 * (j / (fr.pairs - 1));
          const base = spine(fr, s, t);
          const shape = Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + s * 0.9)), 0.72) * (1 - 0.48 * s);
          const len = 0.54 * p.spread * k * shape;
          const leafletRole = j >= tipStart ? tipRole : leafRole;
          for (const sign of [-1, 1]) {
            const hx = -fr.dz * sign * 0.9 + fr.dx * 0.36;
            const hz = fr.dx * sign * 0.9 + fr.dz * 0.36;
            const hlen = Math.hypot(hx, hz) || 1;
            const tipX = base[0] + (hx / hlen) * len;
            const tipY = base[1] + len * 0.18;
            const tipZ = base[2] + (hz / hlen) * len;
            const px = tipX - base[0];
            const py = tipY - base[1];
            const proj = Math.hypot(px, py);
            const w = Math.max(0.026 * k, len * 0.2) * env;
            pen.mark({
              x: (base[0] + tipX) * 0.5, y: (base[1] + tipY) * 0.5, z: (base[2] + tipZ) * 0.5,
              size: w, aspect: Math.max(0.85, proj * 0.5 / w), rot: Math.atan2(py, px + 1e-4),
              sprite: 'disc', color: leafletRole, glow: 0.1,
            });
          }
        }
        // Dew beads rest on the fronds; they swell, then pop away as the chime shake reaches them.
        const rel = fr.release;
        const pop = clamp01((rel - t) / 0.07);
        if (pop > 0) {
          const grow = (0.72 + 0.44 * clamp01((t - (rel - 0.2)) / 0.2)) * ease.outCubic(clamp01(t / 0.14 + 0.35));
          for (const s of [0.36, 0.62, 0.86]) {
            const pt = spine(fr, s, t);
            const side = s < 0.5 ? 1 : -1;
            const bx = pt[0] - fr.dz * side * 0.035 * k;
            const by = pt[1] + 0.04 * k;
            const bz = pt[2] + fr.dx * side * 0.035 * k;
            const r = beadBase * grow * pop * (s < 0.7 ? 1 : 0.82);
            pen.mark({ x: bx, y: by, z: bz, size: r, sprite: 'disc', color: 'accent', glow: 0.45 });
            pen.mark({ x: bx - r * 0.28, y: by + r * 0.3, z: bz, size: r * 0.42, sprite: 'glow', color: 'core', glow: 0.7 });
          }
        }
      }
    },
  });

  // ---- 5. Chime tubes: real hanging cylinders at different depths, each rocking about its top as it rings.
  const chimeOut = keys([0, 1], [0.78, 1], [0.94, 0], [1, 0]);
  tubes.forEach((tube, ti) => {
    const halfW = 0.22 * tube.len;
    const halfH = tube.len * 0.5;
    const body = ti % 2 === 0 ? 'primary' : 'secondary';
    const other = ti % 2 === 0 ? 'secondary' : 'primary';
    fx.mesh({
      name: 'chimes', geometry: 'column', dur, size: tube.len, pos: [tube.x, tube.away, tube.top],
      variation: 0, tilt: (u) => Math.PI + swingAt(tube, u * dur),
      erode: (u) => 1 - chimeOut(u),
      color: body, color2: other, color3: 'accent', rim: 0.75, emissive: 0.26,
      fallback: {
        shape: chimeTube,
        spec: {
          pos: (u) => {
            const d = swingAt(tube, u * dur);
            return [tube.x - halfH * Math.sin(d), tube.top - halfH * Math.cos(d)];
          },
          size: [halfW, halfH],
          rot: (u) => -swingAt(tube, u * dur),
          alpha: chimeOut,
          color: body, color2: 'accent', color3: other, glow: 0.2,
          p: { aspect: halfW / halfH },
        },
      },
    });
  });

  // The rack bar and its strings, hung in space at each tube's depth so the bars hang from something.
  const barY = 2.58 * k;
  fx.sim({
    name: 'chimes', init: () => null, step() {},
    draw(_, pen, t) {
      const vis = chimeOut(t / dur);
      if (vis > 0) {
        pen.mark({
          x: 0, y: barY, z: 0, size: 0.04 * k * vis, aspect: 30, rot: 0,
          sprite: 'disc', color: 'secondary', glow: 0.18,
        });
        for (const end of [-1, 1]) {
          pen.mark({ x: end * 1.2 * k, y: barY, z: 0, size: 0.075 * k * vis, sprite: 'disc', color: 'accent', glow: 0.4 });
        }
        for (const tube of tubes) {
          const len = Math.hypot(barY - tube.top, tube.away);
          pen.mark({
            x: tube.x, y: (barY + tube.top) * 0.5, z: tube.away * 0.5,
            size: 0.022 * k * vis, aspect: len * 0.5 / (0.022 * k * vis), rot: Math.PI / 2 - 0.06,
            sprite: 'disc', color: 'secondary', glow: 0.12,
          });
          pen.mark({ x: tube.x, y: tube.top, z: tube.away * 0.1, size: 0.05 * k * vis, sprite: 'disc', color: 'accent', glow: 0.4 });
        }
      }
    },
  });

  // ---- 6. Droplets and fine mist shaken off the fronds, born through the frond volume in 3D and falling.
  const boxAt: [number, number, number] = [0, 0.88 * p.height * k, 0];
  const boxW = 2 * p.spread * k;
  const boxH = 0.3 * p.height * k;
  const boxD = 1.05 * k;
  for (const w of waves) {
    fx.field({
      name: 'drops', at: w, emit: 0.15, sprite: 'drop',
      count: Math.max(1, Math.round(p.droplets * fx.intensity)), life: [0.6, 0.74],
      from3d: { shape: 'box', at: boxAt, w: boxW, h: boxH, d: boxD },
      speed: [p.fling * 0.55, p.fling * 1.12], tilt: TILT, gravity: GRAV, drag: DRAG,
      size: [p.dropSize * 0.8, p.dropSize * 1.45], aspect: [1.15, 1.55], rot: 'velocity',
      sizeOver: keys([0, 1], [0.12, 1.05], [0.6, 0.96], [0.78, 0.55], [0.9, 0.12], [1, 0]),
      alphaOver: keys([0, 0.82], [0.08, 1], [0.6, 0.92], [0.85, 0.55], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.42,
    });
    fx.field({
      name: 'spray', at: w, emit: 0.15, sprite: 'mote',
      count: Math.max(1, Math.round(p.droplets * 1.8 * fx.intensity)), life: [0.34, 0.68],
      from3d: { shape: 'box', at: boxAt, w: boxW, h: boxH, d: boxD },
      speed: [p.fling * 0.8, p.fling * 1.85], tilt: 0.74, gravity: GRAV * 0.92, drag: 1.1,
      size: [p.dropSize * 0.3, p.dropSize * 0.6],
      sizeOver: keys([0, 1], [0.14, 1.08], [0.62, 0.72], [1, 0]),
      alphaOver: keys([0, 0.8], [0.1, 1], [0.58, 0.8], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.66,
    });
  }

  // ---- 7. The ringing itself: sound rings and a bright ping glint at each tube's foot, in place in 3D.
  const ringLife = 0.54;
  fx.sim({
    name: 'echoes', init: () => null, step() {},
    draw(_, pen, t) {
      for (const tube of tubes) {
        const tau = t - tube.ring;
        if (tau >= 0 && tau <= ringLife + 0.1) {
          const d0 = swingAt(tube, tube.ring);
          const bx = tube.x - tube.len * Math.sin(d0);
          const by = tube.top - tube.len * Math.cos(d0);
          for (let m = 0; m < 2; m++) {
            const pr = (tau - m * 0.08) / ringLife;
            if (pr > 0 && pr < 1) {
              const grow = ease.outCubic(clamp01(pr / 0.72));
              const shut = clamp01((pr - 0.76) / 0.24);
              const r = p.ringReach * k * (0.24 + 0.76 * grow) * (1 - shut * shut) * (m === 0 ? 1 : 0.72);
              if (r > 0.01) {
                pen.mark({
                  x: bx, y: by, z: tube.away, size: r, sprite: 'ring',
                  color: m === 0 ? 'accent' : 'primary', glow: 0.45,
                });
              }
            }
          }
          const g = tau / 0.26;
          if (g < 1) {
            const dNow = swingAt(tube, t);
            pen.mark({
              x: tube.x - tube.len * Math.sin(dNow), y: tube.top - tube.len * Math.cos(dNow), z: tube.away,
              size: 0.2 * k * (1 - g * g), sprite: 'flare', color: 'core', glow: 0.9,
            });
          }
        }
      }
    },
  });

  // ---- 8. Sound and a small chime kick for the camera.
  tubes.forEach((tube) => fx.sound('chime', { at: tube.ring, pitch: tube.pitch, volume: 0.42 }));
  fx.sound('drip', { at: waves[0]! + 0.55, pitch: 1.25, volume: 0.14 });
  fx.sound('drip', { at: waves[1]! + 0.55, pitch: 1.05, volume: 0.12 });
  fx.feel({ at: tubes[0]!.ring, shake: 0.06 });
}

export default defineEffect({
  id: 'nature.chime-shaken-ferns',
  title: 'Ringing chimes shaking dew off ferns',
  category: 'nature',
  use: 'Place at a wet fern clump beneath a hanging chime cluster to show ringing chimes shaking droplets off the fronds.',
  find: {
    en: ['chimes shaking droplets off ferns', 'ringing chimes shake dew from fern fronds', 'wind chimes and wet ferns', 'chime cluster drops on ferns', 'wet fern beads knocked loose by chimes'],
    zh: ['风铃震落蕨叶上的水珠', '响铃摇落蕨类露珠', '风铃摇落蕨叶水滴', '蕨叶上的露珠被风铃震落'],
  },
  events: ['footstep', 'water.splash'],
  timing: 'once', duration: DURATION,
  extent: 2.25, extentMax: 2.9, center: [0, 0.9],
  kind: 'drops', objects: [],
  params: {
    fronds: { default: 6, min: 4, max: 9, about: 'Number of fern fronds in the clump.' },
    spread: { default: 1.08, min: 0.72, max: 1.4, about: 'How far the fronds arch out from the root.' },
    height: { default: 1.32, min: 0.95, max: 1.6, about: 'Height of the tallest frond arch.' },
    shudder: { default: 1.1, min: 0.25, max: 1.7, about: 'How hard the fronds shake when a chime rings.' },
    chimes: { default: 4, min: 2, max: 5, about: 'Number of hanging chime tubes in the cluster.' },
    swing: { default: 0.34, min: 0.1, max: 0.52, about: 'How wide each chime tube swings when it rings.' },
    droplets: { default: 46, min: 16, max: 92, about: 'Droplets shaken loose by each chime wave.' },
    dropSize: { default: 0.075, min: 0.05, max: 0.1, about: 'Radius of a shaken droplet.' },
    fling: { default: 1.55, min: 0.95, max: 2.4, about: 'How fast droplets leave the fronds, in units per second.' },
    ringReach: { default: 0.78, min: 0.45, max: 1.15, about: 'How far the ringing sound rings spread.' },
  },
  variants: {
    dewfall: {
      about: 'A gentle morning shake: a few heavy beads drop off tall, slow fronds while the chimes barely swing.',
      colors: ['#33b8d6', '#2a6fd0', '#ffd166'],
      speed: 0.85,
      params: { fronds: 4, spread: 0.95, height: 1.42, shudder: 0.6, chimes: 3, swing: 0.16, droplets: 24, dropSize: 0.1, fling: 1.15, ringReach: 0.62 },
      parts: { ferns: { colors: ['#4fbf63', '#1e6b45', '#c8f48a'] }, chimes: { colors: ['#bfe3ff', '#4f7fbf', '#ffffff'] } },
    },
    downpour: {
      about: 'A gust slams the chimes into wet ferns, tearing a dense curtain of droplets loose.',
      colors: ['#66d9ff', '#2b6cf0', '#ffffff'],
      params: { fronds: 8, spread: 1.22, height: 1.3, shudder: 1.65, chimes: 5, swing: 0.5, droplets: 86, dropSize: 0.082, fling: 2.25, ringReach: 1.08 },
      parts: { ferns: { colors: ['#2c9c6e', '#0f5248', '#9ff58f'] }, chimes: { colors: ['#9fb6d6', '#4a5d7a', '#ffffff'] } },
    },
    brassBell: {
      about: 'Tall brass chimes ring out with wide sound rings over a broad fern bed.',
      colors: ['#ffc95c', '#b06a1e', '#fff2c4'],
      params: { fronds: 8, spread: 1.26, height: 1.22, shudder: 0.9, chimes: 5, swing: 0.42, droplets: 38, dropSize: 0.076, fling: 1.5, ringReach: 1.15 },
      parts: { ferns: { colors: ['#5bc06a', '#1e6d47', '#d7ff9f'] }, chimes: { colors: ['#ffb23e', '#8a4a12', '#fff6d8'] } },
    },
    quietDusk: {
      about: 'At dusk the chimes barely stir and only a few silver beads drop from a small fern.',
      colors: ['#9f8cff', '#4a3bb0', '#ffe6ff'],
      speed: 0.82,
      params: { fronds: 5, spread: 0.85, height: 1.08, shudder: 0.55, chimes: 3, swing: 0.14, droplets: 22, dropSize: 0.062, fling: 1.15, ringReach: 0.55 },
    },
    songRipple: {
      about: 'A bright songbird call: two small high chimes ring wide, rippling out over a broad shivering fern bed.',
      colors: ['#6fe8ff', '#2f9bff', '#ffe27a'],
      speed: 1.0,
      params: { fronds: 9, spread: 1.4, height: 1.24, shudder: 0.82, chimes: 2, swing: 0.44, droplets: 22, dropSize: 0.052, fling: 1.1, ringReach: 1.15 },
      parts: { ferns: { colors: ['#7cf07a', '#1f8a4c', '#e8ffb0'] }, chimes: { colors: ['#9fe6ff', '#3b7fc4', '#fff6c9'] }, splashes: { off: true } },
    },
  },
  build(fx) { buildFx(fx, false); },
  reduced(fx) { buildFx(fx, true); },
});
