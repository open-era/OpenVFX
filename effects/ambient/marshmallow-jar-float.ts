import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param =
  | 'size' | 'breadth' | 'level' | 'count' | 'mallowSize' | 'rise' | 'bubbles' | 'sparkles' | 'ripple';

/** Height of the jar in effect units at size 1, before the size parameter multiplies it. */
const JAR_H = 1.9;
/** Default marshmallow diameter as a share of the jar scale. */
const MALLOW_D = 0.32;
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** Glass jar turned around the up axis: [radius, height] fractions, bottom to top. */
const JAR_LATHE: readonly Vec2[] = [
  [0.300, 0.000],
  [0.345, 0.032],
  [0.370, 0.110],
  [0.372, 0.300],
  [0.368, 0.520],
  [0.345, 0.660],
  [0.300, 0.770],
  [0.252, 0.850],
  [0.246, 0.910],
  [0.284, 0.965],
  [0.288, 1.000],
];

/** Cork lid sitting on the mouth of the jar. */
const LID_LATHE: readonly Vec2[] = [
  [0.256, 1.000],
  [0.280, 1.006],
  [0.290, 1.030],
  [0.284, 1.058],
  [0.248, 1.074],
  [0.138, 1.082],
  [0.000, 1.084],
];

/** A plump marshmallow drum in a unit diameter: [radius, height]. */
const MALLOW_LATHE: readonly Vec2[] = [
  [0.000, 0.000],
  [0.340, 0.000],
  [0.460, 0.055],
  [0.500, 0.155],
  [0.500, 0.465],
  [0.460, 0.565],
  [0.340, 0.620],
  [0.000, 0.620],
];

function jarScene(fx: Fx<Param>, calm: boolean): void {
  const { size, breadth, level, count, mallowSize, rise, bubbles, sparkles, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const flat = fx.look.solid > 0;

  const H = JAR_H * S;
  const innerR = 0.332 * H * breadth;
  const zTop = level * H;
  const zStart = 0.10 * H;
  const mallowD = MALLOW_D * S * mallowSize;
  const mallowH = 0.62 * mallowD;
  const zRest = zTop - 0.55 * mallowH;
  const riseDist = Math.max(0.04 * H, zRest - zStart);

  // Per-play variation so two plays never show the same picture.
  const ringPhase = fx.rand.angle();
  const rockPhase = fx.rand.angle();

  // ---- Floor contact: a soft pool of light under the jar and a ripple pulsing out from its foot.
  const closeGround = { size: keys([0, 1], [0.25, 0.88], [0.6, 0.3], [0.86, 0]) };
  const poolR = (0.46 + 0.22 * ripple) * S * (0.82 + 0.18 * breadth);
  fx.shape(disc, {
    name: 'glow', space: 'ground', pos: [0, 0], size: [poolR, poolR * 0.55],
    color: 'primary', color2: 'secondary',
    alpha: flat ? 1 : (u: number): number => 0.42 + 0.14 * Math.sin(TAU * u + ringPhase),
    p: { radius: 0.88, hole: -0.1, bloom: 1 }, close: closeGround,
  });
  const ringQuad = (0.55 + 0.4 * ripple) * S * (0.82 + 0.18 * breadth);
  fx.shape(ring, {
    name: 'ripple', space: 'ground', pos: [0, 0], dur: fx.duration / 2, size: [ringQuad, ringQuad * 0.55],
    color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.1, 1], [0.55, 1], [0.85, 0.5], [0.97, 0], [1, 0]),
    p: {
      radius: keys([0, 0.25], [0.25, 0.5], [1, 0.88]),
      width: keys([0, 0.12], [0.2, 0.16], [0.75, 0.08], [1, 0.03]),
      bloom: 1,
    },
    close: closeGround,
  });

  // ---- The glass jar, its warm drink and the cork lid: lathe solids standing on the floor at the origin.
  const jarProfile: Vec2[] = JAR_LATHE.map(([r, h]) => [r * JAR_H * breadth, h * JAR_H]);
  const lidProfile: Vec2[] = LID_LATHE.map(([r, h]) => [r * JAR_H * breadth, h * JAR_H]);
  const liquidProfile: Vec2[] = [
    [0.300 * JAR_H * breadth, 0.022 * JAR_H],
    [0.328 * JAR_H * breadth, 0.05 * JAR_H],
    [0.332 * JAR_H * breadth, level * JAR_H * 0.5],
    [0.326 * JAR_H * breadth, level * JAR_H - 0.04 * JAR_H],
    [0.312 * JAR_H * breadth, level * JAR_H],
  ];
  const closeJar = keys([0, 1], [0.3, 0.88], [0.65, 0.4], [0.9, 0]);
  fx.mesh({
    name: 'jar', geometry: { kind: 'lathe', profile: jarProfile, segments: 16 },
    size: S, pos: [0, 0, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : 0.28, emissive: flat ? 0.05 : 0.22, rim: flat ? 0.5 : 1.2,
    close: { size: closeJar }, fallback: 'none',
  });
  fx.mesh({
    name: 'liquid', geometry: { kind: 'lathe', profile: liquidProfile, segments: 16 },
    size: S, pos: [0, 0, 0], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : 0.55, emissive: flat ? 0.04 : 0.16, rim: flat ? 0.3 : 0.8,
    close: { size: closeJar }, fallback: 'none',
  });

  // ---- Marshmallows: one ring of lathe drums floating up through the drink to its surface.
  const shown = Math.max(2, Math.round(count * k));
  const spacingR = (shown * mallowD * 1.06) / TAU;
  const maxR = Math.max(0.05 * S, innerR - mallowD * 0.58 - 0.015 * S);
  const ringR = Math.min(maxR, Math.max(0.3 * S * breadth, spacingR));
  const drag = 1.05 * rise;
  const lift = riseDist * drag;
  const sizeLife = (u: number): number =>
    ease.outCubic(clamp01(u / 0.07)) * (1 - ease.smooth(clamp01((u - 0.78) / 0.16)));
  const rockAmp = calm ? 0.05 : 0.15;
  fx.mesh({
    name: 'marshmallows', geometry: { kind: 'lathe', profile: MALLOW_LATHE, segments: 10 },
    count: shown, variation: 0.18, pos: [0, 0, zStart], radius: ringR,
    lift, drag, spin: calm ? 0.1 : 0.36,
    size: (u: number): number => mallowD * sizeLife(u),
    rot: (u: number): number => (calm ? ringPhase : ringPhase + 0.5 * u),
    tilt: (u: number): number => rockAmp * Math.sin(2 * TAU * u + rockPhase),
    color: 'core', color2: 'accent', color3: 'secondary',
    alpha: 1, emissive: flat ? 0.08 : 0.2, rim: 0.4,
    close: { size: closeJar }, fallback: 'none',
  });

  // ---- Fine bubbles rising through the drink, and sugar glints twinkling in it.
  const depthFrac = Math.max(0.08, level - 0.12);
  const bubbleG = 0.68 * S * (depthFrac / 0.5);
  const liquidDepth = depthFrac * JAR_H * S;
  fx.field({
    name: 'bubbles', sprite: 'mote', rate: bubbles * fx.intensity,
    life: [1, 2],
    from3d: { shape: 'box', at: [0, 0.12 * H, 0], w: 1.15 * innerR, h: 0.07 * S, d: 1.15 * innerR },
    dir: Math.PI / 2, spread: 0.4, tilt: 0.28,
    speed: [0.05 * S, 0.2 * S],
    gravity: -bubbleG, drag: 1, dragZ: 1,
    size: [0.032 * S, 0.07 * S],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.8, 1.08], [1, 1.15]),
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.9], [0.9, 0.5], [1, 0]),
    color: ['secondary', 'accent', 'core'], glow: 0.75,
    close: { size: keys([0, 1], [0.2, 0.85], [0.45, 0]) },
  });
  fx.field({
    name: 'sparkles', sprite: 'flare', rate: sparkles * fx.intensity,
    life: [0.5, 1],
    from3d: {
      shape: 'box', at: [0, 0.12 * H + 0.45 * liquidDepth, 0],
      w: 1.05 * innerR, h: 0.9 * liquidDepth, d: 1.05 * innerR,
    },
    speed: [0.02 * S, 0.08 * S], gravity: -0.08 * S, drag: 0.4, dragZ: 0.4,
    size: [0.038 * S, 0.09 * S],
    sizeOver: keys([0, 0.15], [0.3, 1], [0.55, 0.55], [0.78, 1], [1, 0.1]),
    alphaOver: keys([0, 0], [0.18, 1], [0.45, 0.35], [0.7, 1], [0.9, 0.4], [1, 0]),
    rot: [0, TAU], spin: [-1.2, 1.2],
    color: ['core', 'accent', 'primary'], glow: 0.9,
    close: { size: keys([0, 1], [0.2, 0.85], [0.45, 0]) },
  });

  // The cork lid sits over the mouth of the jar, drawn last so its rim stays crisp.
  fx.mesh({
    name: 'jar', geometry: { kind: 'lathe', profile: lidProfile, segments: 12 },
    size: S, pos: [0, 0, 0], variation: 0,
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: 1, emissive: flat ? 0.04 : 0.14, rim: 0.5,
    close: { size: closeJar }, fallback: 'none',
  });

  fx.sound('bubble', { loop: true, volume: 0.14, pitch: 1.2 });
}

export default defineEffect({
  id: 'ambient.marshmallow-jar-float',
  title: 'Marshmallows floating up in a jar',
  category: 'ambient',
  use: 'Place at the centre of a glass treat jar standing on the floor to show marshmallows slowly floating up through a warm drink and bobbing at its surface until stopped.',
  find: {
    en: [
      'marshmallow floats up inside jar',
      'marshmallows floating in a jar',
      'marshmallow rising in hot cocoa jar',
      'floating marshmallows in glass jar',
      'candy jar marshmallows bobbing up',
    ],
    zh: ['棉花糖在罐子里上浮', '玻璃罐里漂浮的棉花糖', '热可可罐中浮起的棉花糖', '罐中上升的棉花糖'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.5,
  attack: 0,
  extent: 1.85,
  center: [0, 0.85],
  extentMax: 2.35,
  kind: 'bubbles',
  objects: ['jar'],
  elemental: true,
  params: {
    size: { default: 1, min: 0.78, max: 1.26, about: 'Overall size of the jar and everything floating in it.' },
    breadth: { default: 1, min: 0.86, max: 1.22, about: 'Width of the jar body and of the drink it holds.' },
    level: { default: 0.6, min: 0.42, max: 0.66, about: 'Height of the drink inside the jar as a share of the jar.' },
    count: { default: 4, min: 3, max: 6, about: 'How many marshmallows float up in the jar, rounded to a whole number.' },
    mallowSize: { default: 1, min: 0.72, max: 1.12, about: 'Size of the marshmallows relative to the jar.' },
    rise: { default: 1, min: 0.6, max: 1.5, about: 'Speed at which the marshmallows rise to the surface.' },
    bubbles: { default: 10, min: 0, max: 24, about: 'Bubbles rising through the drink each second; 0 for none.' },
    sparkles: { default: 5, min: 0, max: 16, about: 'Sugar glints twinkling in the drink each second; 0 for none.' },
    ripple: { default: 1, min: 0.5, max: 1.25, about: 'Reach of the glowing ring pulsing out from under the jar.' },
  },
  variants: {
    cocoa: {
      about: 'Warm amber cocoa with a fuller jar and plenty of fizz rising through the glass.',
      colors: ['#ffb36b', '#7e3f1c', '#ff7d5c', '#fff4e2'], params: { level: 0.66, mallowSize: 1.05, bubbles: 18 },
    },
    mint: {
      about: 'A cool pale-green cordial with quick bobbing marshmallows and bright bubbles.',
      colors: ['#8ff0d0', '#1f6f68', '#c8ff96', '#f4fffa'],
      params: { rise: 1.35, bubbles: 22, sparkles: 11, mallowSize: 0.92 }, speed: 1.15,
    },
    mini: {
      about: 'A small narrow jar with only three tiny marshmallows for a quick drink.',
      params: { size: 0.8, breadth: 0.88, count: 3, mallowSize: 0.8, ripple: 0.6 }, speed: 1.25,
    },
    lazy: {
      about: 'A large slow jar where big marshmallows drift up one after another with few sparkles.',
      params: { size: 1.12, level: 0.66, count: 5, mallowSize: 1.08, rise: 0.62, bubbles: 4, sparkles: 1, ripple: 1.15 }, speed: 0.8,
    },
  },
  build(fx) {
    jarScene(fx, false);
  },
  reduced(fx) {
    jarScene(fx, true);
  },
});
