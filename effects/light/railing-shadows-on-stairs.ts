import { defineEffect, fade, type Fx } from '../../core/index.ts';
import { railingCast } from '../../shapes/railing-shadows-on-stairs.ts';

type Param = 'radius' | 'steps' | 'bars' | 'slant' | 'sway' | 'reach' | 'rail' | 'span' | 'pace';

function cast(fx: Fx<Param>, calm: boolean): void {
  const { radius, steps, bars, slant, sway, reach, rail, span, pace } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 };
  const cycles = calm ? 0 : Math.max(1, Math.round(pace));
  const shared = {
    steps, bars, slant, reach, rail, span,
    sway: sway * (calm ? 0.25 : 1),
    pace: cycles,
    calm: calm ? 1 : 0,
  };
  const layer = { space: 'ground' as const, size, dur: 6, glow: 0, close };
  fx.shape(railingCast, {
    ...layer, name: 'stairs', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...shared, pass: 0 },
  });
  fx.shape(railingCast, {
    ...layer, name: 'shadows',
    color: fx.recoloured('shadows') ? 'secondary' : 'dark', color2: 'primary', color3: 'accent',
    p: { ...shared, pass: 1 },
  });
  fx.shape(railingCast, {
    ...layer, name: 'railing', color: 'secondary', color2: 'primary', color3: 'core',
    p: { ...shared, pass: 2 },
  });
  fx.field({
    name: 'dust', sprite: 'mote', rate: 10 * fx.intensity, life: [1, 2], size: [0.045, 0.09],
    from3d: { shape: 'box', w: size * 0.8, h: size * 0.42, d: size * 0.34, at: [0, size * 0.1, 0] },
    speed: [0.03, 0.14], gravity: -0.14, gravityZ: 0.02, drag: 0.25,
    flow: { strength: 0.16, z: 0.18, scale: 0.55, scroll: 0.7 },
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.18, 0.32), glow: 0.8, close,
  });
  fx.sound('whoosh', { loop: true, pitch: 0.45, volume: 0.085 });
}

export default defineEffect({
  id: 'light.railing-shadows-on-stairs',
  title: 'Striped railing shadows on stairs',
  category: 'light',
  use: 'Centre on a stair flight to cast the slow striped shadow of its railing across the treads as the light swings.',
  find: {
    en: ['striped railing shadows on stairs', 'baluster shadows on steps', 'rail shadows across staircase', 'sunlit stair railing shade'],
    zh: ['楼梯上的栏杆条纹阴影', '阶梯栏杆投影', '楼梯栏杆的光影', '栏杆在台阶上的影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.6,
  extent: 2.2, extentMax: 3.2,
  kind: 'shadow', objects: ['stairs', 'railing'],
  params: {
    radius: { default: 2.6, min: 1.9, max: 3.4, about: 'Half-size of the stair flight in world units.' },
    steps: { default: 7, min: 4, max: 10, about: 'Number of steps in the flight.' },
    bars: { default: 7, min: 4, max: 11, about: 'Number of balusters and their shadow stripes.' },
    slant: { default: 0.52, min: 0.2, max: 0.95, about: 'Sideways lean of each baluster shadow across the treads.' },
    sway: { default: 0.11, min: 0.02, max: 0.2, about: 'How far the whole shadow slides as the light swings.' },
    reach: { default: 0.78, min: 0.5, max: 0.96, about: 'Share of the stair width the railing shadow reaches across.' },
    rail: { default: 0.055, min: 0.025, max: 0.1, about: 'Half-width of the handrail shadow band.' },
    span: { default: 0.82, min: 0.62, max: 0.92, about: 'Half-width of the flight at its foot relative to the frame.' },
    pace: { default: 1, min: 1, max: 3, about: 'How many slow light swings happen in each loop.' },
  },
  variants: {
    lowSun: {
      about: 'Tall thin balusters stretch long golden stripes far across warm steps under a low sun.',
      colors: ['#ffcf7a', '#7a3b1f', '#ffe9b5', '#fff6dc'],
      params: { slant: 0.9, sway: 0.19, reach: 0.95, bars: 10, rail: 0.085, steps: 8 }, speed: 0.8,
    },
    lampPost: {
      about: 'A nearby lamp throws short dense bars across a narrow cool flight at dusk.',
      colors: ['#8fb6e8', '#22305e', '#cfe8ff', '#f4fbff'],
      params: { bars: 5, slant: 0.28, sway: 0.05, reach: 0.55, rail: 0.045, span: 0.68, steps: 6, pace: 2 },
    },
    bareStairs: {
      about: 'The railing itself is gone, leaving only its striped shadow across violet treads.',
      colors: ['#b7a8ff', '#3a2a6e', '#e6dcff', '#fbf8ff'],
      params: { bars: 9, slant: 0.64, sway: 0.14, steps: 9, rail: 0.04 }, parts: { railing: { off: true } },
    },
    veranda: {
      about: 'Broad afternoon bars slide across wide teal steps with quickening swings.',
      colors: ['#8fe0cf', '#1f5a57', '#d6fff4', '#f4fffb'],
      params: { span: 0.9, steps: 5, bars: 6, slant: 0.4, sway: 0.08, rail: 0.07, pace: 2 }, speed: 1.25,
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
