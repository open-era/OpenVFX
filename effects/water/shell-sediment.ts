import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ribbedShell, ridgeSilt, seabedSilt } from '../../shapes/shell-sediment.ts';

type Param = 'shellSize' | 'ribs' | 'spread' | 'deposit' | 'grainSize' | 'rate' | 'settle' | 'cloud' | 'drift';

/** One period of the underflow in seconds: whole drawings in every stepped theme and a multiple of every grain life. */
const PERIOD = 4;
/** The shell and its seabed apron settle into place over this long. */
const OPEN = 0.55;
/** The silt packs along the ridges over this long, then the settled deposit stands. */
const DEPOSIT = 1.7;

/**
 * Shared builder; `calm` is the reduced-motion version: the water holds nearly still and the cloud barely drifts.
 *
 * Colours. The shell body is `primary` on `secondary` with `accent` glints along the ridges and scalloped rim; the
 * settled silt is `accent` dusted with `core`; the grains pass `core`, `accent`, `primary`, `secondary`; the murky
 * cloud and the seabed apron are `secondary`, `primary` and `accent`.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { shellSize, ribs, spread, deposit, grainSize, rate, settle, cloud, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = shellSize * k;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const seed = fx.rand.next() * 97;
  const lean = fx.rand.range(-0.09, 0.09);
  const nRibs = Math.max(3, Math.round(ribs));
  // The shell's quad: q = uv * (ASPECT, 1), so ASPECT is the quad's width over height (1.46) and the shader's
  // coordinates are in half-heights. The hinge sits at q.y = -0.62 and the foot at q.y = -0.85.
  const H = 1.04 * S;
  const W = 1.46 * H;
  const posY = 0.86 * H;
  const shellP = { ribs: nRibs, spread, rim: 1.42, curl: 1.2, lobe: 1, seed };
  const grow = (u: number): number => 0.42 + 0.58 * ease.outCubic(u);
  const shrink = keys([0, 1], [0.72, 1], [1, 0]);
  const flowK = drift * (calm ? 0.3 : 1);
  const still = calm ? 0.35 : 1;

  // 1. The silt apron on the seabed around the shell's foot, growing in and closing by shrinking.
  fx.shape(seabedSilt, {
    name: 'seabed', space: 'ground', loop: false, dur: OPEN, pos: [0.04 * S - lean * 0.5 * S, 0.015 * S],
    size: [(u) => 1.70 * S * grow(u), (u) => 0.52 * S * grow(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0.04 : 0.08,
    p: { seed, flat, fray: 1 },
  });
  fx.shape(seabedSilt, {
    name: 'seabed', space: 'ground', at: OPEN, pos: [0.04 * S - lean * 0.5 * S, 0.015 * S], size: [1.70 * S, 0.52 * S],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0.04 : 0.08,
    p: { seed, flat, fray: 1 }, close: { size: shrink },
  });

  // 2. The ribbed shell itself: grows up from the floor in the opening, then stands.
  fx.shape(ribbedShell, {
    name: 'shell', loop: false, dur: OPEN, pos: (u) => [0, posY * grow(u)],
    size: [(u) => W * grow(u), (u) => H * grow(u)], rot: lean,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0.06 : 0.2, p: shellP,
  });
  fx.shape(ribbedShell, {
    name: 'shell', at: OPEN, pos: [0, posY], size: [W, H], rot: lean,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0.06 : 0.2, p: shellP,
    close: { size: shrink },
  });

  // 3. Silt packing onto the curved ridges: it thickens over DEPOSIT, then the settled coat stands.
  const siltP = { ...shellP, flat };
  fx.shape(ridgeSilt, {
    name: 'sediment', loop: false, at: OPEN, dur: DEPOSIT - OPEN, pos: [0, posY], size: [W, H], rot: lean,
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0.08 : 0.28,
    p: { ...siltP, deposit: (u) => deposit * ease.outCubic(u) },
  });
  fx.shape(ridgeSilt, {
    name: 'sediment', at: DEPOSIT, pos: [0, posY], size: [W, H], rot: lean,
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0.08 : 0.28,
    p: { ...siltP, deposit }, close: { size: shrink },
  });

  // 4. Sediment grains sinking through the water from a column above the shell. Falling is the game's gravity against
  // the water's drag; the grains shrink away as they reach the shell and the floor. `from` is the column in the flat
  // view, `flight.from3d` fills the same column in depth for a 3D floor view.
  const g = grainSize * k;
  fx.sprites({
    name: 'sediment', sprite: 'mote',
    rate: rate * fx.intensity * (calm ? 0.7 : 1),
    life: [0.8, 1.0],
    from: { shape: 'box', w: 2.1 * S, h: 1.2 * S, at: [0, 1.95 * S] },
    gravity: 3.7 * settle * S * (calm ? 0.7 : 1), drag: 2.0,
    wobble: { amp: 0.16 * S * flowK, freq: 0.85 },
    flight: { from3d: { shape: 'sphere', at: [0, 1.95 * S, 0], r: 0.95 * S }, dragZ: 2.0, flowZ: 0.14 * flowK },
    size: [0.036 * g * (flat ? 0.72 : 1), 0.086 * g * (flat ? 0.72 : 1)],
    sizeOver: keys([0, 0.08], [0.18, 1], [0.72, 0.92], [0.88, 0.32], [0.94, 0], [1, 0]),
    alphaOver: fade(0.10, 0.35),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0.15 : 0.42,
    close: { size: keys([0, 1], [0.4, 1], [1, 0]) },
  });

  // 5. A slow murky cloud of suspended silt hanging in the water above the shell.
  if (cloud > 0) {
    fx.sprites({
      name: 'cloud', sprite: 'puff',
      rate: 14 * cloud * fx.intensity,
      life: [1.6, 2.0],
      from: { shape: 'box', w: 2.6 * S, h: 1.2 * S, at: [0, 1.6 * S] },
      gravity: 0.10 * S, drag: 1.1,
      wobble: { amp: 0.22 * S * drift * still, freq: 0.5 },
      flight: { from3d: { shape: 'sphere', at: [0, 1.6 * S, 0], r: 1.25 * S }, dragZ: 1.1, flowZ: 0.22 * flowK },
      size: [0.14 * S * (flat ? 0.48 : 1), 0.30 * S * (flat ? 0.48 : 1)],
      sizeOver: keys([0, 0.25], [0.4, 1], [1, 0]),
      alpha: flat ? 0.45 : 0.40,
      alphaOver: fade(0.18, 0.5),
      color: ['secondary', 'primary', 'accent'],
      glow: flat ? 0.05 : 0.12,
      close: { size: keys([0, 1], [0.4, 1], [1, 0]) },
    });
  }

  fx.sound('water', { loop: true, volume: 0.24, pitch: 0.72 });
}

export default defineEffect({
  id: 'water.shell-sediment',
  title: 'Sediment settling on shell',
  category: 'water',
  use: 'Play on a shell resting on the seabed while pale sediment drifts down through the water and packs onto its curved ridges; stop it to clear the water.',
  find: {
    en: ['underwater sediment settling on shell', 'silt settling on seashell ridges', 'sediment coating a shell', 'seabed shell gathering dust', 'marine snow on a ribbed shell'],
    zh: ['水下泥沙落在贝壳上', '贝壳棱脊沉积', '海床贝壳积沙', '泥沙覆盖贝壳', '水下贝壳沉降'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: 1,
  attack: 0.35,
  extent: 2,
  center: [0, 1.6],
  extentMax: 3.5,
  kind: 'grains',
  objects: ['shell'],
  params: {
    shellSize: { default: 1, min: 0.72, max: 1.5, about: 'Overall size of the shell and its silt in units; 1 is about one character wide.' },
    ribs: { default: 9, min: 5, max: 15, about: 'Number of curved ridges running from the hinge to the scalloped rim; rounded to a whole number.' },
    spread: { default: 0.96, min: 0.78, max: 1.06, about: 'Half-angle of the fan in radians: narrow folds the fan, wide flares it.' },
    deposit: { default: 1, min: 0.3, max: 1.5, about: 'How thickly the settled silt packs along the ridges and dusts the face.' },
    grainSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of the drifting sediment grains relative to the default.' },
    rate: { default: 42, min: 12, max: 90, about: 'Sediment grains released into the water each second.' },
    settle: { default: 1, min: 0.45, max: 1.6, about: 'How fast the grains sink through the water: low hangs in it, high rains down.' },
    cloud: { default: 1, min: 0, max: 2, about: 'Amount of murky silt cloud drifting above the shell; 0 for none.' },
    drift: { default: 1, min: 0, max: 2, about: 'How strongly the water swirls the grains and cloud sideways; 0 is still water.' },
  },
  variants: {
    muddy: {
      about: 'Thick brown silt falls through murky water onto a heavy, mud-coated shell.',
      colors: ['#b08555', '#5e4128', '#e6c48f', '#fff2d8'],
      speed: 0.85,
      params: { deposit: 1.5, grainSize: 1.45, rate: 78, settle: 0.7, cloud: 1.8, drift: 1.3 },
    },
    clearWater: {
      about: 'Clear pale-blue water over a bright shell with sparse fine grains and a thin dusting on the ridges.',
      colors: ['#2fc4c9', '#146b86', '#b8f4ee', '#f4fffd'],
      speed: 1.15,
      params: { deposit: 0.45, grainSize: 0.6, rate: 18, settle: 1.35, cloud: 0.35, drift: 0.7 },
    },
    abyssal: {
      about: 'Deep indigo water thick with drifting silt and a large shadowed shell dusted with pale grains.',
      colors: ['#5b4bd6', '#241a6b', '#b9a8ff', '#f1ecff'],
      speed: 0.8,
      params: { shellSize: 1.3, ribs: 12, deposit: 1.1, rate: 52, settle: 0.7, cloud: 1.7, drift: 1.4 },
    },
    miniature: {
      about: 'A small shell with few ridges and a light, quick trickle of sediment for a tiny prop or shelf.',
      scale: 0.62,
      params: { shellSize: 0.82, ribs: 6, spread: 0.88, deposit: 0.75, grainSize: 0.8, rate: 22, settle: 1.15, cloud: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
