import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { lensBarrel, zoomStreaks } from '../../shapes/screen-zoom-burst-radial.ts';

type Param =
  | 'reach'
  | 'streakCount'
  | 'ringThrow'
  | 'pullSpeed'
  | 'centerClear'
  | 'streakWidth'
  | 'rays'
  | 'motes';

const DURATION = 0.98;
const ROOM = 1.38;

/** Shared builder for normal and reduced-motion (`calm` softens the pull into a steady optical breathing frame). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { reach, streakCount, ringThrow, pullSpeed, centerClear, streakWidth, rays, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // When a single part is recoloured on its own, paint its hot highlights in primary so that colour leads.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Timing of the lens barrel stroke: rolls smoothly from wide to tight (0..peakFrac), holds briefly at the far stop
  // (peakFrac..holdEnd), then gathers cleanly back toward the centre before DURATION ends (zero ghosts in flat themes).
  const activeDur = DURATION - 0.08;
  const peakFrac = clamp01(0.54 / pullSpeed);
  const holdEnd = Math.min(0.68, peakFrac + 0.08);
  const gatherEnd = 0.94;

  /** Zoom extension curve 0..1..0 over the active window: pulls progressively out to far stop, then gathers back in. */
  const pullCurve = (u: number): number => {
    if (u <= 0) return 0;
    if (u < peakFrac) {
      const t = u / Math.max(0.08, peakFrac);
      return 0.45 * ease.out(t) + 0.55 * ease.inOut(t);
    }
    if (u <= holdEnd) return 1;
    if (u < gatherEnd) return 1 - ease.inCubic((u - holdEnd) / Math.max(0.08, gatherEnd - holdEnd));
    return 0;
  };

  const baseAngle = fx.rand.angle();
  const streakQuad = reach * 1.06 * k;

  // ---- 1. Radial photographic zoom streaks fanning out from the sharp centre and gathering back ----
  fx.shape(zoomStreaks, {
    name: 'streaks',
    at: 0,
    dur: activeDur,
    pos: [0, 0],
    size: streakQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.85 : 0.12,
    alpha: 1,
    p: {
      pull: calm ? (u) => 0.72 * pullCurve(u) : pullCurve,
      inner: (u) => {
        // As the lens zooms tight, the sharp central aperture tightens slightly, then relaxes on release
        const p = pullCurve(u);
        return centerClear * (1 - (calm ? 0.05 : 0.18) * p);
      },
      count: Math.round(streakCount),
      width: streakWidth * (flat ? Math.max(1, chunk * 0.72) : 1),
      twist: calm ? baseAngle : (u) => baseAngle + ringThrow * 0.16 * pullCurve(u),
    },
  });

  // ---- 2. Rotating mechanical lens barrel ring with focal-length detent ticks and viewfinder guides ----
  const barrelRadius = Math.max(0.42, centerClear * 1.18);
  const barrelQuad = reach * 0.86 * k;
  const barrelW = (flat ? 0.084 * chunk : 0.084) * Math.min(1.22, Math.max(0.75, reach / 2.8));

  fx.shape(lensBarrel, {
    name: 'barrel',
    at: 0.02,
    dur: activeDur - 0.04,
    pos: [0, 0],
    size: barrelQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.65 : 0.05,
    alpha: 1,
    p: {
      radius: (u) => Math.min(0.62, barrelRadius * (1 + (calm ? 0.03 : 0.12) * pullCurve(u))),
      width: (u) => {
        const p = pullCurve(u);
        if (p < (flat ? 0.12 : 0.04)) return 0;
        return barrelW * Math.min(1, p * 1.35);
      },
      angle: calm ? baseAngle : (u) => baseAngle + ringThrow * pullCurve(u),
      ticks: Math.max(12, Math.round(streakCount * 0.75)),
    },
  });

  // ---- 3. Central sharp-subject aperture anchor ring ----
  const anchorBase = reach * centerClear * 0.9 * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'anchor',
      at: 0.02,
      dur: activeDur - 0.05,
      pos: [0, 0],
      size: anchorBase * 1.15,
      color: 'primary',
      color2: hot('anchor'),
      glow: 0.1,
      p: {
        radius: (u) => 0.76 - (calm ? 0.04 : 0.16) * pullCurve(u),
        width: (u) => {
          const p = pullCurve(u);
          return p < 0.12 ? 0 : 0.1 * chunk * Math.min(1, p * 1.5);
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'anchor',
      at: 0.02,
      dur: activeDur - 0.05,
      pos: [0, 0],
      size: anchorBase * 1.15 * ROOM,
      color: 'primary',
      color2: hot('anchor'),
      glow: 0.9,
      alpha: (u) => Math.min(0.92, pullCurve(u) * 1.35),
      p: {
        radius: (u) => (0.76 - (calm ? 0.04 : 0.16) * pullCurve(u)) / ROOM,
        width: (u) => (0.1 - 0.03 * pullCurve(u)) / ROOM,
        bloom: 0.85,
      },
    });
  }

  // ---- 4. Radial spark rays bursting outward as the barrel hits its pull stride ----
  const gone = DURATION - 0.13;
  const peakSec = activeDur * peakFrac;

  if (rays > 0) {
    const rayTotal = Math.max(1, Math.round(rays));
    const emitWin = Math.max(0.08, peakSec * 0.6);
    const maxLife = Math.max(0.16, Math.min(0.32, gone - 0.06 - emitWin));
    fx.sprites({
      name: 'rays',
      sprite: 'spark',
      at: 0.06,
      emit: emitWin,
      count: rayTotal * n,
      life: [maxLife * 0.55, maxLife],
      from: { shape: 'ring', r: reach * centerClear * 0.9 },
      speed: calm ? [1.2, 2.2] : [3.4 * (reach / 2.8), 6.2 * (reach / 2.8)],
      gravity: 2.4,
      drag: 4.2,
      size: pix ? [0.06, 0.095] : [0.055, 0.095],
      aspect: pix ? [1.1, 1.3] : [2.8, 4.8],
      sizeOver: keys([0, 0.3], [0.18, 1], [0.76, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.25),
      color: own('rays') ? ['primary', 'secondary'] : [hot('rays'), 'primary', 'accent'],
      glow: soft ? 0.95 : 0.2,
    });
  }

  // ---- 5. Optical bokeh/dust specks settling gently in the frame (real gravity so forces-kept & floor-kept hold) ----
  if (motes > 0) {
    const moteTotal = Math.max(1, Math.round(motes));
    const emitWin = Math.max(0.1, peakSec * 0.65);
    const maxLife = Math.max(0.18, Math.min(0.36, gone - 0.08 - emitWin));
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0.08,
      emit: emitWin,
      count: moteTotal * n,
      life: [maxLife * 0.58, maxLife],
      from: { shape: 'ring', r: reach * 0.55 },
      speed: calm ? [0.4, 1.0] : [0.9, 2.2],
      gravity: 4.4,
      drag: 2.2,
      size: pix ? [0.07, 0.11] : [0.08, 0.14],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: own('motes') ? ['primary', 'secondary'] : ['accent', 'secondary', 'primary'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- 6. Dynamic exposure light, subtle camera zoom feel, and mechanical/optical sounds ----
  fx.light({
    name: 'light',
    at: 0,
    dur: activeDur,
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => 1.75 * k * pullCurve(u),
    radius: reach * 1.55,
  });

  if (!calm) {
    fx.feel({ at: 0.06, zoom: 0.07, shake: 0.06 });
  }

  fx.sound('sweep', { at: 0, volume: 0.7 });
  fx.sound('pop', { at: peakSec, volume: 0.45 });
  fx.sound('whoosh', { at: Math.min(activeDur * holdEnd, DURATION - 0.2), volume: 0.55, pitch: 1.25 });
}

export default defineEffect({
  id: 'screen.zoom-burst-radial',
  title: 'Zoom Burst Radial',
  category: 'screen',
  objects: ['barrel'],
  use: 'A camera zoom-burst pull: a knurled lens barrel rolls from wide to tight as radial light streaks fan out from a sharp centre, pause at the far stop, and gather back inward on release. Place on the focal subject or frame centre.',
  find: {
    en: ['zoom burst', 'radial streaks', 'speed lines', 'camera zoom', 'lens pull', 'focus burst', 'impact lines', 'anime zoom', 'shutter'],
    zh: ['变焦爆发', '放射速度线', '径向光束', '镜头拉焦', '聚焦爆发', '速度线'],
  },
  events: ['hit.crit', 'charge.release', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  attack: 0.14,
  extent: 2.85,
  extentMax: 4.55,
  elemental: true,
  source: 'zoom-burst-radial/lens-barrel-pull-ring',
  params: {
    reach: {
      default: 2.8,
      min: 1.7,
      max: 4.2,
      about: 'Outer reach of the radial zoom streaks from the focal centre, in units.',
    },
    streakCount: {
      default: 28,
      min: 12,
      max: 48,
      about: 'Number of radial light streaks fanning out around the frame.',
    },
    ringThrow: {
      default: 1.25,
      min: 0.35,
      max: 2.4,
      about: 'Angle in radians the lens barrel ring turns from wide to tight before releasing.',
    },
    pullSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'How briskly the zoom ring rolls to its far stop: 0.55 is a slow stroke, 1.65 a snap zoom.',
    },
    centerClear: {
      default: 0.34,
      min: 0.18,
      max: 0.52,
      about: 'Clear inner aperture kept sharp around the centre, as a share of the reach.',
    },
    streakWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.75,
      about: 'Thickness of the radial zoom streaks: 0.5 for fine hairlines, 1.75 for bold speed bands.',
    },
    rays: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Radial spark streaks bursting outward during the zoom pull; 0 for none.',
    },
    motes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Optical dust and bokeh specks caught in the lens flare; 0 for none.',
    },
  },
  variants: {
    telephoto: {
      about: 'A classic long-lens telephoto pull: pale silver-blue streaks stretching wide on a slow, measured barrel stroke.',
      colors: ['#dceeff', '#58708a', '#99d1ff', '#ffffff'],
      params: { reach: 3.4, ringThrow: 2.1, pullSpeed: 0.72, streakCount: 36, streakWidth: 0.75 },
    },
    actionSnap: {
      about: 'A punchy arcade snap-zoom: thick golden-amber radial speed lines snapping fast around a tight centre.',
      colors: ['#ffae2b', '#b8321a', '#fff066', '#ffffff'],
      speed: 1.35,
      params: { pullSpeed: 1.55, streakWidth: 1.6, centerClear: 0.24, rays: 32 },
    },
    nightNeon: {
      about: 'A night-street long exposure: vibrant cyan, violet and magenta optical streaks rich with glowing bokeh specks.',
      colors: ['#3df2ff', '#7a2bff', '#ff3ea5', '#ffffff'],
      params: { streakCount: 40, motes: 30, rays: 24, reach: 3.3 },
    },
    darkroom: {
      about: 'A red darkroom safelight burst: deep crimson streaks pulling slowly out from the print centre with no stray sparks.',
      colors: ['#ff4040', '#6e1018', '#ff9e80', '#ffe6e0'],
      speed: 0.82,
      params: { pullSpeed: 0.65, streakWidth: 1.25, rays: 0, motes: 12 },
    },
    compactFocus: {
      about: 'A compact quick lock-on burst: short reach, few clean streaks and a crisp aperture ring for tight focus cues.',
      scale: 0.72,
      speed: 1.3,
      params: { reach: 2.0, streakCount: 16, centerClear: 0.42, rays: 10, motes: 0 },
    },
    widePullback: {
      about: 'A wide-angle pullback: the aperture opens wide and clear around the subject as long pale sky-blue streaks ease far out with no stray sparks, revealing more sky as the camera pulls back.',
      colors: ['#6fc4ff', '#2b5f96', '#b9e6ff', '#ffffff'],
      scale: 1.1,
      params: { reach: 4.0, streakCount: 20, ringThrow: 0.9, pullSpeed: 0.6, centerClear: 0.52, streakWidth: 0.55, rays: 0, motes: 12 },
    },
    flashback: {
      about: 'A faded sepia memory flashback: a slow, warm zoom pushes the scene away and gathers it back into a soft nostalgic glow.',
      colors: ['#e89a48', '#7a4520', '#ffd28a', '#fff3dc'],
      speed: 0.8,
      glow: 1.15,
      params: { reach: 3.3, streakCount: 24, ringThrow: 0.8, pullSpeed: 0.6, centerClear: 0.42, streakWidth: 0.85, rays: 8, motes: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
