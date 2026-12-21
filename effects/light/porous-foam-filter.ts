import { defineEffect, keys } from '../../core/index.ts';
import { foamDapple, foamHalo, foamShafts, porousFoam } from '../../shapes/porous-foam-filter.ts';

type Params = 'foamWidth' | 'holes' | 'poreSize' | 'shafts' | 'spread' | 'drift' | 'radiance' | 'dapple';

// 3 s: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps), and divisible by each
// particle layer's longest life (1.5 s and 1 s), so the loop closes on itself without a jump.
const PERIOD = 3;
const RELEASE = 0.6;
const FOAM_Y = 0.62;
const GROUND_Y = -0.84;
const DOWN = -Math.PI / 2;

export default defineEffect({
  id: 'light.porous-foam-filter',
  title: 'Light filtering through porous foam',
  category: 'light',
  use: 'Place over a porous foam or froth sheet when backlight should pour through its holes, throwing shafts and dappled pools onto the surface below.',
  find: {
    en: ['light filtering through porous foam', 'light through foam holes', 'backlit porous foam', 'filtered light dapples', 'sun through sea foam'],
    zh: ['光透过泡沫孔隙', '多孔泡沫滤光', '背光泡沫', '滤过光斑', '阳光穿过泡沫'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 1.9,
  extentMax: 2.8,
  center: [0, -0.12],
  kind: 'lightcast',
  objects: [],
  params: {
    foamWidth: { default: 1.55, min: 1.15, max: 2.0, about: 'Half-width of the porous foam sheet in units.' },
    holes: { default: 3.5, min: 2.5, max: 5, about: 'How many rows of pores pack the foam sheet.' },
    poreSize: { default: 0.55, min: 0.3, max: 0.8, about: 'How wide the open pores are; 0.3 leaves a thick dense froth, 0.8 a lacy open one.' },
    shafts: { default: 5, min: 3, max: 8, about: 'How many light shafts filter through the foam.' },
    spread: { default: 0.6, min: 0.4, max: 0.68, about: 'How wide the fan of light shafts opens toward the ground.' },
    drift: { default: 1, min: 0.4, max: 1.8, about: 'How fast the light motes fall and the shafts sway.' },
    radiance: { default: 0.75, min: 0.35, max: 1.25, about: 'Brightness of the backlight and the glow around the pores.' },
    dapple: { default: 1, min: 0.65, max: 1.35, about: 'Size of the pool of dappled light on the ground.' },
  },
  variants: {
    sunlit: {
      about: 'Warm golden filtered light with a wider sheet and more shafts, for sunlit beach or morning foam.',
      colors: ['#ffb347', '#c96a1e', '#ffe9a8'],
      params: { radiance: 1.05, shafts: 7, spread: 0.66, foamWidth: 1.72 },
    },
    murky: {
      about: 'Thin dim cool light creeping through thicker denser foam, for a murky swamp or cellar.',
      colors: ['#6fa8c9', '#2f4f6b', '#a9d6f0'],
      params: { poreSize: 0.38, holes: 4.5, shafts: 4, drift: 0.55, dapple: 0.85, radiance: 0.5 },
    },
    mini: {
      about: 'A small tight raft of foam with short shafts, for a close-up prop or a tiny puddle.',
      scale: 0.75,
      params: { foamWidth: 1.2, holes: 2.5, shafts: 4, dapple: 0.9, spread: 0.5 },
    },
    broad: {
      about: 'A wide lacy sheet with many open pores and long-reaching light, for a large backlit screen.',
      params: { foamWidth: 1.95, holes: 5, poreSize: 0.74, shafts: 8, spread: 0.68, dapple: 1.25, radiance: 1.0 },
    },
    slow: {
      about: 'Slow gentle breathing with lazy falling motes, for a calm ambient backdrop.',
      speed: 0.5,
      params: { drift: 0.45, spread: 0.52 },
    },
  },
  build(fx) {
    const { foamWidth, holes, poreSize, shafts, spread, drift, radiance, dapple } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const glowing = soft && fx.look.backdrop !== 'light';
    const phase = fx.rand.next();
    const shrink = { size: keys([0, 1], [0.35, 0]) };

    // Geometry in effect units: the foam raft floats at FOAM_Y, the beams fall from its underside to the floor.
    const foamW = foamWidth * k;
    const foamH = foamWidth * 0.36 * k;
    const beamW = foamW * 1.45;
    const beamTop = FOAM_Y - foamH * 0.8;
    const beamBot = GROUND_Y - 0.46;
    const beamY = (beamTop + beamBot) / 2;
    const beamH = (beamTop - beamBot) / 2;
    const dapW = (0.55 + 0.42 * foamWidth) * dapple * k;
    const dapH = (0.3 + 0.22 * foamWidth) * dapple * k;
    const haloW = foamW * 1.02;
    const haloH = foamH * 1.6;
    const lean = 0.03 + 0.05 * drift;

    // 1. Backlight behind the foam: the glowing source whose light is being filtered. A real point light for
    //    hosts that shade the scene, plus its soft halo (a stepped solid disc in the flat themes).
    fx.shape(foamHalo, {
      name: 'backlight', dur: PERIOD, pos: [0, FOAM_Y], size: [haloW, haloH],
      color: 'core', color2: 'primary', color3: 'accent', glow: glowing ? 0.35 : 0,
      p: { radius: 0.88 + 0.06 * radiance, power: 2.2, pulse: 0.12 + 0.12 * radiance, phase },
      close: shrink,
    });
    fx.light({
      name: 'backlight', pos: [0, FOAM_Y], color: 'primary', radius: 2.6 * (foamWidth / 1.55),
      intensity: 0.4 + 0.6 * radiance, close: { alpha: keys([0, 1], [0.4, 0]) },
    });

    // 2. Dappled pool on the floor: the filtered light broken into bright spots lying flat on the ground
    //    beneath the foam, breathing as the pores open and close.
    fx.shape(foamDapple, {
      name: 'dapple', space: 'ground', dur: PERIOD, pos: [0, GROUND_Y], size: [dapW, dapH],
      color: 'core', color2: 'accent', color3: 'primary', glow: glowing ? 0.28 : 0,
      p: { count: shafts, open: poreSize, phase },
      close: shrink,
    });

    // 3. Shafts of light pouring down through the foam's pores, fanning out from the sheet to the ground.
    fx.shape(foamShafts, {
      name: 'shafts', dur: PERIOD, pos: [0, beamY], size: [beamW, beamH],
      color: 'core', color2: 'primary', color3: 'accent', glow: glowing ? 0.3 : 0,
      p: { count: shafts, spread, lean, phase, gain: 0.45 + 0.6 * radiance },
      close: shrink,
    });

    // 4. The porous foam sheet itself: a ray-marched slab of froth in 3D, and the lacy pore shader as its
    //    ordinary fallback. Its holes show the backlight through while its froth walls block and scatter it.
    fx.volume({
      name: 'foam', material: 'holy', fallback: porousFoam, dur: PERIOD,
      pos: [0, FOAM_Y], size: [foamW, foamH],
      thickness: 0.6, density: 0.9, turbulence: 0.45, flow: 0.4,
      color: 'core', color2: 'primary', color3: 'secondary', glow: glowing ? 0.12 : 0,
      p: { cells: holes, open: poreSize, phase, radiance },
      close: shrink,
    });

    // 5. Motes of lit dust falling in 3D from the underside of the foam through the shafts, catching the light.
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: (14 + 3.2 * shafts) * fx.intensity,
      life: [1.0, 1.5],
      from3d: { shape: 'box', w: 2 * foamW * 0.8, h: 0.16, d: 0.55, at: [0, FOAM_Y - foamH * 0.72, 0] },
      dir: DOWN, spread: 0.25 + 0.45 * spread,
      speed: [0.04 * drift, 0.22 * drift],
      gravity: 0.32 * drift, drag: 0.55,
      size: [0.032, 0.075],
      sizeOver: keys([0, 0.3], [0.5, 1], [1, 0.25]),
      alpha: soft ? 0.9 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
      flow: { strength: 0.12 * drift, scale: 0.5, scroll: 0.7, z: 0.1 },
      color: ['core', 'accent', 'primary'],
      glow: glowing ? 0.65 : 0,
      close: shrink,
    });

    fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 1.18 });
  },
});
