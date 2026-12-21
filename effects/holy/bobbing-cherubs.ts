import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { cherubVisage, rippleArc } from '../../shapes/cherub-visage.ts';

type Params = 'count' | 'spread' | 'size' | 'bob' | 'lag' | 'bobs' | 'arch' | 'halo' | 'depth' | 'motes';

const TAU = Math.PI * 2;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const n = Math.min(7, Math.max(3, Math.round(p.count)));
  const k = Math.sqrt(fx.intensity);
  const beats = Math.max(1, Math.round(p.bobs));
  const lag = p.lag;
  const amp = p.bob * k * (calm ? 0.38 : 1);
  const halfX = p.spread * k * (n - 1) / 2;
  const baseSize = p.size * k;
  const haloSize = p.halo * k;
  const arc = p.arch * k;
  const depth = p.depth * k;
  const baseY = baseSize * 0.58 + 0.72 * k;
  const seedPhase = fx.rand.range(0, TAU);
  const salt = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const close = { size: keys([0, 1], [0.16, 0.85], [0.38, 0], [1, 0]) };
  const glowClose = { size: keys([0, 1], [0.14, 0.8], [0.34, 0], [1, 0]) };
  const dustClose = { size: keys([0, 1], [0.2, 0], [1, 0]) };
  const litAt = (phase: number, u: number) => 0.5 + 0.5 * Math.sin(TAU * (beats * u - phase));
  const waveAt = (u: number) => litAt(lag * (n - 1) / 2, u);

  const members: { i: number; x: number; away: number; yBase: number; near: number; phase: number; tilt: number; wobble: number }[] = [];
  for (let i = 0; i < n; i++) {
    const xn = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    members.push({
      i,
      x: xn * halfX + fx.rand.range(-0.03, 0.03) * k,
      away: depth * xn * xn,
      yBase: baseY + arc * (1 - xn * xn),
      near: 1 + 0.18 * p.depth * (1 - xn * xn),
      phase: lag * i + fx.rand.range(0, 0.05),
      tilt: fx.rand.range(-0.06, 0.06),
      wobble: fx.rand.range(0, TAU),
    });
  }
  // Back faces are drawn first, so nearer ones overlap them.
  members.sort((a, b) => b.away - a.away);

  // ---- Floor: a pool of golden light on the ground beneath the formation.
  const poolW = halfX * 0.72 + baseSize * 0.38;
  const poolD = depth * 0.5 + baseSize * 0.38;
  const poolPulse = (u: number) => 0.95 + 0.05 * waveAt(u);
  if (soft) {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, depth * 0.5],
      size: [(u: number) => poolW * poolPulse(u), (u: number) => poolD * poolPulse(u)],
      color: 'gold', color2: 'accent', alpha: 0.42, glow: 0.5,
      p: { radius: 1, power: 2.4 }, close: glowClose,
    });
  } else {
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, depth * 0.5],
      size: [(u: number) => (poolW / 0.7) * poolPulse(u), (u: number) => (poolD / 0.7) * poolPulse(u)],
      color: 'gold', color2: 'core', alpha: 1, glow: 0.25,
      p: { radius: 0.7, hole: -0.1, bloom: 0.4 }, close: glowClose,
    });
  }

  // ---- Ground ripples: one curved row of rings swelling in sequence under the faces.
  const rippleR = baseSize * 0.95;
  const contentX = halfX + rippleR * 0.88 + 0.1 * k;
  const contentY = depth * 0.5 + rippleR * 0.88 + 0.1 * k;
  const quadR = Math.max(contentX, contentY) / 0.86;
  fx.shape(rippleArc, {
    name: 'ripples', space: 'ground', pos: [0, depth * 0.5], size: quadR,
    color: 'accent', color2: 'gold', color3: 'secondary', glow: 0.5, alpha: 1,
    p: {
      halfX: halfX / quadR, depth: depth / quadR, ring: rippleR / quadR,
      width: 0.1 * k / quadR, count: n, beats, lag, salt,
    }, close,
  });

  // ---- The 3D golden ring lying around the formation, turning and pulsing with the wave.
  const ringR = Math.max(0.85 * k, halfX * 0.62);
  fx.mesh({
    name: 'aureole', geometry: 'ring3', size: (u: number) => ringR * (1 + 0.04 * waveAt(u)),
    pos: [0, depth * 0.5, 0.03 * k], variation: 0,
    rot: (u: number) => TAU * (calm ? 0.2 : 1) * u, tilt: (u: number) => 0.03 * Math.sin(TAU * beats * u + seedPhase),
    emissive: 0.08, rim: 0.9,
    color: 'gold', color2: 'accent', color3: 'core',
    close,
    fallback: {
      shape: ring,
      spec: {
        name: 'aureole', space: 'ground', pos: [0, depth * 0.5],
        size: (u: number) => (ringR * (1 + 0.04 * waveAt(u))) / 0.78,
        color: 'gold', color2: 'accent', glow: 0.5, alpha: 1,
        p: { radius: 0.78, width: 0.06, bloom: 0.8 }, close,
      },
    },
  });

  // ---- Faces with their halos, back to front, bobbing and lighting in turn.
  for (const m of members) {
    const fs = baseSize * m.near;
    const swing = (u: number) => (calm ? 0.3 : 1) * 0.035 * k * Math.sin(TAU * u + m.wobble);
    const rise = (u: number) => amp * Math.sin(TAU * (beats * u - m.phase));
    const lit = (u: number) => Math.min(1, Math.max(0, litAt(m.phase, u)));
    fx.shape(cherubVisage, {
      name: 'faces',
      pos: u => [m.x + swing(u), m.yBase + rise(u)],
      size: u => fs * (1 + 0.07 * lit(u)),
      rot: u => m.tilt + (calm ? 0.3 : 1) * 0.05 * Math.sin(TAU * beats * u + m.wobble + seedPhase),
      color: 'gold', color2: 'secondary', color3: 'accent',
      glow: 0.08,
      p: { lit, halo: haloSize * 0.72 / fs }, close,
    });
  }

  // ---- Golden motes drifting up through the formation in three dimensions.
  fx.field({
    name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity,
    life: [0.75, 1.5],
    from3d: {
      shape: 'box', at: [0, baseY + arc * 0.5, depth * 0.35],
      w: (halfX + baseSize * 0.7) * 1.7, h: arc + baseSize * 1.6, d: depth * 0.7 + baseSize * 0.9,
    },
    speed: [0.04, 0.22], gravity: -0.3, drag: 0.7,
    flow: { strength: 0.12, z: 0.2, scale: 0.8, scroll: 0.6 },
    size: [0.045 * k, 0.105 * k],
    sizeOver: keys([0, 0], [0.2, 1], [0.74, 0.86], [1, 0]),
    color: ['core', 'gold', 'accent'],
    alphaOver: keys([0, 0], [0.16, 1], [0.8, 0.9], [1, 0]), glow: 0.85,
    close: dustClose,
  });

  fx.sound('hum', { loop: true, volume: calm ? 0.22 : 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'holy.bobbing-cherubs',
  title: 'Golden cherub faces bobbing in sequence',
  category: 'holy',
  use: 'Play over an altar or shrine while a blessing is active, sending golden cherub faces bobbing and lighting up one after another.',
  find: {
    en: ['golden angel faces bobbing sequentially', 'bobbing cherub faces', 'golden angel choir', 'sequential cherub halo blessing', 'golden cherub heads'],
    zh: ['金色天使面孔依次起伏', '小天使头像依次闪烁', '金色天使合唱团光环', '天使面容上下浮动'],
  },
  events: ['buff.regen'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 3.15, extentMax: 5.8, center: [0, 0.95],
  kind: 'wave', objects: ['faces'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of cherub faces in the arc.' },
    spread: { default: 1.02, min: 0.78, max: 1.2, about: 'Horizontal spacing between neighbouring faces.' },
    size: { default: 0.85, min: 0.58, max: 0.98, about: 'Half-height of one cherub face and its halo.' },
    bob: { default: 0.28, min: 0.1, max: 0.48, about: 'Vertical travel of each bob.' },
    lag: { default: 0.2, min: 0.05, max: 0.36, about: 'How far each face trails its neighbour in the sequence, as a share of one bob.' },
    bobs: { default: 3, min: 1, max: 5, about: 'Bobs each face makes in one loop.' },
    arch: { default: 0.5, min: 0.15, max: 0.85, about: 'How much higher the middle face sits than the outer faces.' },
    halo: { default: 0.25, min: 0.17, max: 0.31, about: 'Radius of the golden halo ring above each face.' },
    depth: { default: 0.5, min: 0.15, max: 0.9, about: 'How far the arc curves back into the scene.' },
    motes: { default: 24, min: 8, max: 48, about: 'Golden motes drifting up through the formation each second.' },
  },
  variants: {
    seraphChoir: {
      about: 'Seven broad bright faces ripple across a tall golden fan with many drifting motes.',
      colors: ['#ffe08a', '#c87a1e', '#fff7d0'], speed: 1.15,
      params: { count: 7, spread: 1.02, arch: 0.72, bobs: 4, lag: 0.16, motes: 36, halo: 0.28 },
    },
    quietTrio: {
      about: 'Three large pale faces bob slowly and softly in a small silver-blue blessing.',
      colors: ['#cfe6ff', '#5f78b8', '#ffffff'], speed: 0.75,
      params: { count: 3, spread: 0.9, size: 0.86, bob: 0.16, bobs: 2, lag: 0.28, arch: 0.3, motes: 12, halo: 0.24 },
    },
    emberRow: {
      about: 'Five ember-warm faces bob quickly in a low shallow arc with a deep floor ripple.',
      colors: ['#ffb347', '#7a2d1a', '#ffe9a8'],
      params: { count: 5, spread: 1.12, bobs: 5, lag: 0.34, bob: 0.36, arch: 0.2, depth: 0.78, motes: 30 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
