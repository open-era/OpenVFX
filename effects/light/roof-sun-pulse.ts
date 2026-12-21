import { defineEffect, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { foldedRoof, roofFlare, seamLight } from '../../shapes/light-roof-sun-pulse.ts';

type Controls = 'radius' | 'pitch' | 'bays' | 'spread' | 'depth' | 'reach' | 'waist' | 'crest' | 'cross';

function reflection(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, pitch, bays, spread, depth, reach, waist, crest, cross } = fx.p as Record<Controls, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const focus = fx.rand.range(-0.11, 0.085);
    const lean = fx.rand.range(-0.065, 0.065);
    const flat = fx.look.solid > 0;
    const pulse = (u: number) => {
      const wave = 0.5 - 0.5 * Math.cos(TAU * u);
      return calm ? 0.49 + 0.12 * wave : wave ** crest;
    };
    const close = { size: (u: number) => Math.max(0, 1 - u / 0.68) ** 2 };
    const spot: [number, number] = [size * focus, size * focus * 0.19];
    const pinClose = { size: (u: number) => Math.max(0, 1 - u / 0.43) ** 2 };
    const folds = Math.round(bays);
    fx.shape(foldedRoof, {
      name: 'roof', size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { pitch, bays: folds }, glow: 0, close,
    });
    // The cap catches light before the pin flares. Long returns on the folds linger behind it.
    fx.shape(seamLight, {
      name: 'reflections', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.52, close,
      p: { pitch, bays: folds, focus, spread: u => spread * (0.46 + 0.54 * pulse(u + 0.045)),
        depth: u => depth * (0.3 + 0.7 * pulse(u - 0.068)) },
    });
    fx.shape(roofFlare, {
      name: 'glare', pos: spot, size: u => size * reach * (0.28 + 0.72 * pulse(u)),
      rot: u => 0.29 + lean + 0.12 * pulse(u), color: 'accent', color2: 'primary', color3: 'core',
      glow: flat ? 0 : 0.78, p: { waist: waist * (flat ? 1.35 : 1.18), cross }, close: pinClose,
    });
    fx.shape(disc, {
      name: 'sunspot', pos: spot, size: u => size * waist * (1.06 + 0.9 * pulse(u + 0.025)),
      color: 'core', color2: 'accent', glow: flat ? 0 : 0.9, p: { radius: 0.48, bloom: 0.68, hole: -0.25 }, close: pinClose,
    });
    fx.sound('sparkle', { at: 0.83, volume: 0.12, pitch: 1.18 });
  };
}

export default defineEffect({
  id: 'light.roof-sun-pulse', title: 'Pulsing sun glare on a roof', category: 'light',
  kind: 'glow', objects: ['roof'],
  use: 'Place at the midpoint of a metal roof ridge for a repeating glint of sunlight that spills down the seams.',
  find: {
    en: ['pulsing sun glare on roof', 'rooftop sun glint', 'sunlight flashing on a tin roof', 'pulsating roof ridge reflection', 'sun flare on metal roofing'],
    zh: ['屋顶阳光脉动眩光', '屋脊反光', '铁皮屋顶闪光', '屋顶日光闪烁'],
  },
  events: ['objective'], timing: 'loop', duration: 2, release: 0.5, elemental: true,
  extent: 2, extentMax: 3.6,
  params: {
    radius: { default: 2, min: 1.4, max: 2.7, about: 'Half size of the roof and reflected light in scene units.' },
    pitch: { default: 0.56, min: 0.41, max: 0.74, about: 'Drop from ridge to eave as a fraction of the radius.' },
    bays: { default: 8, min: 5, max: 12, about: 'Number of standing-seam panels across the slope.' },
    spread: { default: 0.37, min: 0.22, max: 0.47, about: 'How far the reflected ribbon opens along the ridge.' },
    depth: { default: 0.72, min: 0.38, max: 0.93, about: 'Share of the slope reached by the longest reflection.' },
    reach: { default: 0.81, min: 0.63, max: 0.95, about: 'Radius of the longest diffraction ray relative to the roof.' },
    waist: { default: 0.073, min: 0.055, max: 0.095, about: 'Thickness of the pin of sunlight and its rays.' },
    crest: { default: 1.85, min: 0.74, max: 3.6, about: 'Higher values make the glare peak more briefly each cycle.' },
    cross: { default: 0.74, min: 0.44, max: 0.93, about: 'Length of the upright rays relative to the main streak.' },
  },
  variants: {
    copper: { about: 'Late sun pools slowly over broad copper panels.', colors: ['#ee9142', '#84403c', '#ffcf72', '#fff9cd'], speed: 0.68, params: { bays: 5, crest: 0.78, waist: 0.092, pitch: 0.66 } },
    winter: { about: 'A fine icy glint blinks on a steep snow-bright roof.', colors: ['#83ccff', '#394777', '#c5f9ff'], speed: 1.32, params: { pitch: 0.74, bays: 11, crest: 3.4, waist: 0.055, cross: 0.9 } },
    lowSun: { about: 'Long rays skim a shallow warehouse roof and catch only the tops of its seams.', params: { reach: 0.95, cross: 0.44, pitch: 0.41, depth: 0.39, spread: 0.46, bays: 10 }, speed: 0.86 },
  },
  build: reflection(false), reduced: reflection(true),
});
