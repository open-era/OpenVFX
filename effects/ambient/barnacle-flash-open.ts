import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { barnacleCluster, barnacleFlash, barnacleRock } from '../../shapes/ambient-barnacle-flash-open.ts';

type Params = 'count' | 'shellSize' | 'clusterWidth' | 'gape' | 'sweep' | 'flashSize' | 'sparkCount' | 'linger';

const DURATION = 2.2;
/** The cluster shrinks away over this window, ending a little before the duration so no frame leaves a speck. */
const FADE_DUR = 0.24;
const FADE_TAIL = 0.08;
const SPARK_LIFE = 0.62;
const LIGHT_DUR = 0.34;

export default defineEffect({
  id: 'ambient.barnacle-flash-open',
  title: 'Barnacles flashing open in sequence',
  category: 'ambient',
  kind: 'wave',
  objects: ['rock', 'barnacles'],
  use: 'Play on a rock ledge or hull as a fixed colony of barnacles snaps its plates open one by one with a bright flash, for an alarm wave, reveal or idle reaction.',
  find: {
    en: [
      'barnacles flashing open in sequence',
      'barnacle cluster opening in turn',
      'acorn shells pop open one by one',
      'rock barnacles flashing',
      'barnacle plates opening wave',
    ],
    zh: ['藤壶依次张开闪亮', '藤壶群逐个打开', '藤壶贝壳闪光', '礁石藤壶张开'],
  },
  events: ['enemy.alert', 'spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.1],
  extent: 1.32,
  extentMax: 1.9,
  elemental: true,
  params: {
    count: {
      default: 7,
      min: 4,
      max: 8,
      about: 'Number of barnacles in the fixed cluster; rounded to a whole number.',
    },
    shellSize: {
      default: 0.38,
      min: 0.24,
      max: 0.56,
      about: 'Half-size of each barnacle shell in units, scaling the whole colony with it.',
    },
    clusterWidth: {
      default: 1.6,
      min: 0.9,
      max: 2.1,
      about: 'Width the barnacle cluster spreads across on the rock in units.',
    },
    gape: {
      default: 1,
      min: 0.35,
      max: 1.7,
      about: 'How far each pair of opercular plates swings open to show the glowing mantle.',
    },
    sweep: {
      default: 0.72,
      min: 0.35,
      max: 0.9,
      about: 'Seconds between the first and the last barnacle snapping open.',
    },
    flashSize: {
      default: 0.42,
      min: 0.24,
      max: 0.7,
      about: 'Half-size of the bright flash burst and ring at each opening in units.',
    },
    sparkCount: {
      default: 10,
      min: 0,
      max: 22,
      about: 'Glowing flecks flung up from each opening; 0 for none.',
    },
    linger: {
      default: 0.4,
      min: 0.2,
      max: 0.58,
      about: 'Seconds each barnacle stays open and glowing before its plates snap shut.',
    },
  },
  variants: {
    tidalSurge: {
      about: 'A broad blue-and-gold tide wave of eight large barnacles opening wide in one long sweep with a rich shower of flecks.',
      colors: ['#7ef9ff', '#173f57', '#ffe7a3'],
      params: {
        count: 8,
        clusterWidth: 1.95,
        shellSize: 0.46,
        gape: 1.55,
        sweep: 0.88,
        flashSize: 0.56,
        sparkCount: 18,
        linger: 0.48,
      },
    },
    quickRipple: {
      about: 'A fast coral ripple of small barnacles snapping open one after another in a tight cluster with tiny flashes.',
      colors: ['#ff6f61', '#4a1230', '#fff0c2'],
      speed: 1.25,
      params: {
        count: 8,
        clusterWidth: 1.35,
        shellSize: 0.3,
        gape: 0.85,
        sweep: 0.45,
        flashSize: 0.32,
        sparkCount: 6,
        linger: 0.22,
      },
    },
    giantFew: {
      about: 'Four huge mossy barnacles opening slowly one at a time with a wide gape, a long glow and heavy flashes.',
      colors: ['#bfe86a', '#233a1e', '#fff6b0'],
      params: {
        count: 4,
        clusterWidth: 1.25,
        shellSize: 0.56,
        gape: 1.7,
        sweep: 0.9,
        flashSize: 0.68,
        sparkCount: 16,
        linger: 0.58,
      },
    },
    nocturne: {
      about: 'A quiet violet night colony whose shells open slowly and glow long, with the rock swallowed away so only pale cyan flashes remain.',
      colors: ['#c6b8ff', '#1a1338', '#7ef9ff'],
      speed: 0.85,
      glow: 0.75,
      params: {
        clusterWidth: 1.75,
        gape: 1.35,
        sweep: 0.82,
        flashSize: 0.5,
        linger: 0.52,
        sparkCount: 20,
      },
      parts: {
        rock: { off: true },
        barnacles: { colors: ['#c6b8ff', '#2a2050', '#7ef9ff'], brightness: 0.85 },
      },
    },
    wetPiling: {
      about: 'A dark wet pier post encrusted with small barnacles that open one after another in a silver-blue sparkle of wet glints.',
      colors: ['#dcece6', '#3a2b24', '#9fe8ff', '#ffffff'],
      glow: 1.3,
      speed: 0.95,
      params: {
        count: 8,
        shellSize: 0.24,
        clusterWidth: 0.9,
        gape: 0.5,
        sweep: 0.75,
        flashSize: 0.24,
        sparkCount: 22,
        linger: 0.22,
      },
      parts: {
        rock: {
          colors: ['#7a5a44', '#2a1c14', '#a8f0ff'],
          brightness: 0.85,
          rotation: 1.5708,
          stretch: [1.47, 1.0],
          offset: [-0.22, 0],
        },
        flash: { off: true },
        barnacles: { colors: ['#dcece6', '#3a2b24', '#9fe8ff'], brightness: 1.05 },
        sparks: { colors: ['#eafcff', '#a8f0ff', '#ffffff'], size: 0.9 },
      },
    },
  },
  build(fx: Fx<Params>) {
    const { count, shellSize, clusterWidth, gape, sweep, flashSize, sparkCount, linger } = fx.p;
    const n = Math.max(2, Math.min(8, Math.round(count)));
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;

    const W = clusterWidth * k;
    const sBase = shellSize * k;
    const flashBase = flashSize * k;
    const first = fx.rand.int(n);
    const nb = Math.ceil(n / 2);
    const nf = Math.floor(n / 2);
    const fadeStart = DURATION - FADE_TAIL - FADE_DUR;
    const shrinkC: Vec2 = [0, 0.1];
    const fadeScale = (u: number): number => 1 - ease.in(clamp01((u * DURATION - fadeStart) / FADE_DUR));
    const scaled = (p: Vec2, f: number): Vec2 => [
      shrinkC[0] + (p[0] - shrinkC[0]) * f,
      shrinkC[1] + (p[1] - shrinkC[1]) * f,
    ];

    // Quads framed on the colony at the current parameters
    const qS = (W * 0.5 + 0.72 * sBase) * 1.04;
    const qF = (W * 0.5 + 1.06 * flashBase) * 1.04;
    const rockHalfW = (W * 0.5 + 0.52 * sBase) / 0.958;

    // ---- 1. Wet rock slab beneath the colony
    fx.shape(barnacleRock, {
      name: 'rock',
      pos: (u: number): Vec2 => scaled([0, -0.22], fadeScale(u)),
      size: [(u: number): number => rockHalfW * fadeScale(u), (u: number): number => 0.5 * fadeScale(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { bumps: 5, wet: calm ? 0.5 : 1 },
    });

    // ---- 2. The fixed colony of barnacles, opening one by one in the shader
    fx.shape(barnacleCluster, {
      name: 'barnacles',
      pos: shrinkC,
      size: (u: number): number => qS * fadeScale(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.3 : 0,
      p: { count: n, span: W, size: sBase, sweep, linger, gape, first, fade: fadeScale },
    });

    // ---- 3. All opening flashes: star bursts and expanding rings in one draw
    fx.shape(barnacleFlash, {
      name: 'flash',
      pos: shrinkC,
      dur: 0.39 + sweep,
      size: qF,
      color: 'accent',
      color2: 'core',
      glow: 0.85,
      p: { count: n, span: W, size: sBase, sweep, linger, first, flash: flashBase },
    });

    // ---- 4. Per-barnacle flecks, short lights and pops; layout matches the cluster shader
    const lightTint = keys([0, 0.45], [0.16, 1], [0.5, 0.35], [1, 0]);
    for (let j = 0; j < n; j += 1) {
      const isBack = j < nb;
      const i = isBack ? 2 * j : 2 * (j - nb) + 1;
      const back = i % 2 === 0;
      const col = Math.floor(i / 2);
      const cols = back ? nb : nf;
      const baseU = cols > 1 ? col / (cols - 1) : 0.5;
      const spanU = cols > 1 ? baseU - 0.5 : 0;
      const rowSpan = back ? 1 : 0.82;
      const x = spanU * W * rowSpan;
      const rowF = back ? 0.9 : 1;
      const s = sBase * rowF;
      const baseY = back ? 0.02 : -0.12;
      const openPos: Vec2 = [x, baseY + 1.09 * s];
      const ord = (i - first + n) % n;
      const phase = n > 1 ? ord / (n - 1) : 0;
      const t0 = 0.08 + phase * sweep;
      const flashHalf = flashBase * rowF;

      fx.sprites({
        name: 'sparks',
        at: t0 + 0.015,
        sprite: 'spark',
        count: Math.round(sparkCount * fx.intensity),
        life: [0.34, SPARK_LIFE],
        from: { shape: 'point', at: openPos },
        dir: Math.PI / 2,
        spread: 1.45,
        speed: [0.9 * k, 2.35 * k],
        gravity: 4.6,
        drag: 1.5,
        size: [0.04, 0.072],
        aspect: [1.6, 2.8],
        rot: 'velocity',
        velocityStretch: 0.45,
        sizeOver: (u: number): number => 1 - 0.5 * u * u,
        alphaOver: fade(0.08, 0.42),
        color: ['core', 'accent', 'primary'],
        glow: 1,
      });

      fx.light({
        name: 'flash',
        at: t0 + 0.01,
        dur: LIGHT_DUR,
        color: 'core',
        intensity: (u: number): number => 2 * lightTint(u),
        radius: flashHalf * 1.9,
        pos: openPos,
      });

      fx.sound('pop', { at: t0, volume: 0.24, pitch: 0.92 + 0.5 * phase });
    }

    if (!calm) fx.feel({ at: 0.08 + sweep, shake: 0.05, zoom: 0.006 });
  },
});
