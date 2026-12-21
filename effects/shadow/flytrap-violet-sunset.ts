import { defineEffect, keys, TAU, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duskGround, flytrap, reedPatch, sunsetSky, violetSun } from '../../shapes/flytrap-violet-sunset.ts';

type Knobs = 'span' | 'sunSize' | 'descent' | 'traps' | 'sway' | 'gape' | 'fangs' | 'tooth' | 'clouds' | 'glow' | 'breeze' | 'motes';

const HZ = -1 / 3;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** A violet sunset shadow play on the floor: sinking sun, cloud bars and backlit flytrap silhouettes, with 3D reeds and drifting spores. */
function vista(fx: Fx<Knobs>, calm: boolean): void {
  const { span, sunSize, descent, traps, sway, gape, fangs, tooth, clouds, glow, breeze, motes } = fx.p as Record<Knobs, number>;
  const k = Math.sqrt(fx.intensity);
  const S0 = span * k;
  const motion = calm ? 0.22 : 1;
  const phase = fx.rand.angle();
  const seed = fx.rand.next();
  const sunJit = fx.rand.range(-0.06, 0.06);
  const sunXw = 0.135 * S0 + sunJit;
  const sunY0 = 0.26 + 0.56 * sunSize;
  // The whole scene grows out of the horizon and closes back into it at the end.
  const env = keys([0, 0], [0.10, 1], [0.86, 1], [0.965, 0]);
  const size = (u: number): number => S0 * env(u);
  const pos = (u: number): [number, number] => [0, (S0 * env(u)) / 3];
  const px = (xw: number): number => xw / S0;
  const py = (yw: number): number => yw / S0 + HZ;
  const sink = (u: number): number => ease.smooth(clamp01(u / 0.9));
  const sunY = (u: number): number => sunY0 - descent * sink(u);
  const drift = (u: number): number => phase * 0.2 + breeze * 0.42 * u * motion;
  const ripple = (u: number): number => phase + TAU * 0.85 * breeze * u * motion;
  const osc = (u: number): number => TAU * (0.55 + 0.85 * breeze) * u * motion;
  const wind = (u: number, off: number): number => Math.sin(osc(u) + phase + off);

  // 1. Violet dusk sky on the ground.
  fx.shape(sunsetSky, {
    name: 'sunset', space: 'ground', size, pos, glow: 0.12,
    color: 'secondary', color2: 'accent', color3: 'primary',
    p: { hz: HZ, sunX: px(sunXw), sunY: (u: number) => py(sunY(u)), sunR: sunSize / S0, drift, glow, clouds, seed },
  });
  // 2. The setting sun, slit by bars and ringed by thin halos.
  fx.shape(violetSun, {
    name: 'sun', space: 'ground', size, pos, glow: 0.3,
    color: 'core', color2: 'accent', color3: 'primary',
    p: { hz: HZ, sunX: px(sunXw), sunY: (u: number) => py(sunY(u)), sunR: sunSize / S0, bands: 4, phase: phase + 0.4 },
  });
  // 3. Small far flytraps rooted at the horizon, drawn before the ground band trims their feet.
  const farJit = [fx.rand.range(-0.07, 0.07), fx.rand.range(-0.07, 0.07), fx.rand.range(-0.06, 0.06)];
  const farTraps = [
    { x: -0.79 * S0 + farJit[0]!, h: 0.68, flip: 1, lean: -0.04, off: 0.7 },
    { x: 0.80 * S0 + farJit[1]!, h: 0.60, flip: 0, lean: 0.05, off: 2.4 },
    { x: 0.36 * S0 + farJit[2]!, h: 0.46, flip: 1, lean: 0.02, off: 3.8 },
  ];
  const farBody = fx.recoloured('farTraps') ? 'secondary' : 'dark';
  for (const f of farTraps) {
    fx.shape(flytrap, {
      name: 'farTraps', space: 'ground', size, pos, glow: 0,
      color: farBody, color2: 'secondary', color3: 'accent',
      p: {
        ox: px(f.x), oy: py(0.02), h: f.h / S0, bend: (u: number) => f.lean + sway * 0.6 * wind(u, f.off),
        gape: gape * 0.92, fangs: Math.max(3, Math.round(fangs) - 1), tooth: tooth * 0.85, rim: 0.7, branch: 0, flip: f.flip,
      },
    });
  }
  // 4. Dark soil band with the sun's reflected path.
  fx.shape(duskGround, {
    name: 'soil', space: 'ground', size, pos, glow: 0,
    color: fx.recoloured('soil') ? 'secondary' : 'dark', color2: 'accent', color3: 'core',
    p: { hz: HZ, sunX: px(sunXw), ripple },
  });
  // 5. Solid reed spikes standing on the floor either side of the vista (fallback draws the same tufts flat).
  const reedRows = [
    { x: -1.85, away: -0.85, rx: 0.42, h: 0.62, turn: 0.4 + phase * 0.08, off: 0.6 },
    { x: 1.80, away: -0.92, rx: 0.40, h: 0.54, turn: 2.2 + phase * 0.08, off: 2.5 },
  ];
  const reedBody = fx.recoloured('reeds') ? 'secondary' : 'dark';
  for (const r of reedRows) {
    fx.mesh({
      name: 'reeds', geometry: 'spikes', count: 8, size: (u: number) => r.h * env(u), radius: (u: number) => r.rx * env(u),
      pos: [r.x, r.away, 0], rot: r.turn, tilt: (u: number) => 0.07 + 0.05 * motion * Math.sin(osc(u) + phase + r.off),
      variation: 0.42, color: reedBody, color2: 'accent', color3: 'primary', rim: 0.5, emissive: 0.16,
      fallback: {
        shape: reedPatch,
        spec: {
          space: 'ground', size, pos, glow: 0,
          color: reedBody, color2: 'accent', color3: 'primary',
          p: {
            cx: px(r.x), cy: py(r.away), rx: r.rx / S0, ry: r.rx / S0, h: r.h / S0, fan: 0.05,
            sway: (u: number) => 0.09 * motion * Math.sin(osc(u) + phase + r.off), turn: r.turn, count: 8,
          },
        },
      },
    });
  }
  // 6. Near flytrap silhouettes standing on the ground, the hero among them facing the sun.
  const nearJit = [fx.rand.range(-0.08, 0.08), fx.rand.range(-0.07, 0.07), fx.rand.range(-0.07, 0.07)];
  const nearTraps = [
    { x: -0.135 * S0 + nearJit[0]!, y: -0.10, h: 1.98, flip: 0, lean: 0.04, branch: 1, off: 0.0 },
    { x: -0.655 * S0 + nearJit[1]!, y: -0.06, h: 1.46, flip: 0, lean: 0.06, branch: 0, off: 2.1 },
    { x: 0.665 * S0 + nearJit[2]!, y: -0.08, h: 1.30, flip: 1, lean: -0.04, branch: 1, off: 4.0 },
  ];
  const nearCount = Math.max(1, Math.min(3, Math.round(traps)));
  const nearBody = fx.recoloured('flytraps') ? 'secondary' : 'dark';
  for (const t of nearTraps.slice(0, nearCount)) {
    fx.shape(flytrap, {
      name: 'flytraps', space: 'ground', size, pos, glow: 0,
      color: nearBody, color2: 'secondary', color3: 'accent',
      p: {
        ox: px(t.x), oy: py(t.y), h: t.h / S0, bend: (u: number) => t.lean + sway * wind(u, t.off),
        gape: (u: number) => gape * (0.9 + 0.1 * Math.sin(osc(u) * 0.5 + phase + t.off)), fangs: Math.round(fangs),
        tooth, rim: 0.95, branch: t.branch, flip: t.flip,
      },
    });
  }
  // 7. Glowing spores drifting above the floor in real 3D, rising on warm air.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), at: 0.15, emit: 2.5, life: [1.1, 1.7],
    from3d: { shape: 'box', at: [0, 1.0, 0], w: 4.4 * (span / 2.9), h: 1.7, d: 2.0 },
    speed: [0.03, 0.14], gravity: -0.22 * motion, drag: 0.7, dragZ: 0.8,
    flow: { strength: 0.07 * motion, z: 0.05 * motion, scale: 0.7, scroll: 0.4 * motion },
    size: [0.035, 0.075], sizeOver: (u: number) => Math.sin(Math.PI * u) ** 0.7,
    alphaOver: keys([0, 0], [0.15, 1], [0.75, 0.9], [1, 0]),
    color: ['primary', 'accent', 'core'], glow: 0.7,
    close: { size: keys([0, 1], [0.6, 0]) },
  });
  fx.sound('sweep', { at: 0.12, volume: 0.2, pitch: 0.6 });
  fx.sound('whoosh', { at: 1.15, volume: 0.15, pitch: 1.1 });
}

export default defineEffect({
  id: 'shadow.flytrap-violet-sunset',
  title: 'Flytrap silhouettes at violet sunset',
  category: 'shadow',
  kind: 'shadow',
  objects: ['sun', 'flytraps', 'farTraps'],
  use: 'Place on the ground at dusk to spread a violet sunset and the backlit silhouettes of flytraps across the floor.',
  find: {
    en: ['flytrap silhouettes against violet sunset', 'snap-trap plant silhouettes at dusk', 'backlit flytraps under purple sunset', 'carnivorous plant shadow play at sunset', 'violet dusk with open flytrap jaws'],
    zh: ['紫罗兰夕阳下的捕蝇草剪影', '逆光捕蝇草剪影', '黄昏紫色落日与捕蝇草', '紫色晚霞中的捕蝇草', '捕蝇草剪影'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: 4.8,
  center: [0, 1.0],
  extent: 3.0,
  extentMax: 3.8,
  params: {
    span: { default: 2.9, min: 2.35, max: 3.5, about: 'Half-width of the sunset scene in world units.' },
    sunSize: { default: 0.86, min: 0.6, max: 1.1, about: 'Radius of the setting sun in world units.' },
    descent: { default: 0.42, min: 0.12, max: 0.72, about: 'Distance the sun sinks toward and below the horizon.' },
    traps: { default: 3, min: 1, max: 3, about: 'Number of near flytrap silhouettes, 1 for the hero alone.' },
    sway: { default: 0.15, min: 0.05, max: 0.34, about: 'How far the stalks bend in the breeze.' },
    gape: { default: 0.62, min: 0.40, max: 0.86, about: 'Half opening angle of the jaws in radians.' },
    fangs: { default: 6, min: 3, max: 8, about: 'Fang teeth along each jaw.' },
    tooth: { default: 0.17, min: 0.08, max: 0.24, about: 'Length of each fang relative to the plant height.' },
    clouds: { default: 0.72, min: 0, max: 1, about: 'Coverage of the drifting cloud bars, 0 for a clear sky.' },
    glow: { default: 0.85, min: 0.35, max: 1.25, about: 'Strength of the glow around the sun and along the horizon.' },
    breeze: { default: 0.75, min: 0.25, max: 1.3, about: 'Speed of the cloud drift and of the swaying traps.' },
    motes: { default: 34, min: 12, max: 64, about: 'Spores drifting in the air above the scene.' },
  },
  variants: {
    emberDusk: {
      about: 'One giant trap bares eight long fangs against a swollen coral sun in a dusky plum sky.',
      colors: ['#ffb347', '#43205c', '#ff6a5c', '#fff0c4'],
      params: { sunSize: 1.06, descent: 0.62, traps: 1, gape: 0.84, fangs: 8, tooth: 0.2, sway: 0.2, clouds: 0.85, glow: 1.05, breeze: 0.55 },
      speed: 0.9,
    },
    blueHour: {
      about: 'A hushed blue twilight with a small pale sun, thin cloud and slowly closing jaws.',
      colors: ['#a8e0ff', '#1c2554', '#7f7bff', '#f0f7ff'],
      params: { sunSize: 0.64, descent: 0.26, traps: 2, gape: 0.42, fangs: 4, tooth: 0.11, sway: 0.07, clouds: 0.28, glow: 0.55, breeze: 0.32 },
      speed: 0.78,
    },
    brambleGrove: {
      about: 'Three tall traps lean and gnash eight fangs each as a huge sun drops among them in a gusty wind.',
      params: { sunSize: 1.1, descent: 0.7, traps: 3, gape: 0.86, fangs: 8, tooth: 0.22, sway: 0.3, clouds: 1, glow: 1.15, breeze: 1.3, span: 3.3 },
      speed: 1.15,
    },
    loneSpire: {
      about: 'A single straight trap with four short fangs beside a small low sun, the far plants and reeds left out.',
      parts: { farTraps: { off: true }, reeds: { off: true } },
      params: { sunSize: 0.66, descent: 0.2, traps: 1, gape: 0.52, fangs: 4, tooth: 0.12, sway: 0.08, clouds: 0.35, glow: 0.5, span: 2.5 },
      speed: 0.8,
    },
  },
  build(fx) { vista(fx, false); },
  reduced(fx) { vista(fx, true); },
});
