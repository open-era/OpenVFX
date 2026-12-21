import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { fractureSeam, pulpCore, tamarindHalf } from '../../shapes/destruction-tamarind-pod-crack.ts';

type Params =
  | 'crackForce'
  | 'shardCount'
  | 'podSize'
  | 'podCurl'
  | 'splitDelay'
  | 'pulpThreads'
  | 'shockReach'
  | 'dustCount';

// 1.25 s total: 15 frames at 12 fps (pixel), ~18.75 at 15 fps (toon) — tension hairline, crisp snap split, shard scatter.
const DURATION = 1.25;
const RING_ROOM = 1.16;

/** Shared builder for standard and reduced-motion (`calm`) modes so both stay visually aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const force = fx.p.crackForce;
  const podS = fx.p.podSize * (0.86 + 0.14 * k);
  const curl = fx.p.podCurl;
  const snapAt = fx.p.splitDelay;
  const threads = Math.max(2, Math.min(7, Math.round(fx.p.pulpThreads)));
  const shockR = fx.p.shockReach * k;
  const shardCount = fx.p.shardCount;
  const dustCount = fx.p.dustCount;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Pod halves sit pressed together from 0..snapAt, then snap apart vertically and curl outward cleanly.
  const podDur = flat ? 0.96 : 1.08;
  const snapU = Math.min(0.45, snapAt / podDur);
  const splitDist = (calm ? 0.24 : 0.44) * force * (0.75 + 0.25 * podS);
  const splitTilt = (calm ? 0.16 : 0.38) * (0.65 + 0.55 * curl) * Math.min(1.4, force);

  const openCurve = (u: number): number => {
    if (u < 0.08) return 0.75 + 0.25 * ease.out(u / 0.08);
    if (u < 0.82) return 1;
    const t = (u - 0.82) / 0.18;
    const v = 1 - ease.in(t);
    return flat && v < 0.36 ? 0 : v;
  };
  const sepCurve = (u: number): number => {
    if (u <= snapU) return 0;
    const t = Math.min(1, (u - snapU) / Math.max(0.2, 0.54 - snapU));
    return ease.outCubic(t);
  };
  const podAlpha = flat ? 1 : keys([0, 0.8], [0.06, 1], [0.76, 0.92], [1, 0]);

  // ---- 1. Inner tamarind pulp & delicate snapping strands (`pulp`): revealed cleanly between the parting shell halves.
  const pulpStart = Math.max(0.02, snapAt * 0.85);
  const pulpDur = Math.max(0.48, (flat ? 0.92 : 1.04) - pulpStart);
  fx.shape(pulpCore, {
    name: 'pulp',
    at: pulpStart,
    dur: pulpDur,
    pos: [0, 0],
    size: [podS * 0.96, podS * 0.88],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.2], [0.14, 0.98], [0.74, 0.9], [1, 0]),
    glow: 0.48,
    p: {
      // Sticky strands stretch taut right after the split, then snap back cleanly into the plump pulp by mid-life.
      stretch: (u) => {
        if (u > 0.55) return 0;
        const env = u < 0.24 ? ease.outCubic(u / 0.24) : 1 - ease.in((u - 0.24) / 0.31);
        return Math.min(0.95, env * (0.45 + 0.5 * force));
      },
      threads,
      curl,
      open: (u) => {
        const s = u < 0.1 ? 0.55 + 0.45 * ease.out(u / 0.1) : u > 0.8 ? 1 - ease.in((u - 0.8) / 0.2) : 1;
        return flat && s < 0.38 ? 0 : s;
      },
      bloom: 0.75,
    },
  });

  // ---- 2. Upper and lower curved brittle tamarind pod shell halves (`pod`): press, tremble, then snap cleanly apart.
  for (const side of [1, -1] as const) {
    fx.shape(tamarindHalf, {
      name: 'pod',
      dur: podDur,
      pos: (u) => {
        const jitter = !calm && u < snapU ? Math.sin(u * 95) * 0.025 * side : 0;
        const sep = sepCurve(u) * splitDist;
        return [-side * 0.16 * sep, side * sep + jitter];
      },
      size: [podS * 1.08, podS * 0.96],
      rot: (u) => side * splitTilt * sepCurve(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: podAlpha,
      glow: 0.35,
      p: {
        side,
        curl,
        open: openCurve,
        bloom: 0.65,
      },
    });
  }

  // ---- 3. Hairline ridge fracture seam and crisp snap shock burst (`crack`): zips across shell then pops on split.
  const seamDur = Math.min(0.45, snapAt + 0.18);
  fx.shape(fractureSeam, {
    name: 'crack',
    dur: seamDur,
    pos: [0, 0],
    size: [podS * 1.04, podS * 0.9],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: flat ? 1 : keys([0, 0.3], [0.55, 1], [1, 0]),
    glow: 0.95,
    p: {
      progress: keys([0, 0.12], [0.58, 1], [1, 1]),
      width: flat
        ? keys([0, 0.045 * Math.sqrt(chunk)], [0.58, 0.11 * Math.sqrt(chunk)], [0.85, 0.07 * Math.sqrt(chunk)], [1, 0])
        : keys([0, 0.045], [0.58, 0.11], [1, 0.02]),
      curl,
      bloom: 1,
    },
  });

  // Quick comic/spark snap burst right at the split instant (`at: snapAt`).
  fx.shape(burst, {
    name: 'crack',
    at: snapAt,
    dur: 0.18,
    pos: [0, curl * 0.18],
    size: ramp(shockR * 0.25, shockR * (calm ? 0.55 : 0.78), ease.outExpo),
    rot: fx.rand.angle(),
    color: 'accent',
    color2: 'core',
    alpha: flat ? 1 : fall(0.35),
    glow: 0.92,
    p: { spikes: 6, sharp: 2.4, inner: ramp(0.28, 0.08), jitter: 0.45 },
  });

  // Crisp shock ring expanding outward from the snapping pod ridge.
  const ringDur = calm ? 0.28 : 0.32;
  if (flat) {
    fx.shape(solidRing, {
      name: 'crack',
      at: snapAt,
      dur: ringDur,
      pos: [0, curl * 0.18],
      size: shockR,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: calm ? ramp(0.42, 0.72, ease.out) : ramp(0.2, 0.92, ease.outCubic),
        width: ramp(0.13 * Math.sqrt(chunk), 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'crack',
      at: snapAt,
      dur: ringDur,
      pos: [0, curl * 0.18],
      size: shockR * RING_ROOM,
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0.55], [0.18, 0.92], [1, 0]),
      glow: 0.88,
      p: {
        radius: (u) => (calm ? 0.42 + 0.3 * ease.out(u) : 0.2 + 0.72 * ease.outCubic(u)) / RING_ROOM,
        width: ramp(0.13 / RING_ROOM, 0.025 / RING_ROOM, ease.out),
        bloom: soft ? 0.9 : 0,
      },
    });
  }

  fx.light({
    name: 'crack',
    at: snapAt,
    dur: 0.26,
    pos: [0, curl * 0.18],
    color: 'accent',
    intensity: fall(0, ease.out),
    radius: shockR * 2.8,
  });

  // ---- 4. Brittle husk shards (`shards`): flung outward from the split seam and scattering down under real gravity.
  if (shardCount >= 1) {
    const count = Math.max(2, Math.round(shardCount * fx.intensity));
    const speedTop = (calm ? 1.8 : 4.4) * force;
    const pixSize = keys([0, 0.65], [0.12, 1], [0.76, 0.88], [1, 0]);
    fx.sprites({
      name: 'shards',
      at: snapAt,
      sprite: 'shard',
      count,
      emit: 0.04,
      life: [0.36, 0.68],
      from: { shape: 'line', from: [-podS * 0.62, 0], to: [podS * 0.62, 0] },
      speed: [speedTop * 0.42, speedTop],
      gravity: 6.5,
      drag: 3.4,
      size: [0.065, 0.125],
      aspect: [1.2, 2.2],
      rot: [0, 6.28],
      spin: calm ? [-2, 2] : [-9, 9],
      sizeOver: pix ? pixSize : keys([0, 0.8], [0.1, 1], [0.78, 0.9], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.04, 0.32),
      color: ['primary', 'secondary', 'accent'],
      glow: 0.35,
    });
  }

  // ---- 5. Dry brittle husk dust flakes (`dust`): puffed from the crack ridge and settling downward under real gravity.
  if (dustCount >= 1) {
    const puffN = Math.max(2, Math.round(dustCount * 0.45 * fx.intensity));
    const moteN = Math.max(2, Math.round(dustCount * 0.55 * fx.intensity));
    const dustSpeed = (calm ? 0.7 : 1.9) * (0.65 + 0.35 * force);
    const pixSize = keys([0, 0.55], [0.15, 1], [0.74, 0.82], [1, 0]);

    fx.sprites({
      name: 'dust',
      at: snapAt,
      sprite: 'puff',
      count: puffN,
      emit: 0.06,
      life: [0.34, 0.62],
      from: { shape: 'line', from: [-podS * 0.55, 0.04], to: [podS * 0.55, 0.04] },
      speed: [dustSpeed * 0.4, dustSpeed],
      gravity: 1.6,
      drag: 3.6,
      size: [0.09, 0.16],
      sizeOver: pix ? pixSize : keys([0, 0.45], [0.22, 1], [0.75, 0.9], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.06, 0.45),
      color: ['accent', 'secondary'],
      glow: 0.3,
    });
    fx.sprites({
      name: 'dust',
      at: snapAt + 0.02,
      sprite: 'mote',
      count: moteN,
      emit: 0.14,
      life: [0.38, 0.72],
      from: { shape: 'line', from: [-podS * 0.6, 0.05], to: [podS * 0.6, 0.05] },
      speed: [dustSpeed * 0.5, dustSpeed * 1.35],
      gravity: 3.2,
      drag: 2.2,
      size: [0.055, 0.09],
      sizeOver: pix ? pixSize : keys([0, 0.5], [0.16, 1], [0.76, 0.85], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.06, 0.38),
      color: ['core', 'accent', 'secondary'],
      glow: 0.65,
    });
  }

  // ---- 6. Crisp tactile snap feel and dry crack sounds.
  fx.feel({ at: snapAt, shake: 0.16, hitstop: 35, zoom: 0.025 });
  fx.sound('pop', { at: 0.03, pitch: 1.55, volume: 0.28 });
  fx.sound('hit', { at: snapAt, pitch: 1.38, volume: 0.78 });
  fx.sound('pop', { at: snapAt + 0.04, pitch: 0.88, volume: 0.5 });
}

export default defineEffect({
  id: 'destruction.tamarind-pod-crack',
  title: 'Tamarind Pod Crack',
  category: 'destruction',
  kind: 'branch',
  objects: ['pod', 'pulp'],
  use: 'A brittle tamarind pod or dry organic shell splits cleanly open: a hairline fracture runs along its arched ridge before it snaps apart, revealing glossy pulp strands and scattering husk shards.',
  source: 'tamarind-pod-crack/tamarind-pod-first-snap',
  find: {
    en: ['tamarind pod', 'pod crack', 'shell snap', 'husk shards', 'brittle crack', 'split pod', 'seed pod', 'nut crack', 'organic break'],
    zh: ['罗望子裂壳', '豆荚裂开', '脆壳碎裂', '果壳崩裂', '果皮碎屑'],
  },
  events: ['break.wood', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  // At max podSize=1.65, crackForce=1.75, shockReach=1.75, shards fly to ~2.9 units horizontally and ~2.4 vertically.
  extentMax: 3.35,
  elemental: true,
  params: {
    crackForce: { default: 1.0, min: 0.45, max: 1.75, about: 'Force of the snap: controls how wide the shell halves part and how far husk shards scatter.' },
    shardCount: { default: 18, min: 0, max: 42, about: 'Number of brittle husk shards flung outward from the fracture seam; 0 for none.' },
    podSize: { default: 1.15, min: 0.65, max: 1.65, about: 'Length and overall scale of the curved 3-lobed tamarind pod, in units.' },
    podCurl: { default: 0.35, min: 0.1, max: 0.75, about: 'How strongly the tamarind pod arches and how far its broken halves tilt outward.' },
    splitDelay: { default: 0.22, min: 0.08, max: 0.36, about: 'Seconds the hairline tension crack runs along the ridge before the shell snaps open.' },
    pulpThreads: { default: 4, min: 2, max: 7, about: 'Number of sticky pulp strands stretching across the split gap; rounded to a whole number.' },
    shockReach: { default: 1.15, min: 0.6, max: 1.75, about: 'Outer reach of the snap shock ring bursting from the crack seam, in units.' },
    dustCount: { default: 14, min: 0, max: 32, about: 'Dry husk flakes and powder puffed out of the shell on impact; 0 for none.' },
  },
  variants: {
    roastedDry: {
      about: 'A parched market-table pod: warm cinnamon-brown shell snapping violently with dense shards and dry golden husk dust.',
      colors: ['#b45309', '#451a03', '#fbbf24'],
      params: { crackForce: 1.55, shardCount: 36, dustCount: 28, shockReach: 1.5, splitDelay: 0.14 },
    },
    greenPod: {
      about: 'A fresh young tamarind pod: vibrant lime-olive shell splitting slowly with thick sticky pulp threads and few shards.',
      colors: ['#65a30d', '#1a2e05', '#bef264'],
      speed: 0.8,
      params: { crackForce: 0.65, shardCount: 8, pulpThreads: 7, splitDelay: 0.34, dustCount: 6 },
    },
    crystalShell: {
      about: 'A brittle crystalline pod: icy cyan-violet shell fracturing with a wide crisp shock ring and clean glass-like shards.',
      colors: ['#38bdf8', '#312e81', '#f0abfc'],
      params: { shockReach: 1.65, shardCount: 30, crackForce: 1.35, dustCount: 0 },
    },
    cleanSplit: {
      about: 'A neat two-half shell opening with no fracture flash, flying shards or dust, showing only the curved husk halves and inner pulp.',
      params: { shardCount: 0, dustCount: 0, crackForce: 0.85, pulpThreads: 5 },
      parts: { crack: { off: true } },
    },
    spicedEmber: {
      about: 'A charred spiced pod: glowing crimson-ember fracture seam, wide curl and heavy shower of dark-amber flakes.',
      colors: ['#ea580c', '#7f1d1d', '#fde047'],
      params: { podSize: 1.45, podCurl: 0.68, crackForce: 1.45, shardCount: 34, dustCount: 24 },
    },
    goldNutCrack: {
      about: 'A brown nut shell snaps in two and scatters bright gold flakes in a sudden flash.',
      colors: ['#ba6c27', '#613012', '#ffcf29'],
      params: { podCurl: 0.1, podSize: 0.95, splitDelay: 0.18, crackForce: 1.35, shockReach: 1.4, shardCount: 25, dustCount: 16 },
      parts: {
        pulp: { off: true },
        shards: { colors: ['#ed9204', '#ffcc23', '#fff097'], size: 1.45 },
        dust: { colors: ['#f6ae06', '#d88605', '#ffcf21'] },
      },
    },
    seedSpill: {
      about: 'A green pod cracks open and spills golden seeds between its curling halves.',
      colors: ['#529734', '#22532b', '#b2df57'],
      speed: 0.78,
      glow: 0,
      params: { podSize: 1.2, podCurl: 0.2, splitDelay: 0.24, crackForce: 0.9, shardCount: 0, dustCount: 8 },
      parts: {
        pulp: { off: true },
        crack: { off: true },
        dust: { colors: ['#ab5816', '#cd741e', '#f7b534', '#f7c456'], size: 1.75 },
      },
    },
    silkPod: {
      about: 'A luminous ivory silk pod splitting open slowly, stretching delicate pearlescent threads between its parting halves with soft floating floss.',
      colors: ['#ede8e1', '#9c94a6', '#ffffff'],
      speed: 0.52,
      glow: 0.85,
      params: { crackForce: 0.62, shardCount: 0, podSize: 1.2, podCurl: 0.24, splitDelay: 0.36, pulpThreads: 7, dustCount: 14 },
      parts: { crack: { off: true } },
    },
    stickyStrands: {
      about: 'A ripe amber-brown pod pulled wide apart: thick glossy pulp strands stretch taut and stay glued between the two parting halves before they snap.',
      colors: ['#9a5216', '#48210a', '#ffd166'],
      speed: 0.68,
      glow: 0.65,
      params: { crackForce: 1.6, podSize: 1.25, podCurl: 0.28, splitDelay: 0.2, pulpThreads: 7, shockReach: 0.95, shardCount: 6, dustCount: 4 },
      parts: {
        shards: { colors: ['#7a3d10', '#5c2a0b', '#e39a3b'] },
        dust: { colors: ['#e39a3b', '#c97a22'], size: 0.85 },
      },
    },
    chocolateSnap: {
      about: 'A dark chocolate bar snapping cleanly in two: flat cocoa-brown shell halves part with a crisp crack and fling a shower of solid chocolate chips.',
      colors: ['#4a2412', '#1f0d06', '#b9793f'],
      glow: 0.2,
      params: { podCurl: 0.1, podSize: 1.5, splitDelay: 0.12, crackForce: 1.55, shardCount: 42, shockReach: 1.05, dustCount: 4 },
      parts: {
        pulp: { off: true },
        shards: { colors: ['#8a4b22', '#5b2c12', '#f0c58f'], size: 2.55 },
        dust: { colors: ['#a86b3c', '#8a4b22', '#5b2c12'], size: 0.75 },
        crack: { colors: ['#e0b07a', '#fff4e2', '#b9793f'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
