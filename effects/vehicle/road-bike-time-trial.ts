import { defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { startRampGantry, tarmacFlashWave } from '../../shapes/vehicle-road-bike-time-trial.ts';

type Params =
  | 'lampCount'
  | 'countInterval'
  | 'lampGlow'
  | 'rampWidth'
  | 'flashSpread'
  | 'flashDecay'
  | 'streakLength'
  | 'roadDust';

const DURATION = 1.48;

/** Shared builder for full and reduced-motion versions (`calm` softens flashes and removes camera kick/streaks wobble). */
function make(fx: Fx<Params>, calm: boolean): void {
  const lamps = Math.round(fx.p.lampCount);
  const { lampGlow, rampWidth, flashSpread, flashDecay, streakLength, roadDust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Even countdown steps fit cleanly before the GO flash even at maximum lampCount + countInterval.
  const firstLampAt = 0.06;
  const maxCountdownEnd = DURATION - Math.max(0.46, Math.min(0.66, flashDecay)) - 0.06;
  const step = Math.min(fx.p.countInterval, (maxCountdownEnd - firstLampAt) / lamps);
  const goAt = firstLampAt + lamps * step;
  const flashDur = Math.min(flashDecay, DURATION - goAt - 0.04);
  const gantryEnd = Math.min(DURATION - 0.03, goAt + flashDur + 0.08);
  const gantryDur = Math.max(0.35, gantryEnd);

  // Dimensions of the 3/4 start ramp gantry and perspective tarmac box beneath it.
  const gw = rampWidth * (0.94 + 0.06 * Math.min(k, 1.25));
  const gh = (0.86 + 0.16 * (rampWidth / 1.45)) * (0.94 + 0.06 * Math.min(k, 1.25));
  const gantryY = 0.24 * gh;

  // Smooth open (0 -> 0.12) and clean fold-away at end of gantryDur (no flat-theme slivers).
  const gantryScale = (u: number): number => {
    const t = u * gantryDur;
    if (t < 0.11) return 0.35 + 0.65 * ease.outBack(t / 0.11);
    const outStart = gantryDur - 0.20;
    if (t <= outStart) return 1;
    const e = Math.min(1, (t - outStart) / 0.18);
    const v = 1 - ease.inCubic(e);
    return flat && v < 0.26 ? 0 : v;
  };
  const gantryAlpha = (u: number): number => {
    const t = u * gantryDur;
    if (flat) return gantryScale(u) <= 0 ? 0 : 1;
    if (t < 0.06) return t / 0.06;
    const outStart = gantryDur - 0.20;
    if (t <= outStart) return 1;
    return Math.max(0, 1 - (t - outStart) / 0.17);
  };

  // Sequential countdown progress (`0..lamps`) and GO snap (`0..1`).
  const litProgress = (u: number): number => {
    const t = u * gantryDur;
    let total = 0;
    for (let i = 0; i < lamps; i += 1) {
      const litAt = firstLampAt + i * step;
      if (t >= litAt) {
        const local = Math.min(1, (t - litAt) / Math.min(0.08, step * 0.45));
        total += ease.out(local);
      }
    }
    return total;
  };
  const goProgress = (u: number): number => {
    const t = u * gantryDur;
    if (t < goAt) return 0;
    return ease.out(Math.min(1, (t - goAt) / (calm ? 0.12 : 0.06)));
  };

  // ---- 1. Overhead start ramp gantry, sloped departure deck, and sequential countdown lamps.
  if (soft) {
    fx.shape(glow, {
      name: 'gantry', dur: Math.max(0.15, goAt + 0.04), pos: [0, gantryY + 0.18 * gh],
      size: [gw * (0.90 + 0.20 * lampGlow), gh * (0.68 + 0.18 * lampGlow)],
      color: 'primary', color2: hot('gantry'), glow: 1,
      alpha: (u) => {
        const t = u * (goAt + 0.04);
        const rampIn = Math.min(1, t / 0.08);
        const stepLevel = Math.min(1, litProgress(t / gantryDur) / lamps);
        return (0.10 + 0.26 * stepLevel) * Math.min(1.4, lampGlow) * rampIn * (1 - ease.in(Math.max(0, (u - 0.85) / 0.15))) * (calm ? 0.65 : 1);
      },
      p: { power: 1.75 },
    });
    fx.shape(glow, {
      name: 'gantry', at: goAt, dur: Math.max(0.2, gantryDur - goAt), pos: [0, gantryY + 0.18 * gh],
      size: [gw * (1.05 + 0.24 * lampGlow), gh * (0.78 + 0.22 * lampGlow)],
      color: own('gantry') ? 'primary' : 'accent', color2: hot('gantry'), glow: 1,
      alpha: (u) => 0.42 * Math.min(1.4, lampGlow) * fade(0.06, 0.55)(u) * (calm ? 0.65 : 1),
      p: { power: 1.75 },
    });
  }

  fx.shape(startRampGantry, {
    name: 'gantry', dur: gantryDur, pos: [0, gantryY],
    size: [(u) => gw * gantryScale(u), (u) => gh * gantryScale(u)],
    color: 'primary', color2: 'secondary', color3: own('gantry') ? 'primary' : 'accent',
    alpha: gantryAlpha, glow: soft ? 0.34 * Math.min(1.5, lampGlow) : 0,
    p: {
      lamps,
      lit: litProgress,
      go: goProgress,
      glowAmt: lampGlow * (calm ? 0.72 : 1),
      bloom: soft ? 0.55 : 0,
    },
  });

  // ---- 2. Progressive individual lamp halos and crisp optical lens glints as each lamp lights, plus GO flare.
  const spanRatio = lerp(0.42, 0.54, (lamps - 2) / 3);
  const stepX = (2 * spanRatio) / Math.max(lamps - 1, 1);
  const lampY = gantryY + 0.37 * gh;
  const flatScale = flat ? 0.64 : 1;

  for (let i = 0; i < lamps; i += 1) {
    const litAt = firstLampAt + i * step;
    const lx = (-spanRatio + i * stepX) * gw;
    const stepFrac = i / Math.max(lamps - 1, 1);
    // Each countdown lamp lights noticeably brighter and larger than the one before it.
    const lampScale = (0.22 + 0.15 * stepFrac) * Math.sqrt(lampGlow) * (0.88 + 0.12 * (rampWidth / 1.45)) * flatScale;
    const bloomDur = Math.max(0.18, Math.min(goAt - litAt + 0.08, DURATION - litAt - 0.04));

    if (soft) {
      fx.shape(glow, {
        name: 'lampBlooms', at: litAt, dur: bloomDur, pos: [lx, lampY],
        size: (u) => {
          const pop = ease.out(Math.min(1, u / 0.22));
          const settle = u > 0.72 ? 1 - ease.in((u - 0.72) / 0.28) : 1;
          return lampScale * (0.5 + 0.75 * pop) * settle;
        },
        color: 'primary', color2: hot('lampBlooms'),
        alpha: (u) => (0.50 + 0.40 * stepFrac) * fade(0.12, 0.34)(u) * (calm ? 0.7 : 1),
        glow: 1,
        p: { power: 2.1 },
      });
    }

    // Crisp 4-point optical lens glint right when each lamp clicks on.
    fx.shape(burst, {
      name: 'lampBlooms', at: litAt, dur: Math.min(0.24, step * 0.92), pos: [lx, lampY],
      size: (u) => {
        const s = lampScale * (0.95 + 0.45 * stepFrac) * Math.sin(Math.min(1, u) * Math.PI);
        return flat && s < 0.055 ? 0 : s;
      },
      rot: i * 0.18,
      color: hot('lampBlooms'), color2: 'primary',
      alpha: flat ? (u) => (u > 0.82 ? 0 : 1) : (u) => (0.78 + 0.22 * stepFrac) * fade(0.08, 0.55)(u) * (calm ? 0.55 : 1),
      glow: soft ? 1 : 0.15,
      p: { spikes: 4, sharp: 2.8, inner: 0.15, jitter: 0.08 },
    });

    // Rising pitch beep as each countdown lamp lights.
    fx.sound('pop', { at: litAt, volume: 0.42 + 0.14 * stepFrac, pitch: 0.82 + 0.26 * stepFrac });
  }

  // Final GO lamp burst flare at the last lamp position when it flips to GO (`accent`).
  const finalLampX = spanRatio * gw;
  const goFlareSize = (flat ? 0.34 : 0.48) * Math.sqrt(lampGlow) * (0.85 + 0.15 * (rampWidth / 1.45));
  fx.shape(burst, {
    name: 'lampBlooms', at: goAt, dur: Math.min(0.32, flashDur * 0.72), pos: [finalLampX, lampY],
    size: (u) => {
      const s = goFlareSize * (0.35 + 0.82 * ease.out(Math.min(1, u / 0.24))) * (1 - ease.in(Math.max(0, (u - 0.28) / 0.72)));
      return flat && s < 0.065 ? 0 : s;
    },
    rot: (u) => (calm ? 0.2 : u * 0.65),
    color: own('lampBlooms') ? 'primary' : 'accent', color2: hot('lampBlooms'),
    alpha: flat ? (u) => (u > 0.80 ? 0 : 1) : (u) => fade(0.05, 0.55)(u) * (calm ? 0.65 : 1),
    glow: soft ? 1 : 0.2,
    p: { spikes: 6, sharp: 2.6, inner: 0.16, jitter: 0.10 },
  });

  // ---- 3. Spreading tarmac GO flash wave across the painted start box (fades cleanly within half a second).
  const tarmacY = -0.34 * gh;
  const tarmacW = gw * (0.95 + 0.42 * flashSpread);
  const tarmacH = gh * (0.76 + 0.36 * flashSpread);
  fx.shape(tarmacFlashWave, {
    name: 'tarmacFlash', at: goAt, dur: flashDur, pos: [0, tarmacY],
    size: [tarmacW, tarmacH],
    color: 'primary', color2: 'secondary', color3: own('tarmacFlash') ? 'primary' : 'accent',
    alpha: flat
      ? (u) => (u > 0.84 ? 0 : 1)
      : (u) => (calm ? 0.72 : 1) * (1 - ease.in(Math.max(0, (u - 0.55) / 0.45))),
    glow: soft ? 0.75 * Math.min(1.4, lampGlow) : 0.1,
    p: { spread: flashSpread, bloom: soft ? 0.58 : 0, flatMode: flat ? 1 : 0 },
  });

  // ---- 4. Crisp expanding ground launch ring skimming across the tarmac on GO.
  const ringW = gw * (0.80 + 0.42 * flashSpread);
  const ringH = gh * (0.36 + 0.20 * flashSpread);
  const ringDur = Math.min(flashDur * 0.92, DURATION - goAt - 0.04);
  const ringCol: Role = own('launchRing') ? 'primary' : 'accent';
  fx.shape(flat ? solidRing : ring, {
    name: 'launchRing', at: goAt, dur: ringDur, pos: [0, tarmacY - 0.04 * gh],
    size: [(u) => ringW * (0.28 + 0.78 * ease.outCubic(u)), (u) => ringH * (0.28 + 0.78 * ease.outCubic(u))],
    color: ringCol, color2: hot('launchRing'),
    alpha: flat
      ? (u) => (u > 0.80 ? 0 : 1)
      : (u) => (calm ? 0.6 : 0.9) * fade(0.05, 0.55)(u),
    glow: soft ? 0.9 : 0.15,
    p: flat
      ? { width: (u: number) => (u > 0.78 ? 0 : lerp(0.16, 0.03, ease.out(u))) }
      : { radius: 0.76, width: (u: number) => lerp(0.15, 0.03, ease.out(u)) },
  });

  // ---- 5. Twin aero slipstream ribbons shooting out down the painted start lane on GO.
  if (streakLength > 0) {
    const streakDur = Math.min(flashDur * 0.92, DURATION - goAt - 0.04);
    const streakReach = gw * (0.62 + 0.40 * streakLength) * (0.82 + 0.18 * flashSpread);
    const streakW = (0.088 + 0.038 * streakLength) * (0.85 + 0.15 * (rampWidth / 1.45));
    const streakCol: readonly Role[] = own('launchStreaks')
      ? ['primary', 'secondary']
      : onDark ? ['accent', hot('launchStreaks'), 'primary'] : ['accent', 'primary'];

    for (let side = -1; side <= 1; side += 2) {
      fx.ribbon({
        name: 'launchStreaks', at: goAt, dur: streakDur,
        path: (s) => {
          const sx = side * lerp(0.26 * gw, streakReach, ease.out(s));
          const sy = tarmacY + lerp(0.16 * gh, -0.44 * gh * (0.75 + 0.25 * flashSpread), s);
          const arc = calm ? 0 : Math.sin(s * Math.PI) * 0.06 * gh;
          return [sx, sy + arc];
        },
        head: (u) => ease.outCubic(Math.min(1, u / 0.54)),
        tail: (u) => ease.in(Math.max(0, (u - 0.14) / 0.68)),
        width: (u) => {
          if (flat && u > 0.78) return 0;
          return streakW * (1 - 0.42 * u);
        },
        taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.75,
        color: streakCol,
        alpha: flat ? (u) => (u > 0.78 ? 0 : 1) : (u) => (calm ? 0.6 : 0.92) * fade(0.06, 0.45)(u),
        glow: soft ? 0.85 : 0.12,
        segments: 18,
      });
    }
  }

  // ---- 6. Fine start-box road chalk & tarmac dust kicked outward by departure (real downward gravity & wind).
  if (roadDust > 0) {
    const dustCount = Math.max(4, Math.round(roadDust * fx.intensity));
    const dustLifeMax = Math.max(0.24, Math.min(0.46, DURATION - goAt - 0.04));
    const dustLifeMin = Math.max(0.18, dustLifeMax * 0.58);
    const dustCol: readonly Role[] = own('roadDust')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'accent', 'primary'] : ['accent', 'secondary'];
    fx.sprites({
      name: 'roadDust', sprite: 'mote', at: goAt, count: dustCount,
      life: [dustLifeMin, dustLifeMax],
      from: { shape: 'box', w: gw * 1.05, h: 0.14 * gh, at: [0, tarmacY + 0.04 * gh] },
      dir: Math.PI / 2, spread: 2.5,
      speed: [0.55 * (calm ? 0.5 : 1), 1.65 * (calm ? 0.5 : 1) * (0.8 + 0.2 * flashSpread)],
      gravity: 2.4, drag: 1.7,
      size: pix ? [0.044, 0.068] : flat ? [0.032, 0.054] : [0.042, 0.072],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.72, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.10, 0.40),
      color: dustCol, glow: soft ? 0.75 : 0.12,
    });
  }

  // ---- 7. Dynamic gantry & tarmac flash light + GO chime, whoosh and subtle launch kick.
  fx.light({
    name: 'light', dur: Math.max(0.15, goAt + 0.02), pos: [0, gantryY * 0.5],
    color: 'primary',
    intensity: (u) => (0.25 + 0.58 * Math.min(1, litProgress((u * goAt) / gantryDur) / lamps)) * lampGlow,
    radius: gw * 2.6,
  });
  fx.light({
    name: 'light', at: goAt, dur: flashDur, pos: [0, tarmacY * 0.4],
    color: own('light') ? 'primary' : 'accent',
    intensity: (u) => 1.25 * (1 - ease.out(u)) * lampGlow,
    radius: gw * (2.6 + 0.8 * flashSpread),
  });
  fx.sound('sparkle', { at: goAt, volume: 0.68, pitch: 1.24 });
  fx.sound('whoosh', { at: goAt, volume: 0.48, pitch: 1.05 });
  if (!calm) {
    fx.feel({ at: goAt, shake: 0.22 * Math.min(1.4, flashSpread), zoom: 0.035 });
  }
}

export default defineEffect({
  id: 'vehicle.road-bike-time-trial',
  title: 'Road Bike Time Trial',
  category: 'vehicle',
  use: 'Sequential countdown lamps on a cycling time-trial start ramp brighten one by one until the final lamp turns GO and a short bright launch flash spreads across the tarmac.',
  find: {
    en: ['time trial', 'start ramp', 'countdown lamps', 'cycling start', 'race countdown', 'green light', 'tarmac flash', 'launch gate'],
    zh: ['计时赛', '发车台', '倒计时灯', '公路自行车', '发车闪光', '起步信号'],
  },
  events: ['level.start', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  attack: 0.06,
  extent: 2.3,
  // At max rampWidth (2.05), flashSpread (1.85), streakLength (1.8), tarmac flash and streaks stay within 4.1 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    lampCount: { default: 3, min: 2, max: 5, about: 'Number of sequential countdown lamps mounted on the start ramp gantry; rounded to a whole number.' },
    countInterval: { default: 0.24, min: 0.12, max: 0.32, about: 'Seconds between each countdown lamp lighting before the final GO tarmac flash.' },
    lampGlow: { default: 1, min: 0.3, max: 1.8, about: 'Brightness and halo bloom of the countdown lamps and the final GO flare.' },
    rampWidth: { default: 1.45, min: 0.9, max: 2.05, about: 'Half-width of the start ramp gantry and painted tarmac start box in units.' },
    flashSpread: { default: 1.15, min: 0.55, max: 1.85, about: 'How far the GO launch flash spreads outward across the tarmac apron.' },
    flashDecay: { default: 0.5, min: 0.28, max: 0.72, about: 'How long the bright tarmac GO flash lingers before fading out, in seconds.' },
    streakLength: { default: 1, min: 0, max: 1.8, about: 'Reach and boldness of the twin aero launch streaks shooting out on GO; 0 for none.' },
    roadDust: { default: 14, min: 0, max: 32, about: 'Start-box road chalk and tarmac dust motes kicked up at departure; 0 for none.' },
  },
  variants: {
    classicTrial: {
      about: 'Classic amber-to-emerald road time trial on a crisp white start ramp with a clean half-second tarmac flash.',
      colors: ['#f59f00', '#e9ecef', '#2b8a3e', '#fff9db'],
      params: { lampCount: 3, countInterval: 0.24, lampGlow: 1.25, flashSpread: 1.25, streakLength: 1.1, roadDust: 16 },
    },
    nightStage: {
      about: 'Twilight prologue time trial under floodlights: deep indigo gantry, four golden lamps and a wide cyan GO flash.',
      colors: ['#ffd43b', '#364fc7', '#22d3ee', '#fffbe6'],
      glow: 1.3,
      params: { lampCount: 4, lampGlow: 1.65, flashSpread: 1.6, streakLength: 1.5, roadDust: 12 },
    },
    sprintQualifier: {
      about: 'A rapid five-lamp track qualifier with snappy countdown intervals, wide crimson-to-green gantry and heavy chalk kick.',
      colors: ['#ff6b6b', '#495057', '#51cf66', '#fff5f5'],
      speed: 1.25,
      params: { lampCount: 5, countInterval: 0.16, rampWidth: 1.8, flashDecay: 0.38, roadDust: 26 },
    },
    cleanStart: {
      about: 'Minimal compact two-lamp club start with a cobalt ramp, tidy teal flash, no launch streaks and no road dust.',
      colors: ['#ff922b', '#74c0fc', '#20c997', '#e7f5ff'],
      params: { lampCount: 2, rampWidth: 1.0, flashSpread: 0.75, streakLength: 0, roadDust: 0 },
      parts: { launchRing: { off: true } },
    },
  },
  source: 'road-bike-time-trial/ramp-lamp-countdown-amber',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
