import { defineEffect, ease, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shineBand, shineFrame } from '../../shapes/shine-sweep.ts';

type Params = 'width' | 'height' | 'period' | 'sweepTime' | 'angle' | 'bandWidth' | 'echo' | 'sparkles';

// Two seconds: a whole number of frames in both 15 fps (toon) and 12 fps (pixel) stepped themes.
const PERIOD = 2;
const RELEASE = 0.4;
// The rounded box sits inside this share of the quad so glow never touches the quad edge.
const BOX = 0.84;

/** Both versions share one builder; `calm` is the reduced-motion one: a gently breathing centered gleam. */
function make(fx: Fx<Params>, calm: boolean): void {
  const w = fx.p.width;
  const h = fx.p.height;
  const ratio = w / h;
  const quadW = (w * 0.5) / BOX;
  const quadH = (h * 0.5) / BOX;
  const period = fx.p.period;
  const sweepDur = Math.min(fx.p.sweepTime, period * 0.72);
  const sweepShare = sweepDur / period;
  const angle = fx.p.angle;
  // Convert band width from world units into the shape's normalized height space (where box half-height is BOX).
  const toQ = BOX / (h * 0.5);
  const bw = fx.p.bandWidth * toQ;
  const echoRatio = fx.p.echo;
  const corner = Math.min(0.24, 0.24 * Math.min(1, ratio));

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const breathe = pulse(1);
  // Centre the sweep mid-period (u = 0.32 -> 0.64 s at default period), well clear of the loop seam at u = 0/1
  // and well after the release shut-off, so stopping at a period boundary never starts a fresh sweep mid-release.
  const lead = 0.32;
  const endU = Math.min(0.92, lead + sweepShare);
  const spanU = Math.max(0.05, endU - lead);

  // Progress of the main diagonal sweep: -1.15 before start, smoothly -1..+1 across [lead, endU], +1.15 during pause.
  const sweepPos = (u: number): number => {
    if (calm) return 0;
    if (u <= lead) return -1.15;
    if (u >= endU) return 1.15;
    return -1 + 2 * ease.inOut((u - lead) / spanU);
  };
  // Envelope of the sweep band: strictly 0 during the pause so nothing lingers in flat or pixel themes.
  const sweepGain = (u: number): number => {
    if (calm) return 0.65 + 0.35 * breathe(u);
    if (u <= lead || u >= endU) return 0;
    const x = (u - lead) / spanU;
    return Math.min(1, x / 0.08, (1 - x) / 0.08);
  };

  // Trailing companion echo stripe sits just behind the main band, delayed slightly in sweep progress.
  const echoLead = lead + spanU * 0.16;
  const echoEnd = Math.min(0.96, echoLead + spanU * 0.88);
  const echoSpan = Math.max(0.05, echoEnd - echoLead);
  const echoPos = (u: number): number => {
    if (calm) return -0.32;
    if (u <= echoLead) return -1.15;
    if (u >= echoEnd) return 1.15;
    return -1 + 2 * ease.inOut((u - echoLead) / echoSpan);
  };
  const echoGain = (u: number): number => {
    if (calm) return echoRatio * (0.45 + 0.35 * breathe(u));
    if (u <= echoLead || u >= echoEnd) return 0;
    const x = (u - echoLead) / echoSpan;
    return echoRatio * Math.min(1, x / 0.1, (1 - x) / 0.1);
  };

  // 3D-first: the button, card or title is a glossy plaque standing upright in the scene, turned slightly off-axis
  // and leaning a touch back toward the overhead light. Its beveled frame sits on the plaque face, the companion
  // echo glint floats just proud of it, and the main sheen band sweeps across in front, lifting a little further
  // toward the viewer at mid-sweep. All three share one space normal, so they foreshorten and slide past each other
  // as the camera orbits; the corner sparkles drift forward through depth as they live (depthOffset adds to z).
  // Only z and facing are added: 2D hosts ignore both, so the 2D projection is unchanged.
  const facing: [number, number, number] = [-0.1, 0.2, 0.975];
  const face = Math.max(0.06, quadH * 0.24);
  const bandDepth = (u: number): number => {
    const t = Math.min(1, Math.max(0, (sweepPos(u) + 1.15) / 2.3));
    return face * (0.72 + 0.32 * Math.sin(Math.PI * t));
  };

  // Close shrinks and thins cleanly to 0 within 55% of the release (~0.22 s), leaving no pop and zero flat ghosts.
  const closeThin = keys([0, 1], [0.5, 0]);
  const closeSize = keys([0, 1], [0.55, 0]);
  const shapeGlow = flat ? 0 : 0.9;
  const baseRim = pix ? 0.1 : flat ? 0.075 * Math.max(1, 0.8 * fx.look.chunk) : 0.055;
  const rimWidth = baseRim * Math.min(1.25, 0.75 + 0.25 * (1 / Math.min(1, ratio)));

  // ---- 1. Beveled rounded-box trim + travelling edge highlight synced with the sweep.
  fx.shape(shineFrame, {
    name: 'frame', dur: period, size: [quadW, quadH], color: 'secondary', color2: 'core', color3: 'accent',
    pos: [0, 0, -face * 0.35], facing,
    glow: flat ? 0 : 0.65,
    p: {
      ratio, box: BOX, corner, rim: rimWidth, angle,
      pos: sweepPos,
      glint: (u) => (calm ? 0.45 + 0.35 * breathe(u) : sweepGain(u)),
      pulse: breathe,
    },
    close: { size: closeSize, p: { rim: closeThin } },
  });

  // ---- 2. Main diagonal shine band with thin hot centre line, clipped to the rounded box.
  fx.shape(shineBand, {
    name: 'band', dur: period, size: [quadW, quadH], color: 'primary', color2: 'core', color3: 'accent',
    pos: (u: number): [number, number, number] => [0, 0, bandDepth(u)], facing,
    glow: shapeGlow,
    alpha: soft ? (u) => (calm ? 0.55 + 0.3 * breathe(u) : 0.95) : 1,
    p: {
      ratio, box: BOX, corner, angle,
      pos: sweepPos,
      width: (u) => bw * (calm ? 0.85 : 1) * sweepGain(u),
      core: 0.28,
      soft: soft ? 1 : 0,
    },
    close: { size: closeSize, p: { width: closeThin } },
  });

  // ---- 3. Thin trailing companion echo band (gives a classic premium double-stripe glint; 0 for none).
  if (echoRatio > 0) {
    fx.shape(shineBand, {
      name: 'echo', dur: period, size: [quadW, quadH], color: 'accent', color2: 'core', color3: 'secondary',
      pos: [0, 0, face * 0.4], facing,
      glow: flat ? 0 : 0.75,
      alpha: soft ? (u) => (calm ? 0.4 + 0.2 * breathe(u) : 0.8) : 1,
      p: {
        ratio, box: BOX, corner, angle,
        pos: echoPos,
        width: (u) => bw * 0.42 * echoGain(u),
        core: 0.34,
        soft: soft ? 1 : 0,
      },
      close: { size: closeSize, p: { width: closeThin } },
    });
  }

  // ---- 4. Corner star sparkles popped as the diagonal sweep hits the upper-right and lower-left box edges.
  // Gentle negative (buoyant) gravity lets the glints drift upward so the game's gravity and wind reach them.
  if (fx.p.sparkles > 0) {
    const sparkSizeOver = flat ? keys([0, 0.45], [0.22, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.2], [0.22, 1], [1, 0]);
    const sparkAlphaOver = flat ? 1 : fall(0.35);
    const shrinkOut = { size: keys([0, 1], [0.4, 0]) };
    const topHit = lead * period + sweepDur * 0.65;
    const lowHit = lead * period + sweepDur * 0.28;
    const countEach = Math.max(1, Math.round(fx.p.sparkles * 0.5 * fx.intensity));
    const sx = w * 0.38;
    const sy = h * 0.45;
    const flareLife = Math.min(0.24, period * 0.28);
    const glintScale = flat ? 0.78 : 1;

    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: topHit, dur: period, loop: true, count: countEach, emit: 0.08,
      life: [flareLife * 0.65, flareLife], from: { shape: 'line', from: [sx * 0.25, sy], to: [sx, sy] },
      dir: Math.PI / 2, spread: 1.1, speed: [0.35, 0.9], gravity: -1.6, drag: 2.2,
      depthOffset: p => 0.025 + p.r[3] * 0.3 * p.u,
      size: [0.065 * glintScale, 0.11 * glintScale], sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 1, close: shrinkOut,
    });
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: lowHit, dur: period, loop: true, count: countEach, emit: 0.08,
      life: [flareLife * 0.65, flareLife], from: { shape: 'line', from: [-sx, -sy], to: [-sx * 0.25, -sy] },
      dir: Math.PI / 2, spread: 1.1, speed: [0.3, 0.8], gravity: -1.4, drag: 2.2,
      depthOffset: p => 0.02 + p.r[3] * 0.24 * p.u,
      size: [0.055 * glintScale, 0.095 * glintScale], sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
      color: ['core', 'primary', 'secondary'], glow: 1, close: shrinkOut,
    });
  }

  // ---- 5. Subtle travelling light synced with the sweep.
  fx.light({
    name: 'light', dur: period, color: 'primary', radius: Math.max(w, h) * 1.4,
    intensity: (u) => (calm ? 0.35 + 0.2 * breathe(u) : 0.2 + 0.85 * sweepGain(u)),
    close: { alpha: ramp(1, 0, ease.out) },
  });

  fx.sound('sparkle', { at: lead * period, volume: 0.28, pitch: 1.3 });
}

export default defineEffect({
  id: 'ui.shine-sweep',
  title: 'Shine sweep',
  category: 'ui',
  kind: 'sweep',
  objects: ['frame'],
  use: 'A diagonal sheen sweeps across a button, card or title so it looks premium or ready. Place it centred on the surface and stop it when the highlight ends.',
  find: {
    en: ['shine sweep', 'button shine', 'card glint', 'foil sheen', 'ui shimmer', 'ready highlight', 'premium gloss', 'title shine'],
    zh: ['扫光', '按钮扫光', '卡牌高光', '闪卡光泽', '界面流光', '就绪高光'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.5,
  extentMax: 2.6,
  elemental: true,
  params: {
    width: { default: 2.2, min: 1, max: 3.8, about: 'Width of the button, card or title box in units.' },
    height: { default: 0.9, min: 0.45, max: 2.2, about: 'Height of the button, card or title box in units.' },
    period: { default: 2, min: 0.8, max: 2.4, about: 'Seconds between sweeps; 2 repeats cleanly in stepped themes.' },
    sweepTime: { default: 0.48, min: 0.24, max: 0.72, about: 'Seconds the diagonal band takes to cross the box from left to right.' },
    angle: { default: 0.52, min: -1, max: 1, about: 'Tilt of the diagonal band in radians from vertical; 0.52 is about 30 degrees.' },
    bandWidth: { default: 0.34, min: 0.14, max: 0.65, about: 'Width of the sweeping light band in units.' },
    echo: { default: 0.45, min: 0, max: 1, about: 'Width and strength of the thin trailing companion stripe; 0 for none.' },
    sparkles: { default: 6, min: 0, max: 16, about: 'Corner glints popped as the sweep crosses the box edges; 0 for none.' },
  },
  variants: {
    gold: {
      about: 'A gilded foil card shine: warm golden gleam, wider band and lively corner sparkles.',
      colors: ['#ffd24a', '#b86e00', '#fff2a6'], params: { bandWidth: 0.44, echo: 0.7, sparkles: 10 },
    },
    card: {
      about: 'A tall trading-card sheen: portrait box proportions with a steeper diagonal glint.',
      colors: ['#5ce6ff', '#2855ff', '#ff7ae2'], params: { width: 1.45, height: 2.0, angle: 0.68, echo: 0.75 },
    },
    holographic: {
      about: 'A prismatic foil gleam: frequent cyan, violet and rose sweeps with a bold companion stripe.',
      colors: ['#38f2ff', '#9c4dff', '#ff47b6'], params: { period: 1.2, sweepTime: 0.48, echo: 0.95, sparkles: 12 },
    },
    holoCard: {
      about: 'A mint and pink foil sheen crosses a violet trading card as stars sparkle along opposite edges.',
      colors: ['#47ffda', '#864bff', '#ff4fae'],
      parts: { sparkles: { size: 3 } },
      params: { width: 1.5, height: 2.1, period: 2, sweepTime: 0.72, angle: 0.32, bandWidth: 0.36, echo: 1, sparkles: 10 },
    },
    button: {
      about: 'A crisp UI button ready shine: single clean azure-white band across a wide bar with no echo or sparkles.',
      colors: ['#3fb5ff', '#144ec4', '#d8f4ff'], params: { width: 2.6, height: 0.75, bandWidth: 0.24, echo: 0, sparkles: 0 },
    },
    badge: {
      about: 'A compact square emblem gleam: brisk emerald shine crossing a square icon.',
      colors: ['#34e678', '#0c7844', '#d8ff66'], params: { width: 1.2, height: 1.2, period: 1.4, sweepTime: 0.3, bandWidth: 0.3 },
    },
    foilRub: {
      about: 'A frameless bright metallic light band sweeping smoothly across a strip like burnished foil being rubbed.',
      colors: ['#d4e4fa', '#6e829e', '#fff4d6'], glow: 1.2,
      parts: { frame: { off: true } },
      params: { width: 3.0, height: 0.7, period: 1.2, sweepTime: 0.72, angle: 0.35, bandWidth: 0.45, echo: 0.35, sparkles: 0 },
    },
    eyeline: {
      about: 'A soft slanting pink-white glint with tiny corner sparkles sweeps across downcast eyes with no button frame.',
      colors: ['#ff6b9e', '#d92b66', '#ffe9f1'], glow: 2.0,
      parts: { frame: { off: true }, sparkles: { size: 2.8 } },
      params: { width: 3.0, height: 1.4, period: 1.35, sweepTime: 0.72, angle: 0.7, bandWidth: 0.32, echo: 0.8, sparkles: 12 },
    },
    roadSign: {
      about: 'A reflective road-sign sheen: a bright white sweep with small corner glints glides across a wide green-tinted sign with no button frame.',
      colors: ['#7fe6a6', '#0b6e34', '#ffffff'], glow: 2.0,
      parts: { frame: { off: true }, sparkles: { size: 2.8 } },
      params: { width: 3.2, height: 1.5, period: 1.35, sweepTime: 0.72, angle: 0.6, bandWidth: 0.36, echo: 0.9, sparkles: 12 },
    },
    screenGlint: {
      about: 'A wide frameless chrome glint with a white-hot core and soft rim sparkles sweeps diagonally across the whole view.',
      colors: ['#8aa2c0', '#3a485c', '#f2f7ff'], glow: 1.1,
      parts: { frame: { off: true }, sparkles: { size: 3.2 } },
      params: { width: 3.8, height: 2.2, period: 1.0, sweepTime: 0.72, angle: 0.45, bandWidth: 0.6, echo: 0.55, sparkles: 6 },
    },
    prismShield: {
      about: 'Two rainbow prism stripes drift sideways across a square ward shield with an iridescent frame, for a glowing barrier face.',
      colors: ['#22c8ff', '#8a5cff', '#ffb52e', '#ff3f9e'], glow: 0.9,
      parts: {
        frame: { colors: { secondary: '#7a4dff', core: '#c8f8ff', accent: '#22d8d0' } },
        band: { colors: { primary: '#18b8ff', core: '#ff2d9b', accent: '#ffd42a' } },
        echo: { colors: { accent: '#22e070', core: '#ff6a2a', secondary: '#ffe14a' } },
      },
      params: { width: 1.9, height: 2.1, period: 1.1, sweepTime: 0.72, angle: 0.1, bandWidth: 0.58, echo: 1, sparkles: 0 },
    },
    nacre: {
      about: 'A pearlescent nacre shimmer: magenta, violet and teal bands sweep across a wide frameless shell-like surface with tiny floating glints.',
      colors: ['#d1147e', '#f4fff8', '#3a3df0', '#0fb8a0'], glow: 1.4,
      parts: {
        frame: { off: true },
        band: { colors: { primary: '#d1147e', core: '#f4fff8', accent: '#3a3df0' } },
        echo: { colors: { accent: '#0fb8a0', core: '#fff0c0', secondary: '#e6459c' } },
        sparkles: { size: 2.4 },
      },
      params: { width: 3.0, height: 1.9, period: 1.3, sweepTime: 0.72, angle: 0.46, bandWidth: 0.65, echo: 1, sparkles: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
