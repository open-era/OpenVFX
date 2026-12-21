import { TAU, clamp01, defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassDisc, pigmentSwirl, pulseHalo, pulseRings } from '../../shapes/pigment-under-glass.ts';

type Controls = 'radius' | 'pulseRate' | 'pulseDepth' | 'swirl' | 'bands' | 'glints' | 'motes' | 'rimWidth' | 'sheen';

/** Shared builder so the full and reduced-motion plays keep the same parts, framing and sound. */
function makeBuilder(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, pulseRate, pulseDepth, swirl, bands, glints, motes, rimWidth, sheen } = fx.p as Record<Controls, number>;
    const R = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.next();
    const pulseCount = Math.max(1, Math.round(pulseRate));
    const glintCount = Math.max(1, Math.round(glints));
    const moteCount = Math.max(1, Math.round(motes));
    const travel = calm ? 0 : 1;
    const close = { size: (u: number) => Math.max(0, 1 - u / 0.82) ** 2 };
    const beatAt = (u: number): number => clamp01(pulseDepth) * (0.5 + 0.5 * Math.sin(TAU * u + phase * TAU));

    // 1. Soft (or flat) pool of light around the glass that breathes with the pulse.
    fx.shape(pulseHalo, {
      name: 'halo', size: R * 1.5, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0 : 0.72, close,
      p: { radius: 0.82, glass: 0.6, beat: beatAt },
    });

    // 2. The layer of pigment itself: slow marbled currents folding under the glass, brightening on each beat.
    fx.shape(pigmentSwirl, {
      name: 'pigment', size: R, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0.05 : 0.35, close,
      p: { phase, curl: swirl * (calm ? 0.5 : 1), bands, beat: clamp01(pulseDepth), motion: calm ? 0 : 1 },
    });

    // 3. Pulse rings rippling outward through the pigment from the middle of the pool.
    fx.shape(pulseRings, {
      name: 'pulse', size: R, color: 'core', color2: 'accent', color3: 'primary',
      glow: flat ? 0 : 0.85, close,
      p: { phase, count: pulseCount, width: 0.055, depth: pulseDepth, reach: 0.86, travel, wobble: 0.6 + 0.4 * swirl },
    });

    // 4. Pigment flecks drifting in slow circles beneath the surface.
    if (moteCount > 0) {
      fx.sprites({
        name: 'motes', sprite: 'mote', rate: moteCount * fx.intensity, life: 1,
        from: { shape: 'disc', r: R * 0.62 }, speed: 0, orbit: [0.6, 1.5],
        size: [0.032 * R, 0.062 * R], color: ['accent', 'primary', 'secondary'],
        glow: 0.55, alphaOver: fade(0.2, 0.35), close,
      });
    }

    // 5. The glass slab over the pigment: thick rim, crescent highlights, oval glint and a sheen that slides across.
    fx.shape(glassDisc, {
      name: 'glass', size: R, color: 'core', color2: 'primary', color3: 'secondary',
      glow: flat ? 0 : 0.5, close,
      p: { phase, rim: rimWidth, sheen, sweep: calm ? 0 : 1 },
    });

    // 6. Small glints twinkling on the glass surface.
    if (glintCount > 0) {
      fx.sprites({
        name: 'glints', sprite: 'flare', rate: glintCount * 2.4 * fx.intensity, life: [0.3, 0.5],
        from: { shape: 'disc', r: R * 0.72 }, speed: 0,
        size: [0.035 * R, 0.075 * R], sizeOver: (u) => Math.sin(Math.PI * u),
        color: ['core', 'accent', 'primary'], glow: 0.9,
        alphaOver: (u) => Math.sin(Math.PI * u) ** 0.8, close,
      });
    }

    fx.sound('hum', { loop: true, pitch: 1.08 + 0.06 * pulseCount, volume: 0.3 + 0.08 * pulseDepth });
  };
}

export default defineEffect({
  id: 'ambient.pigment-under-glass',
  title: 'Pulsing pigment under glass',
  category: 'ambient',
  use: 'Place on a round glass display, paperweight or specimen lens where a layer of coloured pigment beneath the surface curls and pulses with light.',
  find: {
    en: ['pulsing pigment under glass', 'pigment beneath glass', 'coloured ink under glass', 'glowing glass puck', 'swirling dye under a lens', 'glass paperweight glow'],
    zh: ['玻璃下的脉动颜料', '玻璃下的彩色颜料', '玻璃镜片下的墨色', '脉动染料', '玻璃镇纸荧光'],
  },
  events: ['ambient.fireflies', 'ui.target'],
  timing: 'loop',
  duration: 2,
  release: 0.52,
  extent: 1.9,
  extentMax: 2.75,
  elemental: true,
  kind: 'vortex',
  objects: ['glass'],
  params: {
    radius: { default: 1.5, min: 1, max: 2.2, about: 'Half-size of the glass slab and the pool of pigment beneath it.' },
    pulseRate: { default: 2, min: 1, max: 4, about: 'Pulse rings sent out from the middle each loop; rounded to a whole number.' },
    pulseDepth: { default: 0.8, min: 0.3, max: 1, about: 'Strength, thickness and glow of each pulse; 0.3 for faint pulses.' },
    swirl: { default: 0.65, min: 0.15, max: 1.3, about: 'How tightly the pigment currents fold and curl through each other.' },
    bands: { default: 2.8, min: 1.2, max: 5, about: 'Number of pigment folds rippling out from the middle of the pool each loop.' },
    glints: { default: 6, min: 2, max: 14, about: 'Glass glints twinkling over the surface; rounded to a whole number.' },
    motes: { default: 10, min: 3, max: 24, about: 'Pigment flecks drifting in slow circles beneath the glass; rounded to a whole number.' },
    rimWidth: { default: 0.1, min: 0.06, max: 0.16, about: 'Thickness of the glass rim around the pool, as a share of the glass half-size.' },
    sheen: { default: 0.8, min: 0.15, max: 1, about: 'How strong the highlights and sliding sheen are on the glass; 0.15 for a bare rim.' },
  },
  variants: {
    toxic: {
      about: 'Acid lime-green pigment with fast bright pulses and many glass sparkles, for a poison brew or an alchemical display.',
      colors: ['#6dff3a', '#147a46', '#d9ff6b', '#f4ffe1'],
      params: { pulseRate: 3, pulseDepth: 1, swirl: 0.95, bands: 3.6, glints: 11, motes: 16 }, speed: 1.25,
    },
    roseGlass: {
      about: 'Dusty rose pigment swirling in broad slow folds under a strong glass sheen, with only a few sparkles.',
      colors: ['#ff5a8a', '#7c224e', '#ffd6e2', '#fff2f6'],
      params: { pulseRate: 1, pulseDepth: 0.55, swirl: 0.42, bands: 1.8, glints: 3, motes: 5, sheen: 1 }, speed: 0.75,
    },
    inkwell: {
      about: 'Deep indigo ink in a small heavy glass puck, pulsing slowly with thick folds, few flecks and almost no sparkle.',
      colors: ['#4a6cff', '#0d1646', '#9fb8ff', '#e9f0ff'],
      params: { radius: 1.1, pulseRate: 1, pulseDepth: 0.6, swirl: 1.2, bands: 4.2, glints: 2, motes: 4, sheen: 0.45 }, speed: 0.8,
    },
    mini: {
      about: 'A small quick ice-blue glass puck with fast tight pulses and a handful of flecks and sparkles for a busy scene.',
      colors: ['#3fd6ff', '#1a3c84', '#c2f0ff'],
      params: { radius: 1, pulseRate: 3, pulseDepth: 0.75, glints: 4, motes: 5, bands: 2.2 }, speed: 1.5,
    },
    syrupUnderIce: {
      about: 'Amber and honey syrup pooling in broad slow folds beneath pale icy glass with barely a pulse, for a frozen-sweet or dessert display.',
      colors: { primary: '#cc6614', secondary: '#331004', accent: '#ffd166', core: '#fff3da' },
      parts: {
        pulse: { off: true },
        halo: { colors: { primary: '#bfe8ff', secondary: '#4f8fc4', accent: '#eef9ff' } },
        glass: { colors: { core: '#eef9ff', primary: '#a6daf5', secondary: '#3f7fa8' } },
      },
      params: { radius: 1.6, pulseRate: 1, pulseDepth: 0.3, swirl: 1, bands: 1.2, glints: 4, motes: 6, rimWidth: 0.14, sheen: 1 },
      speed: 0.65,
    },
    backglassArt: {
      about: 'A broad, vivid red-and-gold painted swirl pulsing slowly in bright wide folds under a large clear glass lens, for colourful arcade or pinball backglass artwork.',
      colors: ['#ff3b6b', '#212a86', '#ffc21a', '#fffbea'],
      params: { radius: 1.9, pulseRate: 1, pulseDepth: 0.8, swirl: 0.32, bands: 1.6, glints: 2, motes: 5, rimWidth: 0.12, sheen: 0.6 },
      speed: 0.55,
    },
  },
  build: makeBuilder(false),
  reduced: makeBuilder(true),
});
