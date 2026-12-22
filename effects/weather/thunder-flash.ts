import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { distantBolt, stormRidge, thunderSky } from '../../shapes/thunder-sky.ts';

type Param = 'brightness' | 'bolt' | 'rumbleDelay' | 'falloff' | 'clouds' | 'boltJag' | 'boltHeight' | 'pulseGap';

/** Total play duration in seconds: holds both flickers, receding sky afterglow and the delayed thunder rumble. */
const DURATION = 0.92;
/** First quick flicker length, in seconds. */
const PULSE1 = 0.085;
/** Second, longer main pulse core length, in seconds. */
const PULSE2_CORE = 0.2;

/**
 * Distant lightning illuminating the whole sky. `calm` is the reduced-motion version: drops rapid flickering flashes
 * and camera shake, leaving a single gentle horizon cloud sheen, calm distant bolt silhouette, and the thunder rumble.
 */
function thunderFlash(fx: Fx<Param>, calm: boolean): void {
  const bright = fx.p.brightness;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const stepped = soft ? 0 : 1;
  const gap = fx.p.pulseGap;
  const p2At = PULSE1 + gap;
  // Second pulse + smooth atmospheric sky afterglow, safely finished well before DURATION.
  const p2Dur = Math.min(0.46, DURATION - p2At - 0.14);
  const peakFrac = Math.min(0.45, PULSE2_CORE / p2Dur);

  // Seeded horizontal strike focus along the horizon, shared by sky epicentre, backlit cloud crest and distant bolt.
  const focusUvX = fx.rand.range(-0.34, 0.34);
  const boltX = focusUvX * 2.15;
  const boltLean = fx.rand.range(-0.6, 0.6);

  // ---- 1. Whole-screen sky brightening (top-heavy, fading toward bottom, storm cloud billows).
  // Split into two separate flash: true post layers (0.085 s quick pre-flash, then longer 0.20 s main pulse + decay)
  // so the core's runtime flash limiter accurately counts each pulse and keeps stacked plays WCAG 2.3.1 safe.
  const skyPeak = Math.min(0.88, 0.84 * bright * (0.88 + 0.12 * k));
  if (calm) {
    // Reduced motion: single gentle atmospheric upper-sky tint held below the WCAG 0.1 luminance flash threshold,
    // never marked flash: true and never flickering.
    fx.post(thunderSky, {
      name: 'skyFlash', at: 0, dur: 0.65, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: keys([0, 0], [0.24, 0.22 * bright], [0.58, 0.18 * bright], [1, 0]),
      p: { falloff: fx.p.falloff, clouds: fx.p.clouds, focusX: focusUvX, crown: 0.55, stepped },
    });
  } else {
    fx.post(thunderSky, {
      name: 'skyFlash', at: 0, dur: PULSE1, flash: true, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: keys([0, 0.22 * skyPeak], [0.22, 0.78 * skyPeak], [0.7, 0.64 * skyPeak], [1, 0]),
      p: { falloff: fx.p.falloff, clouds: fx.p.clouds, focusX: focusUvX, crown: 0.62, stepped },
    });
    fx.post(thunderSky, {
      name: 'skyFlash', at: p2At, dur: p2Dur, flash: true, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: keys([0, 0.2 * skyPeak], [0.1, skyPeak], [peakFrac, 0.9 * skyPeak], [peakFrac + 0.28, 0.36 * skyPeak], [1, 0]),
      p: { falloff: fx.p.falloff, clouds: fx.p.clouds, focusX: focusUvX, crown: 0.82, stepped },
    });
  }

  // ---- 2. Distant jagged bolt silhouette near the horizon (drawn behind the cumulus cloud bank, toggled by bolt param).
  const cloudW = (2.25 + 0.6 * fx.p.clouds) * (1 + 0.08 * (k - 1));
  const cloudH = (0.86 + 0.36 * fx.p.clouds) * (1 + 0.08 * (k - 1));
  const cloudPosY = -0.82;
  const boltAmt = fx.p.bolt;
  if (boltAmt > 0.01) {
    const bH = fx.p.boltHeight * (1 + 0.08 * (k - 1));
    const bBaseY = cloudPosY + cloudH * 0.14;
    const bHalfH = bH * 0.58;
    const bCenterY = bBaseY + bHalfH * 0.8;
    const bHalfW = (0.82 + 0.54 * fx.p.boltJag) * (1 + 0.06 * (k - 1));
    const boltW = (0.044 + 0.026 * boltAmt) * (soft ? 1 : Math.max(1.25, fx.look.chunk * 0.85)) * (0.75 + 0.25 * bright);
    const forks = fx.p.boltJag < 0.24 ? 0 : fx.p.boltJag < 0.5 ? 1 : 2;

    // The main stroke follows six kinks. The channel recedes behind the bank;
    // each side branch starts at its own joint and peels away in depth.
    const { boltJag } = fx.p as Record<'boltJag', number>;
    const channel: Vec3[] = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      const sway = Math.sin(Math.PI * t) * boltJag * bHalfW;
      const kink = fx.rand.range(-0.38, 0.38) + (i % 2 ? -0.18 : 0.18);
      return [boltX + boltLean * (t - 0.5) * 0.44 * bHalfW + kink * sway,
        bCenterY + (t - 0.5) * 1.56 * bHalfH,
        -0.16 - 0.42 * t * bHalfH + fx.rand.range(-0.6, 0.6) * sway];
    });
    const along = (points: Vec3[]) => (s: number): Vec3 => {
      const f = s * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(f));
      const a = points[i]!, b = points[i + 1]!;
      return [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i), a[2] + (b[2] - a[2]) * (f - i)];
    };
    const path = along(channel);
    const side = fx.rand.range(0, 1) < 0.5 ? 1 : -1;
    const branches = Array.from({ length: forks }, (_, i) => {
      const root = channel[4 - i]!;
      const dx = (i === 0 ? side : -side) * bHalfW;
      const a = fx.rand.range(0, 1), b = fx.rand.range(0, 1);
      const dz = -0.23 * dx;
      const mid: Vec3 = [root[0] + dx * (0.16 + 0.18 * boltJag * a), root[1] - bHalfH * (0.18 + 0.09 * b), root[2] + dz * 0.36];
      const tip: Vec3 = [mid[0] + dx * (0.13 + 0.16 * boltJag * b), mid[1] - bHalfH * (0.20 + 0.1 * a), root[2] + dz];
      return along([root, mid, tip]);
    });
    const stroke = (at: number, dur: number, alpha: (u: number) => number, width: (u: number) => number,
      reach: (u: number) => number, count: number, glow: number, corona: number): void => {
      const common = { name: 'bolt', at, dur, alpha, glow };
      const trunk = { ...common, path, segments: 36, tail: (u: number) => 1 - reach(u), head: 1,
        taper: (s: number) => 0.72 + 0.48 * Math.min(1, s * 10, (1 - s) * 8) };
      const w = (u: number): number => width(u) * bHalfW * (soft ? 1.28 : 1);
      if (soft) fx.ribbon({ ...trunk, width: u => w(u) * 6.5, color: 'accent', alpha: u => alpha(u) * corona * 0.62 });
      for (let i = 0; i < count; i++) {
        fx.ribbon({ ...common, path: branches[i]!, segments: 12, color: ['primary', 'accent'],
          width: u => w(u) * (soft ? 2.4 : 1.44) * Math.min(1, Math.max(0, (reach(u) - (2 + i) / 6) * 8)),
          taper: s => 1 - 0.5 * Math.max(0, (s - 0.55) / 0.45) });
      }
      fx.ribbon({ ...trunk, width: u => w(u) * 2.24, color: 'primary' });
      fx.ribbon({ ...trunk, width: u => w(u) * 1.04, color: 'core' });
    };
    if (calm) {
      stroke(0.05, 0.5,
        soft ? keys([0, 0], [0.2, 0.9 * boltAmt * bright], [0.7, 0.78 * boltAmt * bright], [1, 0]) : keys([0, 1], [0.92, 1], [1, 0]),
        keys([0, 0], [0.18, boltW * 0.88], [0.72, boltW * 0.78], [0.95, 0], [1, 0]),
        () => 1, forks, soft ? 0.9 : 0.25, 0.75 * bright);
    } else {
      // Brief distant silhouette during pulse 1, then a sharper, forked horizon bolt during the longer pulse 2.
      fx.shape(distantBolt, {
        name: 'bolt', at: 0, dur: PULSE1, pos: [boltX, bCenterY, -0.16 - 0.21 * bHalfH], facing: 'upright', size: [bHalfW, bHalfH],
        color: 'core', color2: 'primary', color3: 'accent',
        alpha: soft ? keys([0, 0.5], [0.22, 0.88 * boltAmt * bright], [0.78, 0.7 * boltAmt * bright], [1, 0]) : keys([0, 1], [0.9, 1], [1, 0]),
        glow: soft ? 0.95 : 0.25,
        p: {
          jag: fx.p.boltJag,
          width: keys([0, boltW * 0.58], [0.22, boltW * 0.85], [0.78, boltW * 0.58], [1, 0]),
          forks: Math.min(1, forks), reach: ramp(0.75, 1, ease.out), glowAmt: soft ? 0.82 * bright : 0, lean: boltLean,
        },
      });
      const bolt2Dur = Math.min(0.24, p2Dur * 0.62);
      stroke(p2At, bolt2Dur,
        soft ? keys([0, 0.65], [0.14, Math.min(1, 1.08 * boltAmt * bright)], [0.68, 0.88 * boltAmt * bright], [1, 0]) : keys([0, 1], [0.92, 1], [1, 0]),
        keys([0, boltW * 0.7], [0.14, boltW], [0.68, boltW * 0.84], [0.94, 0], [1, 0]),
        keys([0, 0.68], [0.14, 1], [1, 1]), forks, soft ? 1 : 0.25, bright);
    }
  }

  // ---- 3. Backlit distant cumulus storm-cloud bank along the horizon (drawn in front of bolt base so bolt drops behind clouds!).
  // Longer rumbleDelay means a more distant storm: the backlit horizon cloud rim lingers slightly longer as the sound travels.
  const farFrac = (fx.p.rumbleDelay - 0.15) / (0.78 - 0.15);
  const ridgeFocusUv = Math.max(-0.55, Math.min(0.55, boltX / cloudW));
  const cloudDur = Math.min(0.77, Math.max(p2At + PULSE2_CORE + 0.12, 0.62 + 0.15 * farFrac));
  const ct = (sec: number): number => Math.min(1, Math.max(0, sec / cloudDur));

  const ridgeReveal = calm
    ? keys([0, 0.3], [0.18, 0.96], [0.72, 0.88], [0.94, 0], [1, 0])
    : keys(
      [0, 0.82],
      [ct(0.03), 0.95],
      [ct(PULSE1), 0.72],
      [ct(p2At), 0.72],
      [ct(p2At + 0.04), 1],
      [ct(p2At + PULSE2_CORE), 0.96],
      [ct(cloudDur - 0.12), 0.58],
      [ct(cloudDur - 0.04), 0],
      [1, 0],
    );
  const ridgeRim = calm
    ? keys([0, 0.04], [0.22, 0.095 * bright], [0.7, 0.08 * bright], [0.94, 0], [1, 0])
    : keys(
      [0, 0.055 * bright],
      [ct(0.03), 0.11 * bright],
      [ct(PULSE1 + 0.02), 0.045 * bright],
      [ct(p2At), 0.045 * bright],
      [ct(p2At + 0.04), 0.13 * bright],
      [ct(p2At + PULSE2_CORE), 0.11 * bright],
      [ct(cloudDur - 0.06), 0.03 * bright],
      [1, 0],
    );
  const ridgeAlpha = soft
    ? (calm
      ? keys([0, 0], [0.18, 0.76 * bright], [0.7, 0.56 * bright], [1, 0])
      : keys(
        [0, 0.62 * bright],
        [ct(0.03), 0.96 * bright],
        [ct(PULSE1 + 0.02), 0.34 * bright],
        [ct(p2At), 0.32 * bright],
        [ct(p2At + 0.04), Math.min(1, 1.05 * bright)],
        [ct(p2At + PULSE2_CORE), 0.9 * bright],
        [ct(cloudDur - 0.08), 0.28 * bright],
        [1, 0],
      ))
    : keys([0, 1], [0.95, 1], [1, 0]);

  fx.shape(stormRidge, {
    name: 'clouds', at: 0, dur: cloudDur, pos: [0, cloudPosY, 0.08], facing: 'upright', size: [cloudW, cloudH],
    color: 'secondary', color2: 'primary', color3: 'accent', alpha: ridgeAlpha, glow: soft ? 0.5 : 0.12,
    p: { reveal: ridgeReveal, rim: ridgeRim, focusX: ridgeFocusUv, billow: fx.p.clouds, soft: soft ? 1 : 0 },
  });

  // ---- 4. Ionized cloud-top static glints flashing along the storm crest and drifting down with real gravity.
  const glintCount = Math.max(3, Math.round((4 + 7 * fx.p.clouds) * fx.intensity * (0.7 + 0.3 * bright)));
  const glintSize = soft ? [0.085, 0.15] as const : [0.055, 0.09] as const;
  const glintOrigin = { shape: 'line' as const, from: [-cloudW * 0.48, cloudPosY + cloudH * 0.26] as const, to: [cloudW * 0.48, cloudPosY + cloudH * 0.26] as const };
  const glintShrink = keys([0, 0.25], [0.18, 1], [0.68, 0.8], [1, 0]);
  const glintAlpha = keys([0, 1], [0.82, 1], [1, 0]);

  if (calm) {
    fx.sprites({
      name: 'glints', at: 0.08, sprite: 'mote', count: Math.max(3, Math.round(glintCount * 0.5)), emit: 0.14,
      life: [0.22, 0.32], from: glintOrigin, dir: Math.PI / 2, spread: 0.9, speed: [0.12, 0.38], gravity: 1.5, drag: 2.4,
      depthOffset: p => 0.08 + (p.r[3] - 0.5) * cloudH * (0.36 + 0.32 * p.u),
      size: glintSize, sizeOver: glintShrink, alphaOver: glintAlpha, color: ['accent', 'primary', 'secondary'], glow: 0.85,
    });
  } else {
    fx.sprites({
      name: 'glints', at: 0, sprite: 'mote', count: Math.max(2, Math.round(glintCount * 0.4)), emit: 0.02,
      life: [0.06, 0.085], from: glintOrigin, dir: Math.PI / 2, spread: 1.0, speed: [0.18, 0.5], gravity: 2.0, drag: 2.4,
      depthOffset: p => 0.08 + (p.r[3] - 0.5) * cloudH * (0.36 + 0.32 * p.u),
      size: glintSize, sizeOver: glintShrink, alphaOver: glintAlpha, color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.sprites({
      name: 'glints', at: p2At, sprite: 'mote', count: glintCount, emit: 0.1,
      life: [0.18, 0.28], from: glintOrigin, dir: Math.PI / 2, spread: 1.1, speed: [0.22, 0.65], gravity: 2.2, drag: 2.2,
      depthOffset: p => 0.08 + (p.r[3] - 0.5) * cloudH * (0.36 + 0.32 * p.u),
      size: glintSize, sizeOver: glintShrink, alphaOver: glintAlpha, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.95,
    });
  }

  // ---- 5. Ambient overhead sky light pulsing in sync with the flashes.
  const lightI = 1.9 * bright * k;
  if (calm) {
    fx.light({
      name: 'light', at: 0, dur: 0.65, pos: [boltX, 1.4], color: 'primary', radius: 9,
      intensity: keys([0, 0], [0.25, lightI * 0.55], [0.65, lightI * 0.4], [1, 0]),
    });
  } else {
    fx.light({
      name: 'light', at: 0, dur: PULSE1, pos: [boltX, 1.4], color: 'primary', radius: 9,
      intensity: keys([0, 0.3 * lightI], [0.25, 0.75 * lightI], [1, 0]),
    });
    fx.light({
      name: 'light', at: p2At, dur: p2Dur, pos: [boltX, 1.4], color: 'primary', radius: 10,
      intensity: keys([0, 0.3 * lightI], [0.12, lightI], [peakFrac, 0.85 * lightI], [1, 0]),
    });
  }

  // ---- 6. Delayed low thunder rumble and slow, soft camera shake.
  const rumbleAt = Math.min(DURATION - 0.1, fx.p.rumbleDelay);
  const rumbleVol = Math.min(1, (0.58 + 0.36 * bright) * (1.06 - 0.16 * farFrac));
  const rumblePitch = 0.8 - 0.14 * farFrac;
  fx.sound('thunder', { at: rumbleAt, pitch: rumblePitch, volume: rumbleVol });
  fx.feel({ at: rumbleAt, shake: 0.14 * bright * k * (1.12 - 0.28 * farFrac) });
  if (rumbleAt + 0.12 < DURATION - 0.02) {
    fx.feel({ at: rumbleAt + 0.12, shake: 0.06 * bright * k * (1.1 - 0.25 * farFrac) });
  }
}

export default defineEffect({
  id: 'weather.thunder-flash',
  title: 'Thunder flash',
  category: 'weather',
  objects: [],
  kind: 'branch',
  use: 'Distant lightning lights up the whole sky over the horizon before a delayed low thunder rumble arrives. Play it centred on the view during a storm or ominous moment.',
  find: {
    en: ['thunder flash', 'distant lightning', 'sheet lightning', 'sky flash', 'storm flash', 'thunder', 'weather lightning', 'horizon lightning'],
    zh: ['雷闪', '远雷', '闪电', '天际闪电', '暴雨闪光', '雷声', '天气'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.6,
  center: [0, 0.25],
  params: {
    brightness: { default: 0.75, min: 0.3, max: 1, about: 'Overall brightness of the sky flash, backlit clouds, bolt and thunder rumble: 0.3 is a dim distant flicker, 1 a vivid storm.' },
    bolt: { default: 1, min: 0, max: 1, about: 'Strength of the distant jagged bolt silhouette near the horizon: 0 for none (sheet lightning behind clouds only), 1 for a crisp bolt.' },
    rumbleDelay: { default: 0.4, min: 0.15, max: 0.78, about: 'Seconds after the first flash before the low thunder rumble and slow, soft camera shake arrive; longer delays also let the distant cloud rim linger.' },
    falloff: { default: 1.35, min: 0.5, max: 2.6, about: 'How steeply the sky brightening fades from the top of the view toward the bottom: 0.5 reaches low to the ground, 2.6 stays high overhead.' },
    clouds: { default: 0.75, min: 0.15, max: 1, about: 'Thickness of the storm-cloud canopy texture and height of the backlit cumulus ridge along the horizon.' },
    boltJag: { default: 0.45, min: 0.12, max: 0.95, about: 'How jagged and forked the distant horizon bolt is: 0.12 is a near-straight streak, 0.95 a wild branching bolt.' },
    boltHeight: { default: 1.8, min: 0.9, max: 2.9, about: 'How tall the distant horizon bolt rises above the cloud ridge, in units.' },
    pulseGap: { default: 0.1, min: 0.04, max: 0.2, about: 'Dark pause between the short first flicker and the longer main illumination, in seconds.' },
  },
  variants: {
    sheet: {
      about: 'Pure sheet lightning behind dense clouds: no visible bolt silhouette, softer overhead glow and a far-off rumble.',
      colors: ['#7ce6ff', '#3a56c4', '#d8f4ff'],
      params: { bolt: 0, clouds: 1, falloff: 1, rumbleDelay: 0.68, brightness: 0.72 },
    },
    closeStorm: {
      about: 'A nearby squall: a tall, fiercely forked bolt, full-sky brilliance and thunder arriving right on its heels.',
      colors: ['#4be2ff', '#2a3cc4', '#b4f2ff'],
      params: { brightness: 1, boltHeight: 2.8, boltJag: 0.9, falloff: 0.65, pulseGap: 0.05, rumbleDelay: 0.16 },
    },
    heat: {
      about: 'Warm summer heat lightning high on a clear horizon: amber-gold upper glow, thin clouds and a quiet distant rumble.',
      colors: ['#ffbe45', '#8c4b24', '#ffe999'],
      volume: 0.55, shake: 0.4,
      params: { brightness: 0.65, falloff: 2.15, clouds: 0.3, bolt: 0.65, boltJag: 0.22, rumbleDelay: 0.74 },
    },
    arcane: {
      about: 'An unnatural violet storm: ultraviolet sky wash and forked amethyst lightning crackling across high clouds.',
      colors: ['#b566ff', '#4a1c94', '#66f0ff'],
      params: { brightness: 0.9, boltHeight: 2.5, boltJag: 0.85, clouds: 0.9, pulseGap: 0.16 },
    },
    dry: {
      about: 'Dry lightning over an open plain: bare horizon with no cloud bank, a stark slender bolt and crisp blue-white flash.',
      colors: ['#6ecbff', '#284a8c', '#d9f2ff'],
      params: { bolt: 1, boltJag: 0.24, boltHeight: 2.2, falloff: 1.5 },
      parts: { clouds: { off: true } },
    },
    rollingThunder: {
      about: 'A slow, distant storm strike in soft blue-white lightning with a long dark pause before a deep rolling thunder rumble arrives, ready to repeat as a looping storm.',
      colors: ['#8fd4ff', '#1e2f66', '#eaf8ff'],
      speed: 0.8, volume: 1.15, pitch: 0.88,
      params: { brightness: 0.7, bolt: 0.9, rumbleDelay: 0.78, falloff: 1.75, clouds: 0.85, boltJag: 0.5, boltHeight: 2.05, pulseGap: 0.14 },
    },
  },
  build(fx) {
    thunderFlash(fx, false);
  },
  reduced(fx) {
    thunderFlash(fx, true);
  },
});
