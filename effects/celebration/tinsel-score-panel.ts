import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { scorePanel, tinselGlint } from '../../shapes/score-panel.ts';

const DURATION = 2.4;
const WIND_START = 0.14;
const EXIT = 0.5;
const GONE = DURATION - 0.06;
const EXIT_START = DURATION - EXIT;
const PANEL_INSET = 0.8;

type Params =
  | 'coilTurns'
  | 'thickness'
  | 'slack'
  | 'panelWidth'
  | 'panelHeight'
  | 'windTime'
  | 'glitter'
  | 'twinkles'
  | 'glintSize';

const FRONT_PAINT: readonly (readonly Role[])[] = [
  ['core', 'primary', 'secondary'],
  ['accent', 'primary', 'secondary'],
];
const BACK_PAINT: readonly Role[] = ['secondary', 'primary', 'accent'];

export default defineEffect({
  id: 'celebration.tinsel-score-panel',
  title: 'Tinsel coils around score panel',
  category: 'celebration',
  use: 'Play on a results or score screen to wrap a glittering tinsel garland around the score panel and finish with a star gleam.',
  find: {
    en: [
      'tinsel coils around score panel',
      'glittering garland winds around a scoreboard',
      'christmas tinsel wraps the score board',
      'festive garland spirals around a panel',
      'tinsel and sparkles for a high score screen',
    ],
    zh: ['彩带缠绕计分板', '亮片花环绕记分牌', '圣诞彩条裹住分数面板', '金葱丝带卷在得分面板周围', '计分板彩带闪烁'],
  },
  events: ['score.gain', 'level.complete', 'victory'],
  timing: 'once', duration: DURATION, extent: 2.2, extentMax: 3.0,
  kind: 'cord', objects: ['panel'],
  params: {
    coilTurns: { default: 3, min: 1.5, max: 5, about: 'How many times the tinsel winds around the panel.' },
    thickness: { default: 0.17, min: 0.1, max: 0.26, about: 'Width of the tinsel band in units.' },
    slack: { default: 0.12, min: 0.05, max: 0.24, about: 'How far the tinsel loops clear of the panel edge.' },
    panelWidth: { default: 3, min: 2.2, max: 3.8, about: 'Full width of the score panel in units.' },
    panelHeight: { default: 2, min: 1.5, max: 2.6, about: 'Full height of the score panel in units.' },
    windTime: { default: 1.1, min: 0.5, max: 1.7, about: 'Seconds the garland takes to wind from one edge to the other.' },
    glitter: { default: 96, min: 24, max: 180, about: 'Number of glitter flakes drifting around the panel, 0 for none.' },
    twinkles: { default: 16, min: 6, max: 32, about: 'Number of star glints that flare on the tinsel.' },
    glintSize: { default: 0.13, min: 0.08, max: 0.2, about: 'Half-size of the glitter flakes and star glints in units.' },
  },
  variants: {
    crimsonGold: {
      about: 'A rich crimson and gold garland winds slowly with extra turns and heavy sparkle.',
      colors: ['#ff3b4e', '#7d1024', '#ffd05a', '#fff3c4'],
      params: { coilTurns: 4, thickness: 0.22, windTime: 1.35, glitter: 130, twinkles: 24, glintSize: 0.16 },
      speed: 1.05,
    },
    frostSilver: {
      about: 'A pale icy blue tinsel laces the panel in fewer, finer turns with a quick chill shimmer.',
      colors: ['#9fe6ff', '#255f9c', '#e8fbff', '#ffffff'],
      params: { coilTurns: 2, thickness: 0.11, slack: 0.18, windTime: 0.65, glitter: 60, twinkles: 11, glintSize: 0.1 },
      speed: 1.15,
    },
    garlandOnly: {
      about: 'A minimal gold garland with no panel, for a game that draws its own scoreboard.',
      colors: ['#ffbe3d', '#a34c12', '#fff0a8', '#ffffff'],
      params: { coilTurns: 2.5, thickness: 0.2, slack: 0.09, windTime: 0.9, glitter: 45, twinkles: 12 },
      parts: { panel: { off: true } },
    },
    grand: {
      about: 'A larger, grander silver and violet presentation with dense turns and a long winding.',
      colors: ['#e5dcff', '#5233a8', '#ffb3f0', '#ffffff'],
      scale: 1.12,
      params: { coilTurns: 4.5, thickness: 0.24, windTime: 1.5, glitter: 150, twinkles: 28, glintSize: 0.18 },
    },
  },
  build: make(false),
  reduced: make(true),
});

function make(calm: boolean) {
  return (fx: Fx<Params>) => {
    const { coilTurns, thickness, slack, panelWidth, panelHeight, windTime, glitter, twinkles, glintSize } = fx.p as Record<Params, number>;
    const A = panelWidth * 0.5;
    const B = panelHeight * 0.5;
    const Rx = A + slack;
    const Ry = B + slack;

    // The panel pops in, holds while the garland winds, and collapses away at the end.
    const exitAt = (t: number) => clamp01((t - EXIT_START) / (GONE - EXIT_START));
    const shrink = (t: number) => 1 - ease.inOut(exitAt(t));
    const openAt = (t: number) => clamp01(t / 0.32);
    const panelScale = (t: number) => (calm ? ease.outCubic(clamp01(t / 0.24)) : ease.outBack(openAt(t))) * shrink(t);

    const panelSizeAt = (t: number) => {
      const s = panelScale(t);
      return s < 0.08 ? 0 : s;
    };
    const panelSizeX = (u: number) => (A * panelSizeAt(u * DURATION)) / PANEL_INSET;
    const panelSizeY = (u: number) => (B * panelSizeAt(u * DURATION)) / PANEL_INSET;

    // The tinsel is a three-dimensional helix around the standing panel: it climbs along y while it circles the
    // panel's vertical axis, crossing z from the front (+depth) to the back (-depth) at the side edges.
    // Splitting it where z crosses zero gives the front passes drawn over the panel and the back passes tucked
    // behind it, so each front turn reads as a band wrapped across the face.
    const dir = fx.rand.sign();
    const yDir = fx.rand.sign();
    const theta0 = -Math.PI / 2 + fx.rand.range(-0.28, 0.28);
    const theta1 = theta0 + TAU * coilTurns;
    const span = theta1 - theta0;
    const phase = fx.rand.range(0, TAU);
    const point = (theta: number, T: number): Vec2 => {
      const t = (theta - theta0) / span;
      const breathe = calm ? 0 : 0.02 * Math.sin(phase + T * 2.2);
      const k = Math.max(0.0001, shrink(T));
      return [dir * (Rx + breathe) * Math.sin(theta) * k, yDir * Ry * (2 * t - 1) * k];
    };

    const cuts: number[] = [];
    const mFirst = Math.floor((theta0 - Math.PI * 0.5) / Math.PI) - 1;
    const mLast = Math.ceil((theta1 - Math.PI * 0.5) / Math.PI) + 1;
    for (let m = mFirst; m <= mLast; m += 1) {
      const th = Math.PI * 0.5 + m * Math.PI;
      if (th > theta0 + 1e-6 && th < theta1 - 1e-6) cuts.push(th);
    }
    const bounds = [theta0, ...cuts, theta1];
    const passes: { a: number; b: number; front: boolean; t0: number; t1: number }[] = [];
    for (let i = 0; i + 1 < bounds.length; i += 1) {
      const a = bounds[i]!;
      const b = bounds[i + 1]!;
      const mid = (a + b) * 0.5;
      passes.push({ a, b, front: Math.cos(mid) > 0, t0: (a - theta0) / span, t1: (b - theta0) / span });
    }

    const passLayer = (p: { a: number; b: number; front: boolean; t0: number; t1: number }, index: number) => {
      const sweep = calm ? 0.18 : Math.max(0.07, (p.t1 - p.t0) * windTime);
      const at = calm ? 0.08 + (p.front ? 0 : 0.025) : WIND_START + p.t0 * windTime;
      const dur = DURATION - at;
      const back = !p.front;
      fx.ribbon({
        name: 'tinsel',
        at,
        dur,
        path: (s, u) => point(p.a + s * (p.b - p.a), at + u * dur),
        head: u => clamp01((u * dur) / sweep),
        tail: u => ease.smooth(exitAt(at + u * dur)),
        width: u => thickness * (back ? 0.78 : 1) * Math.max(0.0001, shrink(at + u * dur)),
        taper: () => 1,
        color: back ? BACK_PAINT : FRONT_PAINT[index % FRONT_PAINT.length]!,
        alpha: 1,
        glow: back ? 0.34 : 0.72,
        segments: 14,
      });
    };

    // Back passes first, then the panel, then the front passes and the sparkle.
    passes.filter((p) => !p.front).forEach((p, i) => passLayer(p, i));

    fx.shape(scorePanel, {
      name: 'panel',
      dur: DURATION,
      pos: [0, 0] as const,
      size: [panelSizeX, panelSizeY] as const,
      color: 'accent',
      color2: 'secondary',
      color3: 'primary',
      glow: 0.16,
      p: {
        cut: 0.2,
        frame: 0.12,
        shine: calm ? 0.12 : (u: number) => -1.15 + 2.3 * ease.inOut(clamp01((u * DURATION - 0.04) / (DURATION * 0.86))),
      },
    });

    passes.filter((p) => p.front).forEach((p, i) => passLayer(p, i));

    // Glitter flakes float in a real volume around the panel: a box of thickness in z with depth eddies.
    const gCount = Math.round(glitter * fx.intensity);
    if (gCount > 0) {
      const boxW = panelWidth + 2 * slack + 0.1;
      const boxH = panelHeight + 2 * slack + 0.1;
      const emit = Math.max(0.3, Math.min(windTime * 0.8 + 0.2, DURATION - 0.28 - 0.88));
      fx.field({
        name: 'glitter',
        at: 0.2,
        emit,
        sprite: 'mote',
        count: gCount,
        from3d: { shape: 'box', w: boxW, h: boxH, d: 0.5 },
        life: calm ? [0.5, 0.86] : [0.42, 0.84],
        speed: calm ? [0.04, 0.2] : [0.06, 0.55],
        drag: 2.4,
        gravity: 0.8,
        ...(calm ? {} : { flow: { strength: 0.18, scale: 0.6, scroll: 0.9, z: 0.22 } }),
        size: [glintSize * 0.24, glintSize * 0.52] as const,
        sizeOver: u => Math.sin(Math.PI * u) ** 0.8,
        alphaOver: u => Math.min(1, u * 8) * Math.min(1, (1 - u) * 8),
        rot: [0, TAU] as const,
        spin: calm ? 0 : ([-2.4, 2.4] as const),
        color: ['core', 'accent', 'primary'],
        glow: 0.78,
      });
    }

    // Star glints flare across the panel and the garland, each with a little depth spread in 3D hosts.
    const tCount = Math.round(twinkles * fx.intensity);
    const tEmit = Math.max(0.25, Math.min(windTime * 0.75 + 0.2, DURATION - 0.34 - 0.48));
    fx.sprites({
      name: 'gleam',
      sprite: 'flare',
      count: tCount,
      at: 0.26,
      emit: tEmit,
      from: { shape: 'box', w: panelWidth + slack, h: panelHeight + slack },
      depth: 0.46,
      life: calm ? [0.32, 0.5] : [0.26, 0.48],
      speed: 0,
      size: [glintSize * 0.6, glintSize * 1.15] as const,
      sizeOver: u => Math.sin(Math.PI * u) ** 1.2,
      rot: calm ? 0 : ([-0.35, 0.35] as const),
      spin: calm ? 0 : ([-1.2, 1.2] as const),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });

    // A final four-point gleam where the garland finishes its last turn.
    const endPoint = point(theta1, WIND_START + windTime);
    const glintAt = calm ? 0.55 : WIND_START + windTime;
    const glintDur = Math.max(0.24, Math.min(0.46, GONE - glintAt));
    fx.shape(tinselGlint, {
      name: 'gleam',
      at: glintAt,
      dur: glintDur,
      pos: [endPoint[0], endPoint[1]] as const,
      size: u => glintSize * 3.1 * Math.sin(Math.PI * u) ** 0.75,
      rot: u => (calm ? 0 : 0.3 * u),
      color: 'core',
      color2: 'accent',
      glow: 0.85,
    });

    fx.sound('pop', { at: 0.02, pitch: calm ? 1.12 : 1.3, volume: 0.34 });
    fx.sound('sweep', { at: WIND_START, pitch: 1.1, volume: 0.26 });
    fx.sound('sparkle', { at: WIND_START + 0.04, pitch: 1.35, volume: 0.3 });
    fx.sound('chime', { at: glintAt, pitch: 1.18, volume: 0.5 });
  };
}
