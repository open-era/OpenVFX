import { defineEffect, ease, keys, TAU, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { swingLeaf } from '../../shapes/swing-leaf.ts';
import { hammockPost, hammockShadow } from '../../shapes/swinging-hammock-arc.ts';

const PERIOD = 3;
type Controls = 'span' | 'postHeight' | 'sag' | 'sway' | 'cloth' | 'leafCount' | 'leafSize' | 'arcWidth' | 'sparkles';

const smooth = (v: number): number => ease.smooth(clamp01(v));

/** One builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx<Controls>): void {
  const { span, postHeight, sag, sway, cloth, leafCount, leafSize, arcWidth, sparkles } = fx.p;
  const calm = fx.reduced === true;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.22 : 1;
  const phase = fx.rand.range(0, TAU);
  const topY = postHeight - 0.13;
  const postR = 0.22 * postHeight;
  // The cloth is tied to the inner face of each post; the belly swings a share of the half-span.
  const clothSpan = Math.max(0.35, span - postR * 0.72);
  const swing = clothSpan * sway * motion;
  // Keep the belly high enough that the glowing arc clears the floor under the cloth.
  const drop = Math.min(sag, Math.max(0.2, topY - cloth * k * 0.5 - arcWidth * k - 0.16));

  // The hammock sags between the two anchor ties; its belly swings along a shallow arc below them.
  const wave = (u: number): number => Math.sin(TAU * u + phase);
  const belly = (u: number): [number, number] => {
    const s = wave(u);
    return [swing * s, topY - drop + 0.18 * drop * s * s];
  };
  // The cloth sling: a hanging curve from each anchor through the swinging belly, deepest at the belly.
  const sling = (s: number, u: number): [number, number] => {
    const [bx, by] = belly(u);
    const x = -clothSpan + 2 * clothSpan * s;
    const sb = clamp01((bx + clothSpan) / (2 * clothSpan));
    const t = s <= sb ? (sb > 1e-4 ? s / sb : 1) : (1 - sb > 1e-4 ? (1 - s) / (1 - sb) : 1);
    const depth = topY - by;
    return [x, topY - depth * (2 * t - t * t)];
  };
  const normal = (s: number, u: number): [number, number] => {
    const e = 0.006;
    const a = sling(Math.max(0, s - e), u);
    const b = sling(Math.min(1, s + e), u);
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    return [-ty / len, tx / len];
  };
  const clothTaper = (s: number): number => 0.1 + 0.9 * Math.pow(Math.sin(Math.PI * s), 0.62);
  const halfCloth = (s: number): number => cloth * k * clothTaper(s) * 0.5;
  const hemPath = (side: number) => (s: number, u: number): [number, number] => {
    const p = sling(s, u);
    const n = normal(s, u);
    const hw = halfCloth(s) * 0.86 * side;
    return [p[0] + n[0] * hw, p[1] + n[1] * hw];
  };

  const closeShrink = { size: keys([0, 1], [0.25, 1], [0.55, 0.15], [0.72, 0]), alpha: keys([0, 1], [0.3, 1], [0.68, 0]) };
  const closeShut = { size: keys([0, 1], [0.35, 1], [0.75, 0.25], [0.98, 0]) };
  const shut = (u: number): number => 1 - smooth(u / 0.84);
  const closeField = { size: shut, alpha: (u: number) => 1 - smooth((u - 0.4) / 0.4) };

  // 1. Anchors: two solid wooden posts standing on the floor at either end of the span.
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'anchors', geometry: 'column', pos: [side * span, 0, 0], size: postHeight, count: 1,
      variation: 0, rot: 0, tilt: 0, alpha: 1,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.03,
      fallback: {
        shape: hammockPost,
        spec: {
          name: 'anchors', pos: [side * span, postHeight * 0.5], size: [postR * 1.38, postHeight * 0.5],
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
          p: { side, band: 0.72 }, close: closeShut,
        },
      },
      close: closeShut,
    });
  }

  // 2. Floor contact: the cast shadow of the hammock and the two anchor feet, sliding with the belly.
  const shadowHalfW = span + postR + 0.06;
  const shadowHalfD = 0.34 + 0.14 * drop;
  fx.shape(hammockShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD, pos: [0, 0],
    size: [shadowHalfW, shadowHalfD],
    color: 'dark', color2: 'dark', color3: 'dark', alpha: 1, glow: 0,
    p: {
      shift: (u: number) => (belly(u)[0] * 0.8) / shadowHalfD,
      foot: span / shadowHalfD,
      flat: flat ? 1 : 0,
      amount: 1,
    },
    close: closeShut,
  });

  // 3. The sagging hammock cloth drawn as a sling band with its two rolled hems.
  fx.ribbon({
    name: 'hammockCloth', dur: PERIOD, segments: 46,
    path: sling,
    width: (u: number) => cloth * k * (1 - 0.04 * Math.abs(wave(u))),
    taper: clothTaper,
    color: ['primary', 'accent', 'core', 'accent', 'primary'] as const,
    glow: soft ? 0.04 : 0.02, alpha: 1, close: closeShrink,
  });
  fx.ribbon({
    name: 'hammockCloth', dur: PERIOD, segments: 46,
    path: hemPath(-1),
    width: 0.075 * k,
    taper: (s: number) => 0.35 + 0.65 * Math.sin(Math.PI * s),
    color: ['primary', 'accent', 'core', 'accent', 'primary'] as const,
    glow: soft ? 0.18 : 0.04, alpha: 1, close: closeShrink,
  });
  fx.ribbon({
    name: 'hammockCloth', dur: PERIOD, segments: 46,
    path: hemPath(1),
    width: 0.06 * k,
    taper: (s: number) => 0.35 + 0.65 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'] as const,
    glow: soft ? 0.1 : 0.03, alpha: 1, close: closeShrink,
  });

  // 4. The glowing arc: a luminous crescent trailing the swinging belly along its arc.
  const lag = calm ? 0.14 : 0.32;
  const arcPath = (s: number, u: number): [number, number] => {
    const [bx, by] = belly(u - lag * (1 - s));
    return [bx, by - cloth * k * 0.5 - 0.06 - arcWidth * k * 0.5];
  };
  const arcTaper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.75);
  const arcPulse = (u: number): number => (calm ? 0.55 : 0.5) + (calm ? 0.3 : 0.5) * Math.abs(Math.cos(TAU * u + phase));
  fx.ribbon({
    name: 'glowArc', dur: PERIOD, segments: 26,
    path: arcPath,
    width: (u: number) => arcWidth * k * arcPulse(u),
    taper: arcTaper,
    color: ['secondary', 'primary', 'accent', 'core'] as const,
    glow: soft ? 0.85 : 0.22, alpha: 1, close: closeShrink,
  });
  fx.ribbon({
    name: 'glowArc', dur: PERIOD, segments: 26,
    path: arcPath,
    width: (u: number) => arcWidth * k * 0.42 * arcPulse(u),
    taper: arcTaper,
    color: ['accent', 'core'] as const,
    glow: soft ? 0.95 : 0.28, alpha: 1, close: closeShrink,
  });

  // 5. Leaves: a 3D volume of small tumbling leaves shed around the hammock, falling under gravity.
  const spreadR = clothSpan * 0.45;
  const leafY = topY - drop * 0.62;
  const leafRate = (leafCount * fx.intensity * (calm ? 0.55 : 1)) / 1.05;
  fx.field({
    name: 'leaves', sprite: 'shard', dur: PERIOD,
    rate: leafRate,
    life: [0.75, 1.5],
    from3d: { shape: 'sphere', at: [0, leafY, 0], r: spreadR },
    from: { shape: 'disc', at: [0, leafY], r: spreadR },
    speed: [0.12 * (calm ? 0.5 : 1), 0.75 * (calm ? 0.5 : 1)],
    gravity: 1.05, drag: 0.85,
    size: [leafSize * 0.62 * k, leafSize * k],
    aspect: [1.5, 2.3],
    rot: [0, TAU], spin: [-2.6, 2.6],
    sizeOver: (u: number) => 0.85 + 0.15 * Math.sin(Math.PI * u),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 1], [1, 0]),
    flow: { strength: 0.26 * (calm ? 0.4 : 1), scale: 0.55, scroll: 0.9, z: 0.18 },
    color: ['accent', 'primary', 'secondary'] as const,
    glow: soft ? 0.2 : 0.06,
    close: closeField,
  });

  // 6. Hero leaves: a few large veined leaves fluttering down from the cloth in a loose spiral.
  for (let i = 0; i < 4; i++) {
    const off = (i + fx.rand.range(0.1, 0.9)) / 4;
    const dirSide = i % 2 ? 1 : -1;
    const x0 = fx.rand.range(-0.55, 0.55) * clothSpan;
    const y0 = topY - drop * fx.rand.range(0.3, 0.86);
    const drift = dirSide * fx.rand.range(0.25, 0.7) * clothSpan * 0.6;
    const tilt = fx.rand.range(-0.6, 0.6);
    const spin = dirSide * fx.rand.range(0.5, 1.1);
    const flut = fx.rand.range(1.6, 2.8);
    const scale = leafSize * k * fx.rand.range(1.7, 2.3);
    const local = (u: number): number => (u + off) % 1;
    const tone = i % 3;
    fx.shape(swingLeaf, {
      name: 'leaves', dur: PERIOD,
      pos: (u: number): [number, number] => {
        const t = local(u);
        const e = Math.pow(t, 1.35);
        const x = x0 + drift * e + 0.12 * t * Math.sin(TAU * flut * t + off * TAU);
        const y = y0 - (y0 - 0.12 - 0.05 * Math.sin(TAU * 2 * t + off * TAU)) * e;
        return [x, y];
      },
      rot: (u: number): number => {
        const t = local(u);
        return tilt + spin * 2.6 * t + 0.5 * Math.sin(TAU * flut * t + off * TAU);
      },
      size: (u: number): number => scale * Math.pow(Math.sin(Math.PI * local(u)), 0.7),
      color: tone === 0 ? 'accent' : tone === 1 ? 'primary' : 'secondary',
      color2: tone === 0 ? 'primary' : tone === 1 ? 'secondary' : 'primary',
      color3: 'core',
      p: {
        bend: (u: number): number => 0.1 + 0.16 * Math.sin(TAU * flut * 0.5 * local(u) + off * 3),
        fold: 0.76,
      },
      glow: soft ? 0.08 : 0,
      close: closeShrink,
    });
  }

  // 7. Sparkles: small glowing motes shaken loose along the swing, drifting up around the arc.
  const sparkRate = (sparkles * fx.intensity * (calm ? 0.6 : 1)) / 1.05;
  fx.field({
    name: 'sparkles', sprite: 'mote', dur: PERIOD,
    rate: sparkRate,
    life: [0.75, 1.5],
    from3d: { shape: 'sphere', at: [0, topY - drop * 0.66, 0], r: clothSpan * 0.5 },
    from: { shape: 'disc', at: [0, topY - drop * 0.66], r: clothSpan * 0.5 },
    speed: [0.06, 0.4],
    gravity: -0.18 * (calm ? 0.5 : 1), drag: 1.1,
    size: [0.026 * k, 0.058 * k],
    sizeOver: keys([0, 0.2], [0.25, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.22, 1], [0.68, 0.9], [1, 0]),
    flow: { strength: 0.16, scale: 0.5, scroll: 1.1, z: 0.14 },
    color: ['core', 'accent', 'primary'] as const,
    glow: soft ? 0.95 : 0.35,
    close: closeField,
  });

  // Breeze through the leaves, looping until the effect is stopped.
  fx.sound('wind', { loop: true, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.swinging-hammock-arc',
  title: 'Swinging hammock',
  category: 'ambient',
  use: 'Place between two floor anchor points to hang a sagging cloth hammock that sways, sheds drifting leaves and sweeps a glowing arc.',
  find: {
    en: ['swinging hammock leaves glowing arc', 'sagging hammock between anchors', 'hammock sway with leaves', 'glowing swing arc hammock', 'relaxing hammock sway'],
    zh: ['摇摆的吊床', '吊床落叶发光弧线', '两树之间的吊床', '吊床摇摆秋千'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  center: [0, 0.9],
  extent: 2.05,
  extentMax: 2.5,
  kind: 'strips',
  objects: ['hammockCloth', 'anchors'],
  params: {
    span: { default: 1.55, min: 1.2, max: 1.9, about: 'Half the distance between the two anchor posts.' },
    postHeight: { default: 1.8, min: 1.6, max: 2.1, about: 'Height of each anchor post above the floor.' },
    sag: { default: 0.82, min: 0.55, max: 0.95, about: 'How far the hammock belly hangs below the anchor ties.' },
    sway: { default: 0.44, min: 0.18, max: 0.72, about: 'Share of the half-span the belly swings to either side.' },
    cloth: { default: 0.76, min: 0.5, max: 0.94, about: 'Width of the cloth at the middle of the hammock.' },
    leafCount: { default: 12, min: 6, max: 28, about: 'Small leaves drifting in the air around the hammock.' },
    leafSize: { default: 0.15, min: 0.09, max: 0.2, about: 'Half length of a drifting leaf.' },
    arcWidth: { default: 0.15, min: 0.09, max: 0.24, about: 'Width of the glowing swing arc beneath the hammock.' },
    sparkles: { default: 12, min: 4, max: 26, about: 'Glowing motes rising from the swing.' },
  },
  variants: {
    breeze: { about: 'A soft mint breeze rocks the hammock gently while a few pale leaves drift off.', speed: 0.85,
      colors: ['#7fe0a0', '#2c7a5b', '#fff5b8', '#ffffff'], params: { sway: 0.24, leafCount: 8, leafSize: 0.12, sparkles: 7 } },
    autumn: { about: 'A deep copper hammock sags low while a thick swirl of golden autumn leaves falls.', speed: 1.08,
      colors: ['#ff8a2a', '#8a3b1c', '#ffd35e', '#fff3cc'], params: { sag: 0.93, leafCount: 24, leafSize: 0.18, arcWidth: 0.13 } },
    starlit: { about: 'A night hammock glows with a wide bright swing arc and a crowd of twinkling sparkles.', speed: 0.92,
      colors: ['#7d8cff', '#3a3f9e', '#a6f3ff', '#ffffff'], params: { arcWidth: 0.22, sparkles: 22, sway: 0.58, leafCount: 9 } },
  },
  build: make,
  reduced: make,
});
