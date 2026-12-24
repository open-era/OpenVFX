import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { blueVault, silverBank, skyLights } from '../../shapes/ambient-pulsing-deep-blue-sky.ts';

type Knob = 'pulse' | 'beats' | 'reach' | 'horizon' | 'clouds' | 'stars' | 'drift';

function sky(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { pulse, beats, reach, horizon, clouds, stars, drift } = fx.p as Record<Knob, number>;
    const seed = fx.rand.next();
    const strength = Math.min(1.35, Math.sqrt(fx.intensity));
    const phase = (u: number) => calm ? 0.25 : u * Math.round(beats);
    const wave = (u: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * phase(u));
    const depth = Math.min(1, pulse * strength);
    const close = { alpha: keys([0, 1], [0.35, 0.77], [0.86, 0], [1, 0]) };
    const bands = fx.look.theme.pixel > 0 ? 10 : fx.look.solid > 0 ? 16 : 0;
    fx.post(blueVault, {
      name: 'sky', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: Math.min(1, 0.84 + 0.16 * strength), close,
      p: { phase, depth, reach, horizon, bands, seed, custom: fx.recoloured('sky') ? 1 : 0 },
    });
    fx.post(skyLights, {
      name: 'stars', color: fx.recoloured('stars', true) ? 'primary' : 'core', color2: 'primary',
      alpha: u => (0.85 - 0.18 * wave(u) * depth) * Math.min(1.1, strength), close,
      p: { seed, stars, horizon, phase, twinkle: calm ? 0 : 1 },
    });
    // The cloud rims catch the light just before it reaches the upper sky.
    fx.post(silverBank, {
      name: 'clouds', color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: u => 0.83 + 0.15 * wave(u) * depth, close,
      p: { seed, clouds, horizon, drift: calm ? 0 : drift, phase, depth, bands },
    });
    fx.sound('whoosh', { loop: true, volume: 0.08 + 0.05 * depth, pitch: 0.55 + 0.05 * beats });
  };
}

export default defineEffect({
  id: 'ambient.pulsing-deep-blue-sky',
  title: 'Pulsing deep blue sky',
  category: 'ambient', kind: 'sky', objects: [],
  use: 'Loop behind a night scene for a starry sky that brightens from the horizon and dims again; use deepBlue for a fixed cobalt palette.',
  find: {
    en: ['pulsing deep blue sky', 'breathing blue night sky', 'pulsating sky backdrop', 'rhythmic horizon glow', 'starry sky pulse'],
    zh: ['脉动的深蓝色天空', '呼吸般明暗变化的夜空', '蓝色星空背景', '天际线律动微光'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'loop', duration: 6, attack: 0.6, release: 0.9, extent: 5,
  params: {
    pulse: { default: 0.8, min: 0.25, max: 1, about: 'Contrast between the quiet sky and the crest of its pulse.' },
    beats: { default: 2, min: 1, max: 3, about: 'Whole light pulses in each six-second cycle, rounded to the nearest beat.' },
    reach: { default: 1.25, min: 0.65, max: 1.9, about: 'How far the horizon light climbs toward the zenith.' },
    horizon: { default: -0.83, min: -0.98, max: -0.4, about: 'Height of the light source relative to the screen centre.' },
    clouds: { default: 0.34, min: 0.15, max: 0.66, about: 'Height of the layered cloud banks along the lower edge.' },
    stars: { default: 0.54, min: 0.16, max: 0.93, about: 'Fraction of the open sky scattered with star points.' },
    drift: { default: 0.22, min: 0.06, max: 0.48, about: 'Distance the cloud banks sway over a light cycle.' },
  },
  variants: {
    deepBlue: { about: 'A long cobalt swell under sparse stars for a quiet ocean night.',
      colors: ['#268cff', '#213cc9', '#68dcff', '#eefbff'], params: { beats: 1, reach: 1.75, clouds: 0.2, stars: 0.32 } },
    polar: { about: 'A clear turquoise sky with a high arc of light and many stars for a cold summit.',
      colors: ['#20e6d2', '#3245ae', '#a2ffd7', '#f7ffff'], params: { horizon: -0.48, stars: 0.9, pulse: 0.48 }, parts: { clouds: { off: true } } },
    stormfront: { about: 'Rapid violet swells behind tall banks of cloud for approaching bad weather.',
      colors: ['#987aff', '#4b32ae', '#ff9edf'], params: { beats: 3, pulse: 1, clouds: 0.64, drift: 0.46, stars: 0.18 } },
    billowWaves: { about: 'Tall sea-blue billow clouds roll in slow waves under sparse stars for a ship deck at night.',
      colors: ['#4aa8ff', '#0e2a5c', '#8ff0d8', '#f2fff6'], params: { beats: 1, pulse: 1, reach: 1.9, horizon: -0.62, clouds: 0.66, stars: 0.16, drift: 0.48 } },
  },
  build: sky(false), reduced: sky(true),
});
