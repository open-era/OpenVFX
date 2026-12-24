import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { telemetryWall } from '../../shapes/tech-race-telemetry-wall.ts';

type Param =
  | 'wallWidth'
  | 'rowStagger'
  | 'glowRamp'
  | 'bezelDepth'
  | 'columns'
  | 'scanSpeed'
  | 'staticSparks'
  | 'ventMotes';

const DURATION = 2.0;
const ASPECT = 2.15;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * In calm (reduced motion), the monitor bank powers on calmly without brisk camera jolt or rapid static bursts,
 * keeping all twelve bezels, telemetry grids, scan lines and sounds clear.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const W = fx.p.wallWidth * k;
  const H = W / ASPECT;
  const quadW = W * 1.16;
  const quadH = H * 1.32;
  const stagger = fx.p.rowStagger;
  const glowStr = fx.p.glowRamp;
  const bezel = fx.p.bezelDepth;
  const cols = Math.round(fx.p.columns);
  const scan = calm ? fx.p.scanSpeed * 0.45 : fx.p.scanSpeed;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Timing of the left-to-right power-on cascade across the 12-screen pit wall.
  const wallDur = DURATION * 0.94;
  const bootStart = 0.08;
  const bootSpan = Math.max(0.32, stagger * 1.15);
  const lockTime = Math.min(DURATION * 0.65, bootStart + bootSpan * 0.92);

  // Power progress climbs from 0 to 1.35 so even the rightmost column completes its static burst and settles cleanly.
  const powerCurve = (u: number): number => {
    const t = Math.max(0, (u * wallDur - bootStart) / Math.max(bootSpan, 0.12));
    return Math.min(1.45, t * (stagger * 1.2 + 0.35));
  };

  // ---- 1. Monitor wall: 12 pit-wall screens powering on left-to-right from standby -> static -> telemetry grid.
  fx.shape(telemetryWall, {
    name: 'monitorWall',
    dur: wallDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.52 : 0.05,
    alpha: flat ? 1 : keys([0, 0.55], [0.08, 1], [0.82, 0.96], [1, 0]),
    p: {
      power: powerCurve,
      stagger,
      glow: glowStr,
      bezel,
      cols,
      scan,
      aspect: ASPECT,
      open: flat
        ? keys([0, 0.38], [0.09, 1], [0.84, 1], [0.96, 0], [1, 0])
        : keys([0, 0.55], [0.09, 1], [0.85, 1], [1, 0.85]),
      bloom: soft ? 1.0 : 0,
      phase,
    },
  });

  // ---- 2. Power sweep: crisp vertical energising bar sweeping left-to-right across the monitor columns.
  // Kept at alpha 1 and ended by width -> 0 for spotless flat/pixel fades.
  const innerW = quadW * 0.84;
  const innerH = quadH * 0.68;
  const sweepW = (0.14 + 0.07 * glowStr) * (flat ? Math.sqrt(chunk) : 1) * k;
  fx.ribbon({
    name: 'powerSweep',
    at: bootStart,
    dur: bootSpan,
    segments: 14,
    path: (s, u): Vec2 => {
      const x = (-0.94 + 1.88 * u) * innerW;
      const y = (s * 2 - 1) * innerH;
      return [x, y];
    },
    width: keys([0, 0], [0.1, sweepW], [0.82, sweepW * 0.92], [0.98, 0], [1, 0]),
    taper: (s) => 0.14 + 0.86 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.92 : 0.22,
  });

  // ---- 3. Speed trace: live motorsport telemetry waveform sweeping across the powered monitor bank.
  const traceAt = Math.min(DURATION * 0.35, bootStart + bootSpan * 0.45);
  const traceDur = Math.max(0.55, DURATION * 0.82 - traceAt);
  const traceW = (0.09 + 0.045 * glowStr) * (flat ? Math.sqrt(chunk) : 1) * k;
  fx.ribbon({
    name: 'speedTrace',
    at: traceAt,
    dur: traceDur,
    segments: 28,
    path: (s, u): Vec2 => {
      const x = (-0.82 + 1.64 * s) * innerW;
      // Chicane speed-trace waveform: climb, brake dip, surge, and lap-line crest.
      const wave = 0.42 * Math.sin(s * 9.5 + u * 2.2) + 0.24 * Math.cos(s * 17.0 - u * 1.4);
      return [x, wave * innerH * 0.58];
    },
    head: keys([0, 0.05], [0.45, 1], [1, 1]),
    tail: keys([0, 0], [0.58, 0], [0.96, 1], [1, 1]),
    width: keys([0, traceW], [0.8, traceW], [0.96, 0], [1, 0]),
    taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.92 : 0.24,
  });

  // ---- 4. Boot pulse: crisp lock-on ring pulsing when the rightmost monitor column powers online + console light.
  const pulseDur = Math.min(0.38, DURATION - lockTime - 0.12);
  const pulseSize = H * 1.05;
  const pulsePos: Vec2 = [innerW * 0.62, 0];
  if (flat) {
    fx.shape(solidRing, {
      name: 'bootPulse',
      at: lockTime,
      dur: pulseDur,
      pos: pulsePos,
      size: pulseSize,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.22, 0.92, ease.outCubic),
        width: keys([0, 0.14 * chunk], [0.24, 0.11 * chunk], [0.92, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'bootPulse',
      at: lockTime,
      dur: pulseDur,
      pos: pulsePos,
      size: pulseSize * 1.15,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.14, calm ? 0.55 : 0.9], [1, 0]),
      p: {
        radius: ramp(0.22 / 1.15, 0.92 / 1.15, ease.outCubic),
        width: ramp(0.14 / 1.15, 0.03 / 1.15, ease.out),
        bloom: 0.9,
      },
    });
  }

  fx.light({
    name: 'bootPulse',
    at: bootStart,
    dur: DURATION * 0.85,
    color: 'accent',
    radius: W * 2.4,
    intensity: keys([0, 0.25], [0.35, (calm ? 0.85 : 1.35) * Math.min(1.4, glowStr)], [0.78, 0.8], [1, 0]),
  });

  // ---- 5. Static sparks: crisp electrical boot sparks flicking off waking monitor bezels under real gravity.
  if (fx.p.staticSparks >= 1) {
    const sparkEmit = Math.min(bootSpan * 0.95, DURATION * 0.55);
    const sparkLifeMax = Math.min(0.68, DURATION - bootStart - sparkEmit - 0.1);
    fx.sprites({
      name: 'staticSparks',
      sprite: 'spark',
      at: bootStart + 0.02,
      count: fx.p.staticSparks * n,
      emit: sparkEmit,
      life: [sparkLifeMax * 0.52, sparkLifeMax],
      from: { shape: 'box', w: innerW * 1.8, h: innerH * 1.4 },
      speed: calm ? [0.25, 0.65] : [0.65, 1.75],
      drag: 2.3,
      gravity: 2.9,
      size: [0.05, 0.09],
      aspect: calm ? [1.8, 2.5] : [2.4, 3.8],
      sizeOver: pix
        ? keys([0, 0.45], [0.15, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.38], [0.15, 1], [0.74, 0.76], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.88 : 0.22,
    });
  }

  // ---- 6. Vent motes: warm rising motes drifting up from the powered monitor bank under real buoyancy.
  if (fx.p.ventMotes >= 1) {
    const moteEmit = Math.min(0.75, DURATION * 0.48);
    const moteLifeMax = Math.min(0.84, DURATION - bootStart - moteEmit - 0.1);
    fx.sprites({
      name: 'ventMotes',
      sprite: 'mote',
      at: bootStart + 0.06,
      count: fx.p.ventMotes * n,
      emit: moteEmit,
      life: [moteLifeMax * 0.55, moteLifeMax],
      from: { shape: 'box', w: innerW * 1.85, h: innerH * 1.1, at: [0, innerH * 0.2] },
      dir: UP,
      spread: 0.8,
      speed: calm ? [0.15, 0.4] : [0.3, 0.8],
      drag: 1.6,
      gravity: -1.45,
      wobble: { amp: calm ? 0.02 : 0.08, freq: 1.4 },
      size: [0.055, 0.095],
      sizeOver: pix
        ? keys([0, 0.45], [0.16, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.35], [0.16, 1], [0.74, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: ['secondary', 'secondary', 'primary'],
      glow: soft ? 0.78 : 0.15,
    });
  }

  // ---- Feel and sound: staggered relay switch-on, electronic hum sweep and ready chime.
  fx.feel(calm ? { hitstop: 20 } : { shake: 0.08, zoom: 0.012 });
  fx.sound('zap', { volume: 0.44, pitch: 1.25 });
  fx.sound('sweep', { at: bootStart, volume: 0.56, pitch: 1.05 });
  fx.sound('sparkle', { at: lockTime, volume: 0.48, pitch: 1.2 });
}

export default defineEffect({
  id: 'tech.race-telemetry-wall',
  title: 'Race Telemetry Wall',
  category: 'tech',
  kind: 'hud',
  objects: ['monitorWall'],
  use: 'A pit-wall bank of twelve monitors powers on left-to-right, flickering through static before settling into crisp telemetry grids with scrolling scan lines and a live speed trace. Play it on a race start, garage boot or tech activation.',
  find: {
    en: ['race telemetry wall', 'pitwall screens', 'monitor bank', 'telemetry grid', 'screen power on', 'scanline wall', 'motorsport console', 'data monitors'],
    zh: ['赛车遥测墙', '维修区屏幕墙', '监控阵列开机', '遥测网格', '扫描线屏幕', '数据大屏'],
  },
  events: ['level.start', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  center: [0, 0.05],
  // At wallWidth 3.0 and rising vent motes / falling sparks, reach stays within ~3.8 units.
  extentMax: 3.9,
  elemental: true,
  source: 'race-telemetry-wall/pitwall-screen-power-on-row',
  params: {
    wallWidth: {
      default: 2.15,
      min: 1.25,
      max: 3.0,
      about: 'Half-width of the pit-wall telemetry monitor bank in units; 2.15 frames a wide multi-screen rack.',
    },
    rowStagger: {
      default: 0.52,
      min: 0.16,
      max: 0.85,
      about: 'Share of the boot phase spent staggering the monitor columns from left to right.',
    },
    glowRamp: {
      default: 1.0,
      min: 0.4,
      max: 1.75,
      about: 'Intensity and rise of the monitor bezel glow, grid brightness and overhead pit-wall light.',
    },
    bezelDepth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Thickness of the illuminated bezel frame around each individual telemetry monitor.',
    },
    columns: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of monitor columns across the pit wall (3 rows high, 12 screens at default 4); rounded to a whole number.',
    },
    scanSpeed: {
      default: 1.4,
      min: 0.5,
      max: 3.0,
      about: 'Speed of the horizontal telemetry scan line rolling down each settled monitor.',
    },
    staticSparks: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Number of crisp static sparks flicking off waking monitor bezels; 0 for none.',
    },
    ventMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of warm vent motes lifting above the powered monitor bank; 0 for none.',
    },
  },
  variants: {
    pitGreen: {
      about: 'A classic motorsport pit-wall console: slate grids, emerald-green scan lines, live speed trace and crisp silver bezels.',
      colors: ['#8fa6b8', '#25313d', '#3bff7a', '#ebfff2'],
      params: { columns: 4, rowStagger: 0.55, scanSpeed: 1.6, glowRamp: 1.2 },
    },
    nightEndurance: {
      about: 'A warm amber-crimson endurance night console: slow dramatic boot wave, thick bezels and no rising vent motes.',
      colors: ['#ff8833', '#3b1c24', '#ffe055', '#fff8db'],
      speed: 0.8,
      params: { bezelDepth: 1.55, rowStagger: 0.78, ventMotes: 0, glowRamp: 1.35 },
      parts: { ventMotes: { off: true } },
    },
    qualifyingSprint: {
      about: 'A rapid cyan-magenta qualifying telemetry burst: six narrow columns, fast snap stagger, blazing scans and heavy sparks.',
      colors: ['#38d9ff', '#1e2c5c', '#ff47b8', '#ffffff'],
      speed: 1.25,
      params: { columns: 6, rowStagger: 0.25, scanSpeed: 2.6, staticSparks: 34 },
    },
    compactRig: {
      about: 'A compact three-column test-bench display in crimson and gold with brisk lock-on and no speed-trace ribbon.',
      colors: ['#e65345', '#3d2129', '#ffd166', '#fff5db'],
      scale: 0.76,
      params: { wallWidth: 1.5, columns: 3, rowStagger: 0.35 },
      parts: { speedTrace: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
