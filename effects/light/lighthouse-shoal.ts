import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { marineFan, lighthouseBandsLathe, lighthouseBaseLathe, swimmer, tidePool, watchTower } from '../../shapes/lighthouse-shoal.ts';

export default defineEffect({
  id: 'light.lighthouse-shoal',
  title: 'Lighthouse shoal',
  category: 'light',
  use: 'Place at the centre of a patch of sea to reveal passing fish in a sweep of the lighthouse beam.',
  find: {
    en: ['lighthouse beam revealing swimming shapes', 'searchlight sweeping over water', 'fish silhouettes in a moving pool of light', 'coastal beacon scanning the sea'],
    zh: ['灯塔光束照出游动的鱼影', '探照灯扫过海面', '海面上的鱼群剪影'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 3.6, extent: 3.55, extentMax: 4.1,
  kind: 'lightcast', objects: ['tower', 'fish'],
  params: {
    sweep: { default: 1.27, min: 0.74, max: 1.55, about: 'Half the distance the beam scans across the water.' },
    spread: { default: 1.3, min: 0.92, max: 1.55, about: 'Half-width of the beam where it touches the waves.' },
    depth: { default: 0.8, min: 0.57, max: 1.05, about: 'Front-to-back depth of the illuminated oval.' },
    height: { default: 1.52, min: 1.18, max: 1.78, about: 'Height of the lantern above the middle of the view.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of fish crossing the search area.' },
    fishSize: { default: 0.59, min: 0.35, max: 0.72, about: 'Half-length of the largest swimmers.' },
    swim: { default: 1.58, min: 0.75, max: 2.4, about: 'Distance swum against the beam during one pass.' },
    ripples: { default: 8, min: 4, max: 13, about: 'Number of crests in the reflection.' },
    lens: { default: 0.31, min: 0.21, max: 0.47, about: 'Radius of the lantern glint.' },
  },
  variants: {
    nightWatch: { about: 'A slow amber beam picks out a few large fish in dark water.', colors: ['#fda653', '#16305c', '#42c1bf', '#fff7d9'], speed: 0.75, params: { count: 4, fishSize: 0.61, spread: 1.08 } },
    baitBall: { about: 'A wide turquoise wash catches a dense shoal of tiny darting fish.', colors: ['#31e0d2', '#183379', '#559dff', '#dbfff8'], params: { spread: 1.55, count: 10, fishSize: 0.36, swim: 2.3, depth: 1 } },
    searchBoat: { about: 'A low, narrow searchlight scans quickly from an offscreen boat without the tower.', parts: { tower: { off: true } }, params: { height: 1.19, spread: 0.95, sweep: 1.55, lens: 0.23 }, speed: 1.38 },
    flashlight: { about: 'A low, narrow white flashlight beam sweeps fast across the wave crests without the tower or any fish.', colors: ['#eaf8ff', '#12324d', '#4aa7d4', '#ffffff'], parts: { tower: { off: true }, fish: { off: true }, waves: { size: 1.35, brightness: 1.15 }, reflection: { colors: ['#8fd3f0', '#1f5f85', '#ffffff'] } }, params: { height: 1.18, spread: 0.92, sweep: 1.55, depth: 0.57, ripples: 11, lens: 0.21 }, speed: 1.65 },
  },
  build(fx) {
    const { sweep, spread, depth, height, count, fishSize, swim, ripples, lens } = fx.p as Record<
      'sweep' | 'spread' | 'depth' | 'height' | 'count' | 'fishSize' | 'swim' | 'ripples' | 'lens', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lamp = -2.14;
    const span = height + 1.04;
    const scan = (u: number) => 0.49 + sweep * (calm ? 0.22 : 1) * (2 * ease.smooth(clamp01((u - 0.06) / 0.84)) - 1);
    // Scale all coordinates around the lighthouse base so the beam stays glued to the lantern as it opens and closes.
    const size = (u: number) => k * ease.outCubic(clamp01(u / 0.12)) * ease.smooth(clamp01((0.98 - u) / 0.17));
    const ax = (x: number, u: number) => lamp + (x - lamp) * size(u);
    const wave = (u: number) => phase + TAU * u * (calm ? 0.35 : 2.4);
    const towerH = (height + 0.63) / 1.45;
    const towerScale = span / 0.9;
    // Long, broken crests across the water plane keep the sea surface visible beyond the beam.
    for (let j = 0; j < 14; j++) {
      const flank = j % 2 === 0 ? -1 : 1;
      const row = Math.floor(j / 2);
      const offset = fx.rand.angle();
      const middle = flank * (1.44 + 0.74 * Math.sin(offset));
      const reach = 0.37 + 0.18 * Math.cos(offset) + (row === 0 ? 0.39 : 0);
      const level = (0.72 - row * 0.26) * depth;
      fx.ribbon({
        name: 'waves', space: 'ground',
        color: row % 3 === 0 ? ['secondary', 'primary', 'secondary'] : ['secondary', 'accent', 'secondary'],
        path: (s, u) => {
          const crest = wave(u) + offset;
          const x = middle + (s * 2 - 1) * reach + 0.12 * Math.sin(crest);
          const z = 0.03 + 0.045 * Math.sin(s * Math.PI) * (0.5 + 0.5 * Math.cos(crest));
          return [ax(x, u), (level + 0.05 * Math.cos(s * 7 + crest)) * size(u), z * size(u)];
        },
        alpha: u => ease.smooth(clamp01((0.94 - u) / 0.15)),
        width: u => (0.088 + 0.024 * Math.cos(wave(u) + offset)) * size(u),
        taper: s => Math.sqrt(Math.max(0, Math.sin(Math.PI * s))), glow: 0.26,
      });
    }
    fx.mesh({
      name: 'tower',
      geometry: lighthouseBaseLathe(),
      variation: 0,
      pos: [lamp, 0, 0],
      size: u => towerScale * size(u),
      color: 'secondary', color2: 'primary', color3: 'core',
      rim: 0.65, emissive: flat ? 0 : 0.14,
      fallback: {
        shape: watchTower,
        spec: {
          name: 'tower', pos: u => [lamp, (span - 0.58 * towerH) * size(u)],
          size: [u => 0.86 * size(u), u => towerH * size(u)], color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        },
      },
    });
    fx.mesh({
      name: 'tower',
      geometry: lighthouseBandsLathe(),
      variation: 0,
      pos: [lamp, 0, 0],
      size: u => towerScale * size(u),
      color: 'accent', color2: 'core', color3: 'primary',
      rim: 0.7, emissive: flat ? 0 : 0.22,
      fallback: 'none',
    });
    fx.shape(marineFan, {
      name: 'beam', facing: 'upright',
      pos: u => [ax((lamp + scan(u)) * 0.5, u), span * 0.5 * size(u), 0],
      size: [u => ((scan(u) - lamp) * 0.5 + spread + 0.32) * size(u), u => span * 0.62 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.36,
      p: { shift: u => (scan(u) - lamp) * size(u), spread: u => spread * size(u), haze: 0.69 },
    });
    fx.shape(tidePool, {
      name: 'reflection', space: 'ground', pos: u => [ax(scan(u), u), 0, 0.02],
      size: [u => spread * 1.7 * size(u), u => depth * 1.7 * size(u)],
      alpha: fx.look.solid > 0 ? 1 : u => ease.smooth(clamp01((0.97 - u) / 0.14)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.09, p: { phase: wave, ripples },
    });
    // Stagger three swim lanes on the lit sea floor. The mask is in water coordinates, not the swimmer's moving frame.
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const lane = (i % 3) - 1;
      const crossing = 2 * sweep + swim * 0.86;
      const start = 0.49 + (i / (n - 1) - 0.5) * crossing;
      const beat = fx.rand.angle();
      const length = fishSize * (0.72 + 0.26 * Math.cos(beat) ** 2);
      const stride = swim * (calm ? 0.24 : 1) * (0.91 + 0.17 * Math.sin(beat));
      const x = (u: number) => start + (0.5 - u) * stride;
      const y = (u: number) => depth * (0.47 * lane + 0.09 * Math.sin(wave(u) + beat));
      fx.shape(swimmer, {
        name: 'fish', space: 'ground', pos: u => [ax(x(u), u), y(u) * size(u), 0.06 + (lane + 1) * 0.025],
        size: [u => length * size(u), u => length * 0.58 * size(u)],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        p: { beat: u => 0.24 * Math.sin(beat + TAU * u * (calm ? 1 : 4 + stride)),
          dx: u => (x(u) - scan(u)) / spread, dy: u => y(u) / depth, rx: length / spread, ry: length * 0.58 / depth },
      });
    }
    fx.shape(disc, {
      name: 'lantern', facing: 'upright', pos: u => [lamp, span * size(u), 0.04],
      size: u => lens * size(u) * (1 + 0.13 * Math.cos(wave(u))), color: 'primary', color2: 'core',
      p: { radius: 0.69, hole: -0.2 }, glow: 0.82,
    });
    fx.sound('whoosh', { pitch: 0.72, volume: 0.22 });
  },
});
