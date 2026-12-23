import { defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';

type Param = 'width' | 'strength' | 'debris' | 'streaks' | 'curl' | 'spread' | 'thickness' | 'ripple';

const DURATION = 0.8;

/**
 * Parametric wind-stream path sweeping along +x across [x0, x1] at height `y0`, undulating gently and ending in a
 * tangent-continuous spiral curl at its tail. When `curl` is 0 the tail continues cleanly along the streamline.
 */
function windPath(
  x0: number, x1: number, y0: number, waveAmp: number, wavePhase: number,
  curl: number, curlSign: number, curlR: number, drift: number,
): (s: number, u: number) => Vec2 {
  const join = 0.72;
  const span = x1 - x0;
  const wFreq = Math.PI * 1.5;
  // Position and tangent at s = join (t = 1), so the curl joins with zero kink.
  const sinJ = Math.sin(wFreq + wavePhase);
  const cosJ = Math.cos(wFreq + wavePhase);
  const xJ = x1;
  const yJ = y0 + sinJ * waveAmp;
  const dxJ = span;
  const dyJ = waveAmp * (wFreq * cosJ + 0.6 * sinJ);
  const theta0 = Math.atan2(dyJ, dxJ);
  const ct = Math.cos(theta0);
  const st = Math.sin(theta0);
  const turns = curl * 1.18 * TAU;
  const straightLen = curlR * 1.85;
  const curlMix = Math.min(1, curl / 0.35);
  // Center of the osculating circle at (xJ, yJ) so c = 0 matches both position and tangent direction.
  const cx = xJ - curlSign * st * curlR;
  const cy = yJ + curlSign * ct * curlR;
  const a0 = theta0 - curlSign * (Math.PI * 0.5);

  return (s, u) => {
    const push = drift * u;
    if (s <= join) {
      const t = s / join;
      const x = x0 + span * t + push;
      const y = y0 + Math.sin(t * wFreq + wavePhase) * waveAmp * (0.4 + 0.6 * t);
      return [x, y];
    }
    const c = (s - join) / (1 - join);
    const sx = xJ + ct * straightLen * c;
    const sy = yJ + st * straightLen * c;
    if (curl <= 0.001) return [sx + push, sy];
    const ang = a0 + curlSign * turns * c;
    const rad = curlR * (1 - 0.72 * c);
    const ex = cx + Math.cos(ang) * rad + curlR * 0.14 * c;
    const ey = cy + Math.sin(ang) * rad;
    return [lerp(sx, ex, curlMix) + push, lerp(sy, ey, curlMix)];
  };
}

/** Shared builder for full motion and reduced motion (`calm`). */
function gust(fx: Fx<Param>, calm: boolean): void {
  const { width, strength, debris, spread, thickness, ripple } = fx.p;
  const curl = calm ? fx.p.curl * 0.35 : fx.p.curl;
  const half = width * 0.5;
  const flat = fx.look.solid > 0;
  // Soft themes fade ribbons smoothly at the end; flat themes keep ribbons solid and thin them out by width alone.
  const ribbonAlpha = flat ? 1 : keys([0, 0.96], [0.65, 0.92], [1, 0]);
  const spriteAlpha = flat ? 1 : fade(0.06, 0.25);
  const strengthScale = 0.6 + 0.4 * strength;
  const wBoost = 0.78 + 0.22 * strength;
  const taper = (s: number): number => Math.sin(s * Math.PI) ** 0.7;

  // ---- Main air streams: staggered long curved ribbons sweeping across the full width along +x with curling tails.
  const count = calm ? Math.max(2, Math.round(fx.p.streaks * 0.6)) : Math.round(fx.p.streaks);
  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const jitterY = (fx.rand.next() - 0.5) * (spread * 0.16);
    const y0 = 0.15 + (frac - 0.5) * spread + jitterY;
    const xStart = -half * (0.86 + fx.rand.next() * 0.12);
    const xEnd = half * (0.68 + fx.rand.next() * 0.22);
    const waveAmp = (0.16 + fx.rand.next() * 0.2) * (0.65 + 0.35 * strength) * (calm ? 0.5 : 1);
    const wavePhase = fx.rand.next() * TAU;
    const curlSign = i % 2 === 0 ? 1 : -1;
    const curlR = (0.25 + fx.rand.next() * 0.16) * (0.75 + 0.25 * (width / 6));
    const at = fx.rand.range(0, 0.13);
    const dur = Math.min(DURATION - at - 0.06, (0.52 + fx.rand.next() * 0.12) / (0.88 + 0.12 * strength));
    const w = thickness * (0.8 + fx.rand.next() * 0.4) * wBoost;
    const drift = calm ? 0.08 : 0.2 * strengthScale;
    const palette: readonly Role[] = i % 2 === 0 ? ['secondary', 'primary', 'core'] : ['primary', 'secondary', 'core'];

    fx.ribbon({
      name: 'streams',
      at,
      dur,
      path: windPath(xStart, xEnd, y0, waveAmp, wavePhase, curl, curlSign, curlR, drift),
      head: ramp(0, 1, ease.outCubic),
      tail: keys([0, 0], [0.22, 0], [0.92, 1], [1, 1]),
      width: keys([0, 0], [0.12, w], [0.68, w * 0.85], [0.95, 0], [1, 0]),
      taper,
      color: palette,
      alpha: ribbonAlpha,
      glow: 0.72,
      segments: 30,
    });
  }

  // ---- Accent eddy swirls: crisper secondary filaments with tighter curls along the gust shear edges.
  const swirlCount = calm ? 1 : Math.max(2, Math.min(3, Math.round(count * 0.5)));
  for (let i = 0; i < swirlCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const y0 = 0.15 + side * (spread * (0.28 + 0.16 * fx.rand.next()));
    const xStart = -half * (0.78 + fx.rand.next() * 0.16);
    const xEnd = half * (0.58 + fx.rand.next() * 0.26);
    const waveAmp = (0.16 + fx.rand.next() * 0.16) * (calm ? 0.45 : 1);
    const wavePhase = fx.rand.next() * TAU;
    const curlR = (0.24 + fx.rand.next() * 0.14) * (0.78 + 0.22 * (width / 6));
    const at = 0.05 + i * 0.055;
    const dur = Math.min(DURATION - at - 0.06, 0.52);
    const w = thickness * 0.85 * wBoost;

    fx.ribbon({
      name: 'swirls',
      at,
      dur,
      path: windPath(xStart, xEnd, y0, waveAmp, wavePhase, Math.min(2, curl * 1.25), side, curlR, calm ? 0.05 : 0.18),
      head: ramp(0, 1, ease.outCubic),
      tail: keys([0, 0], [0.22, 0], [0.9, 1], [1, 1]),
      width: keys([0, 0], [0.14, w], [0.66, w * 0.85], [0.94, 0], [1, 0]),
      taper,
      color: ['accent', 'core', 'accent'],
      alpha: ribbonAlpha,
      glow: 0.88,
      segments: 30,
    });
  }

  // ---- Carried debris: tumbling leaves and buoyant dust specks swept across the corridor with real gravity.
  if (debris >= 1) {
    const leafCount = Math.max(1, Math.round(debris * fx.intensity));
    const dustCount = Math.max(1, Math.round(debris * 1.35 * fx.intensity));
    const topSpeed = width * 1.48 * strengthScale;
    const lowSpeed = width * 0.95 * strengthScale;

    fx.sprites({
      name: 'leaves',
      sprite: 'petal',
      at: 0.03,
      emit: 0.18,
      count: leafCount,
      life: [0.3, 0.45],
      from: { shape: 'box', w: width * 0.52, h: spread * 0.85, at: [-half * 0.44, 0.35] },
      dir: 0.1,
      spread: 0.32,
      speed: [lowSpeed, topSpeed],
      drag: 1.45,
      gravity: 2.2,
      wobble: calm ? undefined : { amp: 0.22, freq: 9 },
      rot: [0, TAU],
      spin: calm ? [-2, 2] : [-11, 11],
      size: [0.13, 0.21],
      aspect: [1.45, 2.0],
      sizeOver: keys([0, 0.2], [0.12, 1], [0.76, 0.9], [1, 0]),
      alpha: 1,
      alphaOver: spriteAlpha,
      color: ['accent', 'core', 'primary'],
      glow: 0.85,
    });

    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      at: 0.02,
      emit: 0.19,
      count: dustCount,
      life: [0.28, 0.44],
      from: { shape: 'box', w: width * 0.54, h: spread * 1.0, at: [-half * 0.4, 0.2] },
      dir: 0.04,
      spread: 0.24,
      speed: [lowSpeed * 1.05, topSpeed * 1.08],
      drag: 1.6,
      gravity: -1.1,
      wobble: calm ? undefined : { amp: 0.14, freq: 11 },
      size: [0.06, 0.105],
      sizeOver: keys([0, 0.2], [0.14, 1], [0.72, 0.85], [1, 0]),
      alpha: 1,
      alphaOver: spriteAlpha,
      color: ['core', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  // ---- Floor ripple: a ground-plane pressure wake and kicked-up floor dust skimming cleanly beneath the gust.
  if (ripple > 0.01) {
    const floorY = -spread * 0.56 - 0.3;
    const wakeW = 0.16 * ripple * wBoost;
    const wakeArc = (lane: number) => (s: number, u: number): Vec2 => {
      const x = lerp(-half * 0.85, half * 0.85, s) + (calm ? 0.04 : 0.14) * u;
      const bow = Math.sin(s * Math.PI) * 0.24 * ripple * lane;
      return [x, floorY + lane * 0.2 * ripple + bow];
    };

    fx.ribbon({
      name: 'floorRipple',
      space: 'ground',
      at: 0.05,
      dur: 0.56,
      path: wakeArc(-1),
      head: ramp(0, 1, ease.outCubic),
      tail: keys([0, 0], [0.22, 0], [0.92, 1], [1, 1]),
      width: keys([0, 0], [0.15, wakeW], [0.65, wakeW * 0.82], [0.95, 0], [1, 0]),
      taper,
      color: ['secondary', 'primary', 'secondary'],
      alpha: ribbonAlpha,
      glow: 0.6,
      segments: 24,
    });

    fx.ribbon({
      name: 'floorRipple',
      space: 'ground',
      at: 0.09,
      dur: 0.52,
      path: wakeArc(1),
      head: ramp(0, 1, ease.outCubic),
      tail: keys([0, 0], [0.26, 0], [0.92, 1], [1, 1]),
      width: keys([0, 0], [0.15, wakeW * 0.76], [0.64, wakeW * 0.65], [0.94, 0], [1, 0]),
      taper,
      color: ['accent', 'core', 'primary'],
      alpha: ribbonAlpha,
      glow: 0.72,
      segments: 24,
    });

    fx.sprites({
      name: 'floorRipple',
      space: 'ground',
      sprite: 'puff',
      at: 0.06,
      emit: 0.2,
      count: Math.max(3, Math.round(10 * ripple * fx.intensity)),
      life: [0.24, 0.4],
      from: { shape: 'line', from: [-half * 0.78, floorY], to: [half * 0.25, floorY] },
      dir: 0.06,
      spread: 0.3,
      speed: [width * 0.65 * strengthScale, width * 1.15 * strengthScale],
      drag: 2.6,
      gravity: 1.2,
      size: [0.12 * Math.sqrt(ripple), 0.21 * Math.sqrt(ripple)],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 0.85], [1, 0]),
      alpha: 1,
      alphaOver: spriteAlpha,
      color: ['secondary', 'primary'],
      glow: 0.3,
    });
  }

  fx.light({
    name: 'light',
    at: 0.04,
    dur: 0.48,
    color: 'primary',
    intensity: keys([0, 0], [0.25, 0.75 * strength], [1, 0]),
    radius: width * 0.7,
  });

  fx.feel({ at: 0.05, shake: 0.08 * strength, zoom: 0.012 * strength });
  fx.sound('whoosh', { volume: Math.min(1, 0.58 + 0.32 * strength), pitch: 0.9 + 0.24 * strength });
  fx.sound('sweep', { at: 0.12, volume: 0.42, pitch: 1.12 });
}

export default defineEffect({
  id: 'wind.gust',
  title: 'Wind gust',
  category: 'wind',
  objects: [],
  use: 'A burst of wind sweeps along +x across a path: place it at the centre of the sweep and point it the way the gust blows.',
  find: {
    en: ['wind gust', 'gust', 'wind burst', 'breeze', 'gale', 'air sweep', 'wind streaks', 'blowing leaves'],
    zh: ['一阵风', '狂风', '疾风', '风刃吹拂', '落叶疾风', '气流'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  // At width 10, strength 1.6, curl 1.8, spread 3.0 and ripple 1.8 the curled streaks and fastest debris reach ~5.2 units.
  extentMax: 5.6,
  elemental: true,
  params: {
    width: { default: 6, min: 3, max: 10, about: 'Distance the wind gust sweeps along +x, in units.' },
    strength: { default: 1, min: 0.5, max: 1.6, about: 'Force of the gust: drives debris speed, streak weight and wave energy.' },
    debris: { default: 16, min: 0, max: 36, about: 'Number of tumbling leaves and dust specks swept along by the gust: 0 for none.' },
    streaks: { default: 5, min: 2, max: 9, about: 'Number of long curved wind ribbons sweeping across the area; rounded to a whole number.' },
    curl: { default: 1, min: 0, max: 1.8, about: 'How tightly each air ribbon curls into a spiral whorl at its tail: 0 for a smooth wave with no loop, 1.8 for a deep spiral.' },
    spread: { default: 2.0, min: 0.8, max: 3.0, about: 'Vertical height of the gust corridor across which streaks and debris fan out, in units.' },
    thickness: { default: 0.16, min: 0.07, max: 0.28, about: 'Peak width of the air ribbons in units: 0.07 for delicate wisps, 0.28 for bold cartoon streaks.' },
    ripple: { default: 1, min: 0, max: 1.8, about: 'Size and weight of the pressure ripple and dust skimming along the floor beneath: 0 for none.' },
  },
  variants: {
    breeze: {
      about: 'A gentle spring breeze: soft emerald wisps with light curls, drifting leaves and a subtle floor ripple.',
      colors: ['#7ef7b8', '#2a9d8f', '#e8ff9a'],
      speed: 0.72,
      params: { strength: 0.65, debris: 10, streaks: 3, thickness: 0.09, ripple: 0.5 },
    },
    gale: {
      about: 'A fierce gale-force blast: wide, thick, fast-sweeping ribbons, heavy tumbling debris and stronger camera shake.',
      speed: 1.25,
      shake: 2,
      params: { width: 8.5, strength: 1.45, debris: 30, streaks: 8, thickness: 0.24, ripple: 1.5 },
    },
    autumn: {
      about: 'An autumn leaf squall: warm amber and crimson gusts carrying a dense flurry of spinning leaves.',
      colors: ['#ff9e2c', '#c83e1f', '#ffe066'],
      params: { debris: 32, curl: 1.35, spread: 2.4, thickness: 0.14 },
    },
    zephyr: {
      about: 'A clean arcane air sweep: sleek icy-cyan spiral ribbons with no leaves or dust.',
      colors: ['#7ceeff', '#2b6cff', '#ffffff'],
      params: { debris: 0, streaks: 6, curl: 1.6, thickness: 0.12, ripple: 0.7 },
    },
    dustDevil: {
      about: 'A gritty desert squall hugging the ground: ochre-gold streaks with a wide floor ripple and heavy swirling dust.',
      colors: ['#e8be6b', '#9e622b', '#fff0b3'],
      params: { spread: 1.3, curl: 1.5, ripple: 1.7, debris: 26, strength: 1.2 },
    },
    foamBalls: {
      about: 'A pale sea-foam squall of lightweight foamy balls tumbling and bouncing ahead of the gust as it sweeps downslope.',
      colors: ['#b2f8e3', '#1cae91', '#ffffff'],
      params: { debris: 34, strength: 1.15, spread: 2.4, curl: 1.1, ripple: 1.1, thickness: 0.12 },
      parts: {
        leaves: { sprite: 'disc', size: 1.3, rotation: -0.32 },
        dust: { sprite: 'disc', size: 1.3, rotation: -0.32 },
      },
    },
    archWhistle: {
      about: 'A narrow whistling stream of wind: thin pale-stone silver filaments racing through a tight corridor with a high pitch, no leaves and only a few fine dust motes.',
      colors: ['#b9cde2', '#3f6288', '#eef6ff'],
      speed: 1.35,
      params: { width: 3.4, strength: 1.4, debris: 8, streaks: 5, curl: 0.5, spread: 0.9, thickness: 0.15, ripple: 0.45 },
      parts: {
        leaves: { off: true },
        dust: { size: 0.7 },
      },
    },
    waveFoam: {
      about: 'Wind dragging pale sea foam in long smooth undulating bands across broad rolling wave crests.',
      colors: ['#f6feff', '#1687b3', '#8fdff2'],
      params: { width: 9.0, strength: 1.05, debris: 26, streaks: 8, curl: 0.05, spread: 2.8, thickness: 0.26, ripple: 1.8 },
      parts: {
        leaves: { sprite: 'disc', size: 1.4, rotation: -0.18 },
        dust: { sprite: 'disc', size: 1.5, rotation: -0.18 },
      },
    },
  },
  build(fx) {
    gust(fx, false);
  },
  reduced(fx) {
    gust(fx, true);
  },
});
