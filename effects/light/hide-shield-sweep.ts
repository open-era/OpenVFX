import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { hideGlint, hideShield, hideSweep } from '../../shapes/hide-shield-sweep.ts';

type Controls = 'radius' | 'bandWidth' | 'slant' | 'travel' | 'echo' | 'grain' | 'stitches' | 'boss' | 'motes';

// The shield silhouette fills 0.8 of its quad's half-size, leaving the margin for soft glow.
const RSH = 0.8;

function paint(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const { radius, bandWidth, slant, travel, echo, grain, stitches, boss, motes } = p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, Math.PI * 2);
  const dur = fx.duration;
  const quad = (radius * k) / RSH;
  // One shared envelope keeps the shield and every light layer aligned; flat themes shrink the composite,
  // soft themes fade it, and both are gone before the play ends.
  const env = keys([0, 0], [0.06, 1], [0.88, 1], [0.97, 0], [1, 0]);
  const size: Curve = (u) => quad * (flat ? env(u) : 1);
  const alpha: Curve = flat ? 1 : env;
  const span = 1.15 + travel;
  const center = (u: number): number => {
    if (calm) return -0.24 + 0.48 * ease.smooth(u);
    return -span + 2 * span * ease.inOut(u);
  };
  const solid = flat ? 1 : 0;

  // ---- The hide shield itself: pebbled face, fold creases, laced rim and domed boss.
  fx.shape(hideShield, {
    name: 'shield', dur, size, alpha, rot: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { grain, stitches: Math.round(stitches), boss, phase },
  });

  // ---- The band of light moving across the face and rim, broken by the pebble grain.
  fx.shape(hideSweep, {
    name: 'sheen', dur, size, alpha,
    color: 'accent', color2: 'primary', color3: 'core', glow: flat ? 0 : 0.85,
    p: { center, width: bandWidth, slant, echo, grain, solid, phase },
  });

  // ---- Hot catch-lights: stars on the pebbles and a sliver on the rim, travelling with the band.
  fx.shape(hideGlint, {
    name: 'glints', dur, size, alpha,
    color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.9,
    p: { center, width: bandWidth, slant, grain, solid, phase },
  });

  // ---- Dust motes lifted off the hide in the light, buoyant under real gravity.
  if (motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', count: Math.round(motes) * fx.intensity,
      emit: dur * 0.55, life: [0.35, 0.65],
      from: { shape: 'disc', r: radius * 0.72 * k },
      dir: Math.PI / 2, spread: calm ? 1.6 : 2.4,
      speed: calm ? [0.05, 0.18] : [0.10, 0.38],
      gravity: -0.22, drag: 0.9,
      size: [0.052, 0.086], sizeOver: fade(0.2, 0.45),
      alphaOver: fade(0.15, 0.4), color: ['core', 'accent', 'primary'], glow: flat ? 0 : 1,
    });
  }

  fx.sound('sweep', { at: 0.04, volume: 0.32 });
  fx.sound('shimmer', { at: dur * 0.42, volume: 0.18, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.hide-shield-sweep',
  title: 'Light sweep across a hide shield',
  category: 'light',
  use: 'Play over a round hide shield when it is raised or takes a hit, sliding a band of light across its pebbled surface.',
  find: {
    en: [
      'moving light across hide shield',
      'light sweeping across a hide shield',
      'warm glint sliding over rawhide shield',
      'sheen travelling over a leather shield face',
      'gleam moving across a round hide shield',
    ],
    zh: ['移动的光扫过兽皮盾', '光线滑过兽皮盾面', '兽皮盾上的流动光泽', '皮革盾牌扫光'],
  },
  events: ['shield.hit', 'hit.blocked'],
  timing: 'once',
  duration: 1.8,
  extent: 1.65,
  extentMax: 2.2,
  kind: 'sweep',
  objects: ['shield'],
  elemental: true,
  params: {
    radius: { default: 1.5, min: 1.05, max: 2, about: 'Half-size of the hide shield in world units.' },
    bandWidth: { default: 0.25, min: 0.12, max: 0.42, about: 'Half-width of the moving light band as a share of the shield radius.' },
    slant: { default: 0.42, min: -0.7, max: 0.7, about: 'Slant of the moving light band in radians.' },
    travel: { default: 0.55, min: 0.15, max: 1.4, about: 'How far past the shield edge the band starts and finishes; lower crosses the shield more slowly.' },
    echo: { default: 0.55, min: 0, max: 1, about: 'Strength of a trailing second light band behind the main one; 0 for none.' },
    grain: { default: 22, min: 10, max: 36, about: 'Pebble grain of the hide across the shield face.' },
    stitches: { default: 18, min: 8, max: 28, about: 'Lacing stitches around the rawhide rim, rounded to a whole number.' },
    boss: { default: 0.24, min: 0.12, max: 0.34, about: 'Size of the central domed boss as a share of the shield radius.' },
    motes: { default: 12, min: 0, max: 28, about: 'Dust motes lifting off the hide in the light; 0 for none.' },
  },
  variants: {
    moonlit: {
      about: 'A narrow cool-blue band slides slowly across a dark hide shield with a faint trailing edge.',
      colors: ['#9fc9ff', '#2f3c72', '#7fd4ff', '#ffffff'],
      params: { bandWidth: 0.16, slant: -0.32, travel: 0.8, echo: 0.35, motes: 7, grain: 17 },
      speed: 0.85,
    },
    sunStruck: {
      about: 'A broad golden band races across the hide with a strong echo and a swarm of sunlit motes.',
      colors: ['#ffb347', '#6b2f1c', '#ffd978', '#fff8dd'],
      params: { bandWidth: 0.42, slant: 0.64, travel: 0.35, echo: 0.95, motes: 26, boss: 0.3, grain: 30 },
      speed: 1.15,
    },
    bareSweep: {
      about: 'The moving bands and dust motes alone, for laying over a shield the game already draws.',
      parts: { shield: { off: true } },
      params: { echo: 0.85, bandWidth: 0.35, motes: 18, travel: 0.45 },
    },
    heavyBoss: {
      about: 'A large coarse-grained shield with a big boss and sparse thick stitching under a quick narrow band.',
      colors: ['#c9b07c', '#3d2c1e', '#f2d58a', '#fff6dc'],
      params: { radius: 1.95, boss: 0.33, stitches: 9, grain: 11, bandWidth: 0.2, travel: 0.25, echo: 0.3, motes: 5 },
      speed: 0.9,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
