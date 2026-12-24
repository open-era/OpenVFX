import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { leaderCrosshair, leaderMatte, leaderRing } from '../../shapes/screen-film-leader-countdown.ts';

type Params =
  | 'ringThickness'
  | 'spinSpeed'
  | 'glowStrength'
  | 'leaderRadius'
  | 'holdRatio'
  | 'crosshairLength'
  | 'sprocketScale'
  | 'dustCount';

const DURATION = 1.8;
const DOWN = -Math.PI / 2;
const TOP = Math.PI / 2;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const ringThick = fx.p.ringThickness;
  const spinTurns = calm ? 0 : fx.p.spinSpeed;
  const glowStr = fx.p.glowStrength;
  const R = fx.p.leaderRadius;
  const holdRatio = fx.p.holdRatio;
  const crossLen = fx.p.crosshairLength;
  const sprocketScale = fx.p.sprocketScale;
  const dustCount = fx.p.dustCount;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Timeline:
  // 0 .. fadeInEnd       : ring & crosshair fade/grow up as the reel starts turning
  // 0 .. lockAt          : sweep arm turns `spinTurns` clockwise, crosshair sharpens, ring steadies
  // lockAt .. holdEnd    : crisp sharpened mark holds completely still before countdown begins
  // holdEnd .. vanishAt  : contracts cleanly to 0 before the last frame (zero pop in 12 fps pixel)
  const vanishAt = DURATION - 0.14;
  const closeDur = 0.2;
  const holdEnd = vanishAt - closeDur;
  const holdDur = Math.max(0.16, DURATION * holdRatio);
  const lockAt = Math.max(0.65, holdEnd - holdDur);
  const fadeInEnd = 0.22;

  const bodyScale = (u: number): number => {
    const t = u * DURATION;
    if (t < fadeInEnd) return ease.outCubic(t / fadeInEnd);
    if (t <= holdEnd) return 1;
    if (t >= vanishAt) return 0;
    return 1 - ease.in((t - holdEnd) / Math.max(0.06, vanishAt - holdEnd));
  };

  // Sweep arm rotates clockwise smoothly across the spin phase and settles cleanly at 12 o'clock (TOP = PI/2).
  const sweepAngle = (u: number): number => {
    if (calm) return TOP;
    const t = u * DURATION;
    const p = clamp01(t / Math.max(0.1, lockAt));
    return TOP + TAU * spinTurns * (1 - ease.out(p));
  };

  // Crosshair begins slightly turned & softer while the reel spins up, then sharpens and squares at lockAt.
  const sharpCurve = (u: number): number => {
    const t = u * DURATION;
    return ease.smooth(clamp01(t / Math.max(0.1, lockAt * 0.92)));
  };

  const crossRot = (u: number): number => {
    if (calm) return 0;
    const t = u * DURATION;
    const p = clamp01(t / Math.max(0.1, lockAt * 0.95));
    // Gentle damped reel wobble settling cleanly to 0 radians before the still hold.
    return 0.42 * (1 - ease.outCubic(p)) * Math.cos(p * Math.PI * 2.5);
  };

  // Brief steady lock flash right as the crosshair sharpens and holds still.
  const lockPulse = (u: number): number => {
    const t = u * DURATION;
    if (t < lockAt - 0.06 || t > holdEnd) return 0;
    if (t < lockAt + 0.14) return ease.out(clamp01((t - (lockAt - 0.06)) / 0.1));
    return clamp01(1 - (t - (lockAt + 0.14)) / Math.max(0.12, holdEnd - (lockAt + 0.14))) * 0.65;
  };

  // ---- 1. Cinema projection matte (`leaderField`): circular leader gate, sweeping radar wedge & outer bezel.
  const matteQuad = R / 0.72;
  fx.shape(leaderMatte, {
    name: 'leaderField',
    dur: DURATION,
    size: (u) => (bodyScale(u) <= 0.01 ? 0 : matteQuad),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.25 : 0.08,
    p: {
      radius: 0.72,
      sweepAngle,
      wedgeMix: (u) => (calm ? 0.42 : 0.88 - 0.32 * clamp01((u * DURATION - lockAt) / 0.2)),
      scale: bodyScale,
    },
  });

  // ---- 2. Double concentric target ring & sweeping arm (`targetRing`): steadies into sharp focus.
  const ringQuad = (R * 1.02) / 0.64;
  fx.shape(leaderRing, {
    name: 'targetRing',
    dur: DURATION,
    size: (u) => (bodyScale(u) <= 0.01 ? 0 : ringQuad),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.78 : 0.22,
    p: {
      radius: 0.64,
      thickness: ringThick,
      sweepAngle,
      glowAmt: glowStr,
      lockPulse,
      scale: bodyScale,
    },
  });

  // ---- 3. Sharpening centre crosshair (`crosshair`): fades in soft while turning, sharpens and holds still.
  const crossQuad = (R * Math.max(0.85, crossLen * 1.04)) / 0.74;
  fx.shape(leaderCrosshair, {
    name: 'crosshair',
    dur: DURATION,
    size: (u) => (bodyScale(u) <= 0.01 ? 0 : crossQuad),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.85 : 0.24,
    p: {
      reach: 0.74,
      lineW: Math.max(0.014, ringThick * 0.36),
      rot: crossRot,
      sharp: sharpCurve,
      glowAmt: glowStr,
      scale: bodyScale,
    },
  });

  // ---- 4. 35mm film-gate margin sync bars (`sprocketTicks`): bold flanking sprocket marks steadying on left & right.
  if (sprocketScale > 0.01) {
    const marginX = R * 1.15;
    const barW = (flat ? 0.115 : 0.1) * sprocketScale;
    const tickYOffsets = [-0.54, 0, 0.54];
    const sides = [-1, 1];
    const tickHalfLen = R * 0.18 * sprocketScale;

    for (const side of sides) {
      for (let i = 0; i < tickYOffsets.length; i += 1) {
        const yFrac = tickYOffsets[i] ?? 0;
        const yCenter = yFrac * R;
        const stagger = 0.04 + i * 0.05;
        const dur = Math.max(0.3, vanishAt - stagger);
        fx.ribbon({
          name: 'sprocketTicks',
          at: stagger,
          dur,
          path: (s, u) => {
            const t = stagger + u * dur;
            const pull = calm ? 0 : Math.sin(u * Math.PI * 3.5) * 0.08 * R * (1 - clamp01(t / Math.max(0.1, lockAt)));
            const x = side * marginX;
            const y = yCenter + pull + (s * 2 - 1) * tickHalfLen;
            return [x, y];
          },
          head: (u) => ease.outCubic(clamp01(u / 0.16)),
          tail: 0,
          width: keys([0, 0], [0.12, barW], [0.78, barW], [0.91, 0], [1, 0]),
          taper: () => 1,
          color: i === 1 ? ['accent', 'core', 'accent'] : ['accent', 'primary', 'secondary'],
          alpha: keys([0, 1], [0.82, 1], [0.94, 0], [1, 0]),
          glow: soft ? 0.6 : 0.14,
          segments: 4,
        });
      }
    }
  }

  // ---- 5. Projector dust flecks (`filmDust`): fine motes drifting gently downward through the lamp beam.
  // Driven by real positive gravity so the game's `gravity`, `wind` and `floor` options move them naturally.
  if (dustCount > 0) {
    const dustSizeOver = pix
      ? keys([0, 0.4], [0.15, 1], [0.72, 0.78], [1, 0])
      : keys([0, 0.3], [0.15, 1], [0.78, 0.6], [1, 0]);
    const dustAlphaOver = pix ? undefined : fade(0.08, 0.35);

    fx.sprites({
      name: 'filmDust',
      at: 0.05,
      sprite: 'mote',
      count: Math.max(4, Math.round(dustCount * k * (calm ? 0.5 : 1))),
      emit: Math.max(0.25, lockAt - 0.1),
      life: [0.35, 0.62],
      from: { shape: 'disc', r: R * 0.88 },
      dir: DOWN,
      spread: 0.6,
      speed: [0.15, 0.45],
      gravity: 1.35,
      drag: 1.8,
      wobble: { amp: 0.05, freq: 1.1 },
      size: [0.042, 0.075],
      sizeOver: dustSizeOver,
      alphaOver: dustAlphaOver,
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.82 : 0.25,
    });
  }

  // ---- 6. Projector lamp light (`light`): warms up smoothly, peaks on the steady lock, then dims out.
  fx.light({
    name: 'light',
    dur: DURATION,
    color: 'primary',
    intensity: (u) => bodyScale(u) * (0.55 + 0.45 * sharpCurve(u) + 0.35 * lockPulse(u)) * Math.min(1.5, 0.5 + 0.5 * glowStr),
    radius: R * 2.8 + 1,
  });

  // ---- Audio & camera feel: reel startup hum, sprocket tick, crisp sync beep as the crosshair locks still
  fx.sound('whoosh', { at: 0.02, volume: 0.36, pitch: 0.72 });
  fx.sound('pop', { at: Math.min(0.45, lockAt * 0.5), volume: 0.3, pitch: 1.18 });
  fx.sound('sparkle', { at: lockAt, volume: 0.48, pitch: 1.04 });
  fx.feel({ at: lockAt, shake: 0.04, zoom: 0.02 });
}

export default defineEffect({
  id: 'screen.film-leader-countdown',
  title: 'Film Leader Countdown',
  category: 'screen',
  kind: 'hud',
  objects: [],
  source: 'film-leader-countdown/reel-leader-crosshair-spin',
  use: 'A 35mm cinema film-leader crosshair and concentric target ring fade up, spin into focus and hold sharp before a scene or round begins; play centred on the screen or focus point.',
  find: {
    en: [
      'film leader',
      'countdown',
      'crosshair',
      'cinema reel',
      'projector',
      '35mm',
      'smpte leader',
      'film gate',
      'reel spin',
    ],
    zh: ['胶片片头', '倒计时', '电影十字准星', '放映机', '胶片卷轴', '片头环'],
  },
  events: ['level.start', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  // At max leaderRadius 2.35, crosshairLength 1.22 and sprocketScale 1.5, the crosshair quad reaches 4.03 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    ringThickness: {
      default: 0.052,
      min: 0.024,
      max: 0.105,
      about: 'Thickness of the double concentric film-leader target rings in uv units: 0.024 is a hairline, 0.105 a bold band.',
    },
    spinSpeed: {
      default: 1.5,
      min: 0.5,
      max: 3.5,
      about: 'Turns the sweeping reel arm makes before steadying and locking upright at 12 o\'clock.',
    },
    glowStrength: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and projector-lamp halo reach around the leader ring and sharpening crosshair.',
    },
    leaderRadius: {
      default: 1.55,
      min: 0.95,
      max: 2.35,
      about: 'Radius of the circular film-leader projection frame in units.',
    },
    holdRatio: {
      default: 0.24,
      min: 0.1,
      max: 0.45,
      about: 'Share of the duration the sharpened crosshair and ring hold completely still before clearing.',
    },
    crosshairLength: {
      default: 1,
      min: 0.55,
      max: 1.22,
      about: 'Reach of the four crosshair reticle arms relative to the target ring radius.',
    },
    sprocketScale: {
      default: 1,
      min: 0,
      max: 1.5,
      about: 'Size of the 35mm sprocket-margin sync ticks flanking the leader frame; 0 for none.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Projector dust motes and film flecks drifting through the lamp beam; 0 for none.',
    },
  },
  variants: {
    classicSilver: {
      about: 'A vintage 35mm silver-halide cinema leader with fine hairline rings, warm lamp highlights and heavy projector dust.',
      colors: ['#cfd8e6', '#303847', '#ffd27a'],
      params: { ringThickness: 0.032, dustCount: 30, holdRatio: 0.36 },
    },
    technicolor: {
      about: 'A vivid mid-century broadcast leader with bold cyan-and-coral rings, fast reel spin and strong lamp glow.',
      colors: ['#00d9e8', '#263a6e', '#ff4d79'],
      params: { ringThickness: 0.09, spinSpeed: 2.8, glowStrength: 1.5 },
    },
    archivalAmber: {
      about: 'A slow warm sepia-amber darkroom test leader with broad projector bloom, heavy sprockets and a long still hold.',
      colors: ['#ffae38', '#4f2a14', '#fff0a6'],
      speed: 0.75,
      params: { glowStrength: 1.6, holdRatio: 0.42, sprocketScale: 1.35 },
    },
    broadcastTest: {
      about: 'A crisp modern emerald-and-slate calibration reticle with steady spin, no sprocket bars and no drifting film dust.',
      colors: ['#32e082', '#1d3f35', '#d4ffe8'],
      params: { ringThickness: 0.045, spinSpeed: 0.9, sprocketScale: 0 },
      parts: { filmDust: { off: true } },
    },
    rapidCue: {
      about: 'A brisk reel-changeover cue mark: compact crimson target firing a rapid spin sweep with a short lock beat.',
      colors: ['#ff3b5c', '#40182d', '#ffd6e0'],
      speed: 1.4,
      params: { leaderRadius: 1.15, spinSpeed: 3.4, holdRatio: 0.14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
