import { clamp01, defineEffect, ease, fade, fall, keys, type Fx } from '../../core/index.ts';
import { mudSlab } from '../../shapes/mud-slab.ts';

type Param = 'length' | 'thickness' | 'bevel' | 'topple' | 'gap' | 'tilt' | 'clods' | 'spatter' | 'dust' | 'rough' | 'wet';

const D = 2.2;
const R = 2.3;
const OX = 0.95;
const OY = 0.8;

const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

function toppleSplit(fx: Fx<Param>, calm: boolean) {
  const { length: L, thickness: W, bevel: B, topple: tLand, gap: G, tilt: tilt0, clods, spatter, dust, rough, wet } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const travel = calm ? 0.72 : 1;
  const uLand = tLand / D;
  const uSplit = uLand + 0.02 / D;
  const bounceLen = 0.34 / D;
  const secondLen = 0.22 / D;
  const pivotX = W / 2 + B;
  const v0x = -pivotX;
  const v0y = L / 2;

  const angleAt = (u: number): number => {
    if (u <= uLand) {
      const s = clamp01(u / uLand);
      return -0.1 + (Math.PI / 2 + 0.1) * Math.pow(s, 2.15);
    }
    if (calm) return Math.PI / 2;
    const b = clamp01((u - uLand) / bounceLen);
    const b2 = clamp01((u - uLand - bounceLen) / secondLen);
    return Math.PI / 2 - 0.15 * Math.sin(Math.PI * b) * (1 - 0.3 * b) - 0.055 * Math.sin(Math.PI * b2);
  };

  const centerAt = (u: number): [number, number] => {
    const th = angleAt(u);
    const c = Math.cos(th);
    const s = Math.sin(th);
    return [pivotX + v0x * c + v0y * s, -v0x * s + v0y * c];
  };

  // Seconds since the landing split begins.
  const sinceSplit = (u: number) => (u - uSplit) * D;
  const openAt = (u: number) => ease.outCubic(clamp01(sinceSplit(u) / 0.16));
  const gapAt = (u: number) => G * ease.outCubic(clamp01(sinceSplit(u) / 0.26));
  const hopAt = (u: number): number => {
    const t = sinceSplit(u);
    const open = openAt(u);
    const tiltScale = calm ? 0.6 : 1;
    const tiltNow = tilt0 * tiltScale;
    const bump = t > 0 ? Math.sin(Math.PI * clamp01(t / 0.38)) : 0;
    const hopAmp = ((calm ? 0.05 : 0.14) * (1 + G) + 0.8 * (L / 2 + B) * Math.sin(0.9 * tiltNow * open)) * Math.min(1, tiltScale + 0.3);
    return hopAmp * bump;
  };
  const rotAAt = (u: number) => tilt0 * (calm ? 0.6 : 1) * 0.55 * openAt(u);
  const rotBAt = (u: number) => {
    const t = sinceSplit(u);
    const open = openAt(u);
    const ts = tilt0 * (calm ? 0.6 : 1);
    const kick = calm || t <= 0 ? 0 : Math.sin(Math.PI * clamp01(t / 0.38));
    return -ts * (0.9 * open + 0.45 * kick);
  };
  const erodeAt = (u: number) => smooth(clamp01((u - 0.74) / 0.22));

  fx.shape(mudSlab, {
    name: 'slab', dur: D, pos: [OX, OY], size: [R, R],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: keys([0, 1], [0.92, 1], [0.975, 0]),
    p: {
      len: L / R, wid: W / R, bev: B / R, rough, wet,
      turn: angleAt,
      cx: (u: number) => (centerAt(u)[0] - OX) / R,
      cy: (u: number) => (centerAt(u)[1] - OY - 0.42 * erodeAt(u)) / R,
      gap: (u: number) => gapAt(u) / R,
      sx: (u: number) => -hopAt(u) / R,
      sy: 0,
      ra: rotAAt,
      rb: rotBAt,
      erode: erodeAt,
    },
  });

  const seamX = pivotX + L / 2;
  const midY = (W + B) * 0.55;
  const splitAt = tLand + 0.02;

  fx.sprites({
    name: 'clods', sprite: 'shard', at: splitAt, emit: 0.07,
    count: Math.max(1, Math.round(clods * fx.intensity)),
    from: { shape: 'line', from: [seamX - 0.12, 0.1], to: [seamX + 0.14, midY] },
    dir: Math.PI / 2, spread: 2.0, speed: [1.5 * k, 4.2 * k * travel],
    gravity: 10 * k, drag: 0.5, life: [0.42, 0.78], size: [0.055 * k, 0.12 * k],
    aspect: [1, 1.7], spin: [-9, 9], sizeOver: fall(0.5),
    color: ['core', 'primary', 'secondary'], glow: 0,
  });

  if (spatter > 0) {
    fx.sprites({
      name: 'spatter', sprite: 'mote', at: tLand + 0.015, emit: 0.06,
      count: Math.max(1, Math.round(spatter * fx.intensity)),
      from: { shape: 'line', from: [seamX - 0.25, 0.06], to: [seamX + 0.35, 0.14] },
      dir: Math.PI / 2, spread: 2.35, speed: [1.8 * k, 5.2 * k * travel],
      gravity: 13 * k, drag: 0.35, life: [0.3, 0.62], size: [0.032 * k, 0.07 * k],
      aspect: [1, 1.9], sizeOver: fall(0.4),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0,
    });
  }

  fx.sprites({
    name: 'dust', sprite: 'puff', at: tLand, emit: 0.08,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    from: { shape: 'line', from: [pivotX + 0.1, 0.08], to: [pivotX + L + B * 0.5, 0.12] },
    dir: Math.PI / 2, spread: 2.5, speed: [0.5 * k, 1.9 * k * travel],
    drag: 2.8, gravity: -0.35, life: [0.36, 0.68], size: [0.11 * k, 0.3 * k],
    aspect: [1, 1.45], rot: [-0.4, 0.4], spin: [-1.2, 1.2],
    sizeOver: keys([0, 0.28], [0.3, 1.02], [0.62, 0.88], [1, 0]), alphaOver: fade(0.08, 0.42),
    color: ['secondary', 'primary', 'core'], glow: 0,
  });

  fx.sound('heavy', { at: tLand, pitch: 0.62, volume: 0.9 });
  fx.sound('splash', { at: splitAt + 0.03, pitch: 0.72, volume: 0.55 });
  fx.feel({ at: tLand, shake: 0.28, hitstop: 28 });
  fx.feel({ at: splitAt + 0.04, shake: 0.12 });
  fx.signal('land', tLand);
  fx.signal('split', splitAt);
}

export default defineEffect({
  id: 'earth.mud-slab-topple-split',
  title: 'Mud slab topples and splits',
  category: 'earth',
  use: 'Place at a standing slab of wet mud when it tips over and breaks in two on landing.',
  find: {
    en: ['mud slab topples and splits', 'mud slab toppling', 'toppling mud slab', 'wet clay slab falls and breaks', 'mud block tips over'],
    zh: ['泥板倒下裂开', '泥板倾倒断裂', '湿泥块倒下', '泥板摔裂'],
  },
  events: ['hit.heavy', 'break.stone'],
  timing: 'once', duration: D,
  extent: 2.35, extentMax: 3.9, center: [1.05, 0.8],
  kind: 'debris', objects: ['slab'], elemental: true,
  params: {
    length: { default: 1.85, min: 1.35, max: 2.15, about: 'Length of the standing mud slab in units.' },
    thickness: { default: 0.62, min: 0.42, max: 0.82, about: 'How thick the slab is and how high it lies when flat.' },
    bevel: { default: 0.22, min: 0.1, max: 0.34, about: 'Visible depth of the slab top and side faces.' },
    topple: { default: 0.78, min: 0.55, max: 1.05, about: 'Seconds the slab takes to tip over and hit the ground.' },
    gap: { default: 0.5, min: 0.22, max: 0.78, about: 'How far the two split halves draw apart.' },
    tilt: { default: 0.16, min: 0.04, max: 0.32, about: 'Radians the two halves tilt as they come apart.' },
    clods: { default: 12, min: 4, max: 20, about: 'Number of mud chunks thrown out when the slab breaks.' },
    spatter: { default: 16, min: 0, max: 32, about: 'Mud droplets splashed from the split, 0 for none.' },
    dust: { default: 12, min: 5, max: 22, about: 'Dust puffs raised along the landing line.' },
    rough: { default: 0.6, min: 0.2, max: 1.1, about: 'Raggedness of the crumbly slab edge and the jagged break.' },
    wet: { default: 0.55, min: 0.15, max: 1, about: 'Wet sheen on the mud face.' },
  },
  variants: {
    heavyClay: {
      about: 'A huge, slow slab of wet red clay tips hard and breaks into many clods.',
      colors: ['#b4553a', '#5c2a1e', '#f0a36b', '#ffe0bd'],
      params: { length: 2.15, thickness: 0.82, bevel: 0.33, topple: 1.02, gap: 0.74, tilt: 0.3, clods: 20, spatter: 18, dust: 20, wet: 0.9, rough: 0.85 },
    },
    dryCrust: {
      about: 'A pale, dry sunbaked crust snaps quickly and breaks into dusty crumbs.',
      colors: ['#d2b88d', '#7b6247', '#f6e9cc'],
      params: { rough: 1.1, wet: 0.15, clods: 8, spatter: 26, dust: 22, gap: 0.36, tilt: 0.12, topple: 0.62 },
    },
    soggySlump: {
      about: 'Dark soaked peat mud tips slowly, splits open and slumps with heavy wet spatter.',
      colors: ['#5f6b3d', '#2d3520', '#a7b56f'],
      params: { topple: 0.95, gap: 0.24, tilt: 0.06, clods: 6, spatter: 32, dust: 14, wet: 1, rough: 0.45 },
    },
  },
  build(fx) { toppleSplit(fx, false); },
  reduced(fx) { toppleSplit(fx, true); },
});
