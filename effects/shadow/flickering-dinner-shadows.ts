import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  candleBody, candleFlame, dinnerCloth, dinnerCutlery, dinnerGlass, dinnerLamplight, dinnerPlate, dinnerRunner, dinnerShadows,
} from '../../shapes/flickering-dinner-shadows.ts';

type Params =
  | 'flicker' | 'flickers' | 'shadowLength' | 'softness' | 'opacity'
  | 'sway' | 'flameSize' | 'lamplight' | 'motes' | 'sputter';

/** Two seconds: a whole number of drawings at 12 and 15 per second, so the loop closes in every stepped theme. */
const PERIOD = 2;

// Where the table setting stands on the cloth (shared with the shapes' GLSL layout).
const CANDLE_AT: readonly [number, number] = [0, 0.05];
const CANDLE_H = 0.9;
const FLAME_Y = 1.43;
const GLASS_H = 0.58;
const GLASSES: readonly (readonly [number, number])[] = [[-0.95, 0.3], [0.95, 0.3]];

/** Both versions share one builder; `calm` is the reduced-motion one, where the flame barely breathes and shadows drift gently. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { flicker, flickers, shadowLength, softness, opacity, sway, flameSize, lamplight, motes, sputter } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const beats = Math.max(1, Math.round(flickers));
  const p1 = fx.rand.range(0, TAU);
  const p2 = fx.rand.range(0, TAU);
  const p3 = fx.rand.range(0, TAU);
  const p4 = fx.rand.range(0, TAU);
  const p5 = fx.rand.range(0, TAU);
  const motion = calm ? 0.16 : 1;

  // The candle's brightness 0..1 over the loop: an irregular periodic flicker of `beats` dips, seamless at the seam.
  const power = (u: number): number => {
    if (calm) return clamp01(1 - flicker * 0.1 * (0.5 + 0.5 * Math.sin(TAU * u + p1)));
    const a = TAU * beats * u + p1;
    const b = TAU * (2 * beats + 1) * u + p2;
    const d1 = Math.pow(Math.max(0, Math.sin(a + 0.85 * Math.sin(2 * a))), 3);
    const d2 = Math.pow(Math.max(0, Math.sin(b)), 6);
    return clamp01(1 - flicker * Math.min(1, 0.74 * d1 + 0.52 * d2));
  };
  // The draught's swing -1..1: the flame leans and every cast shadow bends the other way.
  const swing = (u: number): number => (calm ? Math.sin(TAU * u + p3) : 0.72 * Math.sin(TAU * u + p3) + 0.28 * Math.sin(TAU * 2 * u + p4));
  // Shadow reach: the long tumbler shadows pull in when the flame stands tall and stretch as it gutters low.
  const reach = (u: number): number => 0.88 * shadowLength * (calm ? 0.9 + 0.16 * (1 - power(u)) : 0.62 + 0.55 * (1 - power(u)));
  const leanOf = (u: number): number => swing(u) * sway * 1.05 * (calm ? 0.2 : 1);
  const shiftOf = (u: number): number => -swing(u) * sway * (calm ? 0.15 : 1);
  const flameY = CANDLE_AT[1] + 0.86 * k + 0.64 * 0.85 * flameSize * k;
  const flamePos = (u: number): [number, number] => [CANDLE_AT[0], flameY + 0.02 * k * (power(u) - 1)];
  const flameHalf = 0.85 * flameSize * k;

  // ---- the woven tablecloth, lit from the candle at its centre
  fx.shape(dinnerCloth, {
    name: 'tablecloth', space: 'ground', pos: [0, 0], size: [2.5, 1.3],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { power, warm: lamplight, flat },
  });

  // ---- the woven runner laid down the middle of the cloth under the candle
  fx.shape(dinnerRunner, {
    name: 'tablecloth', space: 'ground', pos: [0, 0.28], size: [2.32, 0.34],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { power, flat },
  });

  // ---- the warm pool of lamplight on the cloth (soft themes add the wash; flat themes carry it in the cloth)
  if (!flat) {
    fx.shape(dinnerLamplight, {
      name: 'flame', space: 'ground', pos: [0, 0.05], size: [1.95, 1.95],
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.75,
      p: { power, strength: lamplight, flat },
    });
  }

  // ---- the cast shadows of the tumblers, plates and cutlery shifting across the cloth
  const recolShadow = fx.recoloured('shadows');
  fx.shape(dinnerShadows, {
    name: 'shadows', space: 'ground', pos: [0, 0], size: [2.5, 1.3],
    color: recolShadow ? 'secondary' : 'dark', color2: recolShadow ? 'primary' : 'dark', color3: 'accent', glow: 0,
    p: {
      power,
      len: (u: number) => reach(u) / 0.88,
      swing: shiftOf,
      blur: (u: number) => softness * (0.8 + 1.5 * (1 - power(u))),
      strength: (u: number) => opacity * (0.72 + 0.28 * power(u)),
      offset: (u: number) => 0.11 * (0.55 + 0.75 * (1 - power(u))) * (0.7 + 0.3 * shadowLength),
      flat,
    },
  });

  // ---- the plates and the candle dish lying on the cloth
  fx.shape(dinnerPlate, {
    name: 'tableware', space: 'ground', pos: [0, 0], size: [2.5, 1.3],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0,
    p: { power, flat },
  });

  // ---- the forks and knives beside the plates
  fx.shape(dinnerCutlery, {
    name: 'tableware', space: 'ground', pos: [0, 0], size: [2.5, 1.3],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0,
    p: { power, flat },
  });

  // ---- the candle: a solid column in three.js, its upright silhouette in flat hosts
  fx.mesh({
    name: 'candle', geometry: 'column', size: CANDLE_H * k, pos: [CANDLE_AT[0], CANDLE_AT[1], 0],
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.1,
    fallback: {
      shape: candleBody,
      spec: {
        pos: [CANDLE_AT[0], CANDLE_AT[1] + 0.48 * k], size: [0.27 * k, 0.48 * k],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
        p: { power, flat },
      },
    },
  });

  // ---- two tumblers standing on the cloth, solid columns in three.js and upright silhouettes in flat hosts
  for (let i = 0; i < GLASSES.length; i += 1) {
    const g = GLASSES[i] as readonly [number, number];
    fx.mesh({
      name: 'glasses', geometry: 'column', size: GLASS_H * k, pos: [g[0], g[1], 0],
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.05,
      fallback: {
        shape: dinnerGlass,
        spec: {
          pos: [g[0], g[1] + 0.29 * k], size: [0.18 * k, 0.29 * k],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
          p: { power, flat, side: g[0] < 0 ? -1 : 1 },
        },
      },
    });
  }

  // ---- the candle flame, with its hot core and soft halo, leaning with the draught
  fx.shape(candleFlame, {
    name: 'flame', pos: flamePos, size: [flameHalf, flameHalf],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.9,
    p: { power, lean: leanOf, flat, phase: p5 },
  });

  // ---- the point light of the candle, lighting the solid candle and tumblers in three.js hosts
  fx.light({
    name: 'flame', pos: [CANDLE_AT[0], flameY], color: 'accent',
    intensity: (u: number) => (0.5 + 0.6 * power(u)) * 1.1 * (calm ? 0.8 : 1), radius: 3.2 * k,
  });

  // ---- dust motes drifting through the lamplight, filled as a 3D volume around the table
  if (motes > 0) {
    const drift = calm ? 0.3 : 1;
    fx.field({
      name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.5, 1],
      from: { shape: 'box', w: 2.9 * k, h: 1.5 * k, at: [0, 0.95 * k] },
      from3d: { shape: 'box', w: 2.9 * k, h: 1.5 * k, d: 1.7 * k, at: [0, 0.95 * k, 0] },
      speed: [0.03 * k * drift, 0.16 * k * drift], gravity: -0.08 * k, gravityZ: 0, drag: 0.5, dragZ: 0.5,
      size: [0.045 * k, 0.09 * k], color: ['core', 'primary', 'secondary'], alphaOver: fade(0.15, 0.45), glow: 0.9,
      flow: { strength: 0.1 * k * drift, scale: 0.8 * k, scroll: 0.5 * drift, z: 0.05 * drift },
    });
  }

  // ---- tiny ember flecks spitting off the wick, filled in 3D around the flame tip
  if (sputter > 0) {
    const kick = calm ? 0.35 : 1;
    fx.field({
      name: 'flame', sprite: 'spark', rate: sputter * fx.intensity, life: [0.25, 0.5],
      from: { shape: 'disc', r: 0.05 * k, at: [CANDLE_AT[0], flameY + 0.22 * k] },
      from3d: { shape: 'sphere', r: 0.05 * k, at: [CANDLE_AT[0], flameY + 0.18 * k, 0] },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.35 * k * kick, 0.95 * k * kick], gravity: 0.9 * k, drag: 1.6,
      size: [0.035 * k, 0.06 * k], aspect: [1.8, 2.8], color: ['core', 'primary', 'secondary'],
      alphaOver: fade(0.05, 0.35), glow: 1,
    });
  }

  // A soft crackle of the candle burning down the dinner.
  fx.sound('fire', { loop: true, volume: 0.14 * (calm ? 0.75 : 1), pitch: 1.25 });
}

export default defineEffect({
  id: 'shadow.flickering-dinner-shadows',
  title: 'Flickering dinner shadows',
  category: 'shadow',
  use: 'Place on a dinner table set with a candle: the flickering candlelight throws the shifting shadows of the plates, tumblers and cutlery across the tablecloth.',
  find: {
    en: ['flickering lamplight shifting dinner shadows', 'candlelit dinner table', 'moving dinner table shadows', 'flickering candle shadow', 'table setting candlelight', 'shifting tableware shadows'],
    zh: ['闪烁烛光下的晚餐影子', '移动的餐桌阴影', '烛光晚餐投影', '烛台餐具影子', '闪烁灯光晚餐'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 2.5,
  center: [0, 0.525],
  kind: 'shadow',
  objects: ['tablecloth', 'tableware', 'glasses', 'candle'],
  params: {
    flicker: { default: 0.78, min: 0.2, max: 1, about: 'How deeply the candlelight dips and gutters; deeper dips dim the flame more and stretch and soften the shadows further.' },
    flickers: { default: 4, min: 2, max: 6, about: 'Flicker dips in each two-second cycle. Rounded to a whole number.' },
    shadowLength: { default: 1, min: 0.6, max: 1.35, about: 'Reach of the long shadows the tumblers throw across the cloth; larger stretches them further.' },
    softness: { default: 0.08, min: 0.035, max: 0.16, about: 'Spread of the penumbra around the cast shadows; larger blurs their edges.' },
    opacity: { default: 0.85, min: 0.5, max: 0.98, about: 'Darkness of the cast shadows on the cloth.' },
    sway: { default: 0.24, min: 0.05, max: 0.45, about: 'How far the flame leans and its shadows swing across the cloth, in units.' },
    flameSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the candle flame and its halo.' },
    lamplight: { default: 1, min: 0.4, max: 1.3, about: 'Strength of the warm pool of lamplight on the cloth.' },
    motes: { default: 16, min: 0, max: 36, about: 'Dust motes drifting through the lamplight each second; 0 for none.' },
    sputter: { default: 5, min: 0, max: 14, about: 'Ember flecks spitting off the wick each second; 0 for none.' },
  },
  variants: {
    candlelight: {
      about: 'A warm amber candle throws long restless shadows while the flame leans in a draught.',
      colors: ['#ffb347', '#7a3b2a', '#ff7b3d', '#fff1c9'],
      params: { flicker: 0.95, flickers: 6, sway: 0.32, shadowLength: 1.1, softness: 0.07 },
    },
    midnight: {
      about: 'A cool blue night light casts short steady shadows over a quiet table.',
      colors: ['#9fc4ff', '#3a3f7a', '#dfefff', '#f4fbff'],
      params: { flicker: 0.42, flickers: 3, sway: 0.1, shadowLength: 0.72, softness: 0.055, flameSize: 0.82, motes: 28 },
    },
    feast: {
      about: 'A great feast lit by a tall, wildly guttering flame that throws broad soft shadows to the cloth edges.',
      params: { flicker: 0.9, flickers: 5, shadowLength: 1.35, softness: 0.14, opacity: 0.95, sway: 0.42, flameSize: 1.35, lamplight: 1.25, sputter: 12 },
    },
    twilight: {
      about: 'Dim dusk lamplight: a small flame in a dark, dusty room with drifting motes and almost no embers.',
      colors: ['#c96f8a', '#35244a', '#f0a35e', '#ffe6cf'],
      params: { flicker: 0.6, flickers: 4, sway: 0.16, flameSize: 0.78, lamplight: 0.62, motes: 34, sputter: 0, softness: 0.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
