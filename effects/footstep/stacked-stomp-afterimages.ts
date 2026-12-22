import { clamp01, defineEffect, ease, fall, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type P = 'copies' | 'span' | 'depth' | 'size' | 'stance' | 'shock' | 'dust' | 'grit' | 'fall';

const DUR = 1.5;
const END = DUR - 0.06;
// The two boots face outward along a slightly diagonal stance on the floor.
const STOMP_YAW = 0.28;

// Boot outlines in [right, up] local units, standing on up = 0, toe pointing along +right.
// Each is extruded in depth as a solid, so the boots are thick in space and read in side profile in 2D.
const upperBoot: readonly (readonly [number, number])[] = [
  [-0.4, 0.12], [0.4, 0.12], [0.45, 0.18], [0.44, 0.26], [0.39, 0.32],
  [0.28, 0.38], [0.17, 0.46], [0.09, 0.56], [0.04, 0.68], [0.015, 0.8],
  [0.02, 0.92], [0.0, 0.96], [-0.35, 0.96], [-0.37, 0.88], [-0.33, 0.74],
  [-0.33, 0.58], [-0.37, 0.42], [-0.42, 0.28], [-0.43, 0.18],
];

const soleBoot: readonly (readonly [number, number])[] = [
  [-0.42, 0.0], [-0.1, 0.0], [-0.05, 0.055], [0.05, 0.055], [0.1, 0.0], [0.43, 0.0],
  [0.48, 0.05], [0.48, 0.13], [0.44, 0.17], [0.14, 0.17], [0.08, 0.13], [-0.02, 0.13],
  [-0.08, 0.17], [-0.4, 0.17], [-0.44, 0.11],
];

const cuffBoot: readonly (readonly [number, number])[] = [
  [-0.39, 0.78], [0.035, 0.78], [0.05, 0.86], [0.045, 0.98], [-0.36, 0.98], [-0.4, 0.88],
];

const wholeBoot: readonly (readonly [number, number])[] = [
  [-0.42, 0.0], [-0.1, 0.0], [-0.05, 0.055], [0.05, 0.055], [0.1, 0.0], [0.43, 0.0],
  [0.48, 0.06], [0.47, 0.16], [0.45, 0.22], [0.43, 0.28], [0.38, 0.34], [0.27, 0.4],
  [0.16, 0.48], [0.08, 0.58], [0.04, 0.7], [0.02, 0.82], [0.02, 0.96], [-0.37, 0.96],
  [-0.39, 0.86], [-0.34, 0.72], [-0.34, 0.56], [-0.38, 0.4], [-0.43, 0.26], [-0.44, 0.12],
];

const wholeGeometry = { kind: 'extrude' as const, outline: wholeBoot, depth: 0.5 };
const upperGeometry = { kind: 'extrude' as const, outline: upperBoot, depth: 0.46, bevel: 0.03 };
const soleGeometry = { kind: 'extrude' as const, outline: soleBoot, depth: 0.52, bevel: 0.02 };
const cuffGeometry = { kind: 'extrude' as const, outline: cuffBoot, depth: 0.54, bevel: 0.018 };

/** Shared builder for normal and reduced-motion plays. Calm keeps the planted boots, the stack and the marks. */
function stomp(fx: Fx<P>, calm: boolean): void {
  const { copies, span, depth, size, stance, shock, dust, grit, fall: fallTime } = fx.p as Record<P, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = flat ? fx.look.chunk : 1;
  const stack = Math.max(1, Math.round(copies));
  const dropT = calm ? 0.03 : fallTime;
  const H0 = span * stack + 0.5 * size;
  const yawStep = fx.rand.range(-0.06, 0.06);
  const yaw = STOMP_YAW + yawStep;

  const endShrink = (u: number): number => 1 - ease.smooth(clamp01((u - 0.68) / 0.32));
  const outFade = (t: number): number => 1 - ease.smooth(clamp01((t - 0.92) / Math.max(0.05, END - 0.92)));

  // ---- The stacked afterimages: copies of the boot left at each height on the way down,
  // each one set further back in depth so the stack fans out in space while reading as a vertical stack in 2D.
  for (let i = stack; i >= 1; i--) {
    const hi = span * i;
    const di = depth * i;
    const tIn = calm ? 0.02 + 0.035 * i : dropT * Math.cbrt(clamp01(1 - hi / H0));
    const at = Math.min(END - 0.2, Math.max(0.0, tIn));
    const dur = END - at;
    const eSize = size * (1 - 0.055 * i);
    const level = 0.86 * Math.max(0.32, 1 - 0.13 * (i - 1));
    const popIn = (u: number): number => 0.55 + 0.45 * ease.outCubic(clamp01((u * dur) / 0.1));
    const fadeEnd = (u: number): number => 1 - ease.smooth(clamp01((at + u * dur - 0.9) / Math.max(0.1, END - 0.9)));
    const ghostSize = (u: number): number => eSize * (flat ? fadeEnd(u) : 1);
    const ghostAlpha = flat ? 1 : (u: number): number => level * popIn(u) * fadeEnd(u);
    const tone: Role = i % 2 === 0 ? 'secondary' : 'accent';
    fx.mesh({
      name: 'echoes', geometry: wholeGeometry, count: 2, radius: stance, rot: yaw + 0.025 * (i - 1),
      variation: 0, at, dur, pos: [0, di, hi], size: ghostSize, alpha: ghostAlpha,
      color: tone, color2: i % 2 === 0 ? 'accent' : 'primary', color3: i % 2 === 0 ? 'primary' : 'secondary',
      rim: 0.5, emissive: soft ? 0.26 : 0.08, fallback: 'none',
    });
  }

  // ---- The two heavy boots: drop fast, squash on landing, hold planted, then fade or shrink away.
  const heroPos = (u: number): Vec3 => [0, 0, calm ? 0 : H0 * (1 - ease.inCubic(clamp01((u * END) / dropT)))];
  const heroSize = (u: number): number => {
    const t = u * END;
    const squash = t >= dropT ? 1 - 0.07 * (1 - ease.out(clamp01((t - dropT) / 0.13))) : 1;
    return size * squash * (flat ? endShrink(u) : 1);
  };
  const heroAlpha = flat ? 1 : (u: number): number => outFade(u * END);
  fx.mesh({
    name: 'boots', geometry: upperGeometry, count: 2, radius: stance, rot: yaw, variation: 0,
    pos: heroPos, size: heroSize, alpha: heroAlpha,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: soft ? 0.16 : 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'boots', geometry: cuffGeometry, count: 2, radius: stance, rot: yaw, variation: 0,
    pos: heroPos, size: heroSize, alpha: heroAlpha,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.45, emissive: soft ? 0.14 : 0.04, fallback: 'none',
  });
  fx.mesh({
    name: 'boots', geometry: soleGeometry, count: 2, radius: stance, rot: yaw, variation: 0,
    pos: heroPos, size: heroSize, alpha: heroAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.4, emissive: soft ? 0.1 : 0.03, fallback: 'none',
  });

  // ---- Ground contact mark: a shock ring spreading flat across the floor from under the boots.
  fx.shape(ring, {
    name: 'shock', space: 'ground', at: dropT, dur: 0.6, size: shock / 0.78,
    color: 'primary', color2: 'core', glow: flat ? 0 : 0.85,
    alpha: flat ? keys([0, 1], [0.62, 1], [0.94, 0], [1, 0]) : keys([0, 0], [0.06, 0.95], [0.45, 0.72], [1, 0]),
    p: {
      radius: ramp(0.1, calm ? 0.62 : 0.7, ease.outCubic),
      width: flat ? ramp(0.13, 0.035, ease.out) : ramp(0.14, 0.02, ease.out),
      bloom: 0.9,
    },
  });
  fx.light({
    name: 'shock', at: dropT, dur: 0.26, color: 'primary',
    intensity: keys([0, calm ? 0.9 : 1.6], [0.22, calm ? 0.6 : 1.0], [1, 0]), radius: shock * 1.7,
  });

  // ---- Billowing dust pushed out and up from around the planted boots.
  const dustSize = (size * 0.36) / chunk;
  fx.sprites({
    name: 'dust', sprite: 'puff', at: dropT,
    count: Math.max(1, Math.round(dust * fx.intensity * (calm ? 0.55 : 1))), emit: 0.055,
    life: [0.42, 0.68],
    from: { shape: 'ring', r: stance * 0.72 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.14, 0], r: stance * 0.62 }, tilt: calm ? 0.2 : 0.34, dragZ: 3.8, flowZ: 0.12 },
    speed: [1.0 * size, 2.2 * size], drag: 4.2, gravity: calm ? -0.4 : -0.9,
    size: [dustSize * 0.72, dustSize * 1.15],
    sizeOver: flat ? keys([0, 0.6], [0.22, 1.05], [0.72, 0.9], [1, 0]) : keys([0, 0.4], [0.24, 1.12], [1, 0.7]),
    rot: [0, Math.PI * 2], spin: calm ? 0 : [-1.6, 1.6],
    alpha: flat ? 1 : 0.95,
    alphaOver: flat ? undefined : fade(0.06, 0.52),
    color: ['secondary', 'accent', 'primary'],
    glow: flat ? 0 : 0.55,
  });

  // ---- Grit and chips kicked up around both boots under real gravity, fanned through depth.
  const gritSize = (size * 0.075) / Math.sqrt(chunk);
  fx.sprites({
    name: 'grit', sprite: 'shard', at: dropT,
    count: Math.max(1, Math.round(grit * fx.intensity * (calm ? 0.5 : 1))), emit: 0.045,
    life: [0.34, 0.54],
    from: { shape: 'ring', r: stance * 0.68 },
    dir: Math.PI / 2, spread: calm ? 0.7 : 1.2,
    speed: [2.0 * size, 3.8 * size], drag: 0.7, gravity: calm ? 7 : 15,
    size: [gritSize * 0.75, gritSize * 1.35], aspect: [1.05, 1.5], rot: [0, Math.PI * 2], spin: calm ? 0 : [-10, 10],
    depthOffset: p => (p.r[3] - 0.5) * 2.2 * p.u,
    sizeOver: flat ? keys([0, 1], [0.7, 1], [1, 0]) : fall(0.6),
    alphaOver: flat ? undefined : fall(0.6),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.7,
  });

  // ---- Sound and camera feel of the slam.
  fx.sound('heavy', { at: dropT, pitch: 0.64, volume: 0.95 });
  fx.sound('explosion', { at: dropT + 0.01, pitch: 0.52, volume: 0.42 });
  if (!calm) {
    fx.feel({ at: dropT, shake: 0.38, hitstop: 32, zoom: 0.022 });
  }
}

export default defineEffect({
  id: 'footstep.stacked-stomp-afterimages',
  title: 'Stacked stomp afterimages',
  category: 'footstep',
  use: 'Two heavy boots slam down side by side and leave a stack of fading afterimage copies hanging above the floor: play it where the stomp lands.',
  find: {
    en: [
      'stacked afterimages of stomping feet', 'stomping feet afterimages', 'stomp echo stack',
      'double stomp afterimages', 'boot stomp ghost copies', 'giant boot slam echoes',
    ],
    zh: ['重踏脚残影', '踩踏残影堆叠', '双脚重踏后像', '靴子踩踏残影', '堆叠残影'],
  },
  events: ['footstep', 'hit.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.25,
  center: [0, 0.58],
  extentMax: 3.65,
  kind: 'echo',
  objects: ['boots'],
  elemental: true,
  params: {
    copies: { default: 3, min: 1, max: 4, about: 'How many afterimage copies stack above the planted boots.' },
    span: { default: 0.58, min: 0.28, max: 0.7, about: 'Vertical gap between stacked afterimages in units.' },
    depth: { default: 0.34, min: 0.08, max: 0.5, about: 'How far each older copy sits back in depth.' },
    size: { default: 0.92, min: 0.68, max: 1.12, about: 'Size of each stomping boot.' },
    stance: { default: 0.62, min: 0.4, max: 0.85, about: 'Half-distance between the two boots on the floor.' },
    shock: { default: 1.55, min: 1.0, max: 2.0, about: 'Radius of the ground shock ring spreading from the stomp.' },
    dust: { default: 16, min: 4, max: 28, about: 'Number of dust puffs kicked up around the boots.' },
    grit: { default: 12, min: 3, max: 24, about: 'Number of grit chips thrown up by the impact.' },
    fall: { default: 0.2, min: 0.12, max: 0.3, about: 'Seconds the boots take to drop before they hit the floor.' },
  },
  variants: {
    giant: {
      about: 'A huge, slow ground-shaking slam with four deep copies and a wide dust ring.',
      colors: ['#ff8a2a', '#b03a17', '#fff1c4'],
      params: { size: 1.1, stance: 0.8, shock: 1.9, copies: 4, span: 0.66, depth: 0.42, fall: 0.28, dust: 24, grit: 20 },
    },
    quickTap: {
      about: 'A snappy light stomp with a short tight stack and a fast small ring.',
      colors: ['#3cf0c4', '#0f7a68', '#f1fffb'],
      params: { copies: 2, span: 0.34, depth: 0.2, fall: 0.12, shock: 1.25, dust: 9, grit: 8, size: 0.86 },
      speed: 1.2,
    },
    deepStack: {
      about: 'A tall, far-reaching stack of four blue-violet ghosts receding deep behind the boots.',
      colors: ['#7d7bff', '#352c99', '#e6f5ff'],
      params: { copies: 4, span: 0.68, depth: 0.5, size: 0.86, stance: 0.55, shock: 1.3, dust: 12, grit: 10, fall: 0.22 },
    },
  },
  build(fx) {
    stomp(fx, false);
  },
  reduced(fx) {
    stomp(fx, true);
  },
});
