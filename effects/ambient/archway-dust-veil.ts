import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'span' | 'rise' | 'drop' | 'density' | 'billow' | 'grain' | 'release' | 'drift';

function shed(fx: Fx<Params>, calm: boolean): void {
  const { span, rise, drop, density, billow, grain, release, drift } = fx.p;
  const flat = fx.look.solid > 0;
  const volume = density * fx.intensity;
  const dustSize = billow * (flat ? 0.39 : 1.15) * (calm ? 1.13 : 1);
  const gritSize = grain * (flat ? 0.83 : 1.42);
  const breeze = drift * (calm ? 0.15 : 1);
  const swell = keys([0, 0], [0.11, 0.57], [0.43, 1], [0.7, 0.86], [1, 0]);
  const crumble = keys([0, 0], [0.07, 1], [0.63, 0.83], [0.9, 0.48], [1, 0]);

  // Divide the soffit by angle, not by width: more dust hugs the steep springings.
  const seams = 17;
  for (let i = 0; i < seams; i++) {
    const t = (i + 0.5) / seams * 2 - 1;
    const a = t * Math.PI * 0.49;
    const x = span * 0.5 * Math.sin(a);
    const y = 1.54 - rise * (1 - Math.cos(a));
    const from = {
      shape: 'box' as const, at: [x, y] as const,
      w: span * (0.022 + 0.079 * Math.cos(a)), h: 0.07 + rise * 0.12 * Math.abs(t),
    };
    const start = 0.14 * Math.abs(t) + 0.035 * fx.rand.next();
    const weight = volume * (0.65 + 0.7 * fx.rand.next());
    // The two shoulders have less headroom than the keystone. Gravity still controls
    // the whole descent, including when the game turns it off or reverses it.
    const fall = (drop + y - 1.54) * (calm ? 0.42 : 1);
    const dir = fx.rand.next() < 0.5 ? 0 : Math.PI;
    const settle = 1.42 + 0.7 * fx.rand.next();
    fx.sprites({
      name: 'powder', sprite: 'puff', from, at: start, count: (flat ? 3.6 : 5) * weight, emit: release,
      life: [1.08, 1.58], gravity: settle * fall, drag: 1.65,
      dir, spread: 0, speed: [0, 0.34 * breeze], rot: [1.43, 1.72], aspect: [1.3, 2.2],
      size: [0.16 * dustSize, 0.3 * dustSize], sizeOver: swell,
      color: [i % 3 === 1 ? 'accent' : 'primary', 'secondary'], glow: 0, alpha: flat ? 1 : 0.36,
      alphaOver: flat ? 1 : fade(0.12, 0.58),
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', from, at: start, count: 3 * weight, emit: release * 0.54,
      life: [0.7, 1.06], gravity: 2.6 * fall, drag: 0.9,
      dir, spread: 0, speed: [0, 0.47 * breeze], rot: [0, Math.PI], spin: [-3 * breeze, 3 * breeze],
      size: [0.039 * gritSize, 0.083 * gritSize], sizeOver: crumble,
      color: 'accent', glow: 0, alphaOver: flat ? 1 : fade(0.05, 0.38),
    });
    fx.sprites({
      name: 'silt', sprite: 'mote', from, at: start + 0.06, count: 9 * weight, emit: release,
      life: [1.24, 1.66], gravity: (1.5 + 0.22 * Math.cos(a)) * fall, drag: 1.56,
      dir, spread: 0, speed: [0, 0.52 * breeze], wobble: { amp: 0.085 * breeze, freq: 1.3 },
      size: [0.026 * gritSize, 0.061 * gritSize], sizeOver: crumble,
      color: ['core', 'primary', 'accent'], glow: 0.08, alphaOver: flat ? 1 : fade(0.09, 0.46),
    });
  }
  fx.sound('heavy', { volume: 0.23 });
  fx.sound('whoosh', { at: 0.15, volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.archway-dust-veil',
  title: 'Falling archway dust veil',
  category: 'ambient',
  use: 'Place at the centre of a vaulted doorway when a tremor shakes loose a curtain of fine dust from the arch.',
  find: {
    en: ['archway dust veil falling down', 'dust falling from a stone arch', 'doorway dust curtain', 'vault shedding grit', 'tremor shakes loose mortar'],
    zh: ['拱门落尘', '石拱震落灰尘', '门洞粉尘帘', '穹顶簌簌落灰'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.65, extent: 2.25, extentMax: 3.1,
  kind: 'vapour', objects: [],
  params: {
    span: { default: 3.3, min: 2, max: 4.4, about: 'Width of the arched opening in units.' },
    rise: { default: 1.36, min: 0.55, max: 1.86, about: 'Height of the crown above the two shoulders.' },
    drop: { default: 3.28, min: 2.52, max: 4, about: 'How far the longest trails of dust fall from the crown.' },
    density: { default: 1, min: 0.55, max: 1.5, about: 'Amount of loose powder and grit on the arch.' },
    billow: { default: 1, min: 0.55, max: 1.4, about: 'Breadth of the billowing strands of powder.' },
    grain: { default: 1, min: 0.68, max: 1.55, about: 'Size of the fine specks and the heavier pieces of mortar.' },
    release: { default: 0.5, min: 0.18, max: 0.72, about: 'Seconds each seam keeps shedding dust.' },
    drift: { default: 0.7, min: 0.1, max: 1.3, about: 'Sideways scatter and tumble of the loose grains.' },
  },
  variants: {
    sandstone: { about: 'A broad sunlit arch sheds a thick curtain of ochre powder.', colors: ['#e7bc76', '#a06544', '#ffd994'], params: { span: 4.15, rise: 1, billow: 1.35, density: 1.28 } },
    aftershock: { about: 'A sharp jolt dislodges large chips in a short, fast shower.', speed: 1.3, params: { grain: 1.52, billow: 0.6, release: 0.19, drift: 1.22 } },
    crypt: { about: 'Cold grey dust sifts slowly through a steep narrow doorway.', speed: 0.78, colors: ['#a4abb4', '#626475', '#d4d6cf'], params: { span: 2.3, rise: 1.8, density: 0.74, release: 0.7 } },
    vaultSlam: {
      about: 'A heavy dark vault arch rattles loose a sudden dense burst of stone dust and big mortar chips with a deep shock and hard shake.',
      colors: ['#aab0ba', '#6d7280', '#f0a45c'], speed: 1.42, shake: 1.6, volume: 1.5, pitch: 0.74,
      sounds: { heavy: 'boom', whoosh: false },
      params: { span: 3.45, rise: 1.72, drop: 3.55, density: 1.5, billow: 1.02, grain: 1.55, release: 0.18, drift: 0.22 },
    },
    stalledFan: {
      about: 'Dust gathered on a stalled fan slips off in a slow, still grey-brown veil from a low, wide arc.',
      colors: ['#d3c9b6', '#81786b', '#f7f0df'], speed: 0.74, volume: 0.45,
      sounds: { heavy: false, whoosh: false },
      params: { span: 2.25, rise: 0.55, drop: 2.55, density: 1.42, billow: 0.88, grain: 0.74, release: 0.72, drift: 0.16 },
    },
  },
  build(fx) { shed(fx, false); },
  reduced(fx) { shed(fx, true); },
});
