import { defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { anchorStone, humLightPlank } from '../../shapes/energy-hummed-plank-bridge.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'humPitch'
  | 'stoneGlow'
  | 'stoneGap'
  | 'stoneScale'
  | 'ringReach'
  | 'chordPulse'
  | 'gorgeMotes'
  | 'runeSparks';

const DURATION = 1.45;

/** Shared builder for full and reduced-motion versions (`calm` removes rapid hum oscillation and camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { humPitch, stoneGlow, stoneGap, stoneScale, ringReach, chordPulse, gorgeMotes, runeSparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const halfGap = stoneGap * 0.5;
  const sSize = stoneScale * (0.94 + 0.06 * Math.min(k, 1.25));
  const stoneY = -0.06;
  const ringY = stoneY - 0.34 * sSize;
  const mainDur = DURATION - 0.06;

  // Scale/alpha envelope for the twin anchor stones: firm arrival, steady hold, clean fold-out before DURATION.
  const stoneEnvScale = (u: number): number => {
    if (u < 0.11) return sSize * (0.40 + 0.60 * ease.outBack(u / 0.11));
    if (u <= 0.78) return sSize;
    const e = Math.min(1, (u - 0.78) / 0.17);
    const v = 1 - ease.inCubic(e);
    return flat && (v < 0.28 || u > 0.90) ? 0 : sSize * v;
  };
  const stoneEnvAlpha = (u: number): number => {
    if (flat) return stoneEnvScale(u) <= 0 ? 0 : 1;
    if (u < 0.06) return u / 0.06;
    if (u <= 0.76) return 1;
    return Math.max(0, 1 - (u - 0.76) / 0.20);
  };

  // Internal warming curve: each stone warms smoothly from cool rock into luminous amber heart.
  const warmCurve = (delay: number) => (u: number): number => {
    const t = u * mainDur;
    if (t < delay) return 0.12 * (t / Math.max(delay, 0.01));
    const up = ease.outCubic(Math.min(1, (t - delay) / 0.34));
    const down = t > 1.02 ? Math.max(0, 1 - (t - 1.02) / 0.32) : 1;
    return (0.12 + 0.88 * up) * down;
  };

  // ---- 1. Emerging plank of bridge light solidifying between the twin anchor stones (drawn behind stones so it sockets in).
  const plankAt = 0.24;
  const plankDur = Math.max(0.5, DURATION - plankAt - 0.20);
  const plankW = Math.max(0.55, stoneGap * 0.64);
  const plankH = (0.34 + 0.10 * chordPulse) * (0.88 + 0.12 * sSize);
  const plankSolidify = (u: number): number => {
    if (u < 0.28) return ease.outCubic(u / 0.28);
    if (u <= 0.66) return 1;
    return Math.max(0, 1 - ease.inCubic((u - 0.66) / 0.26));
  };
  fx.shape(humLightPlank, {
    name: 'lightPlank', at: plankAt, dur: plankDur, pos: [0, stoneY - 0.24 * sSize],
    size: [plankW, plankH],
    color: 'primary', color2: 'secondary', color3: own('lightPlank') ? 'primary' : 'accent',
    alpha: flat ? (u) => (plankSolidify(u) < 0.24 ? 0 : 1) : (u) => (calm ? 0.72 : 0.95) * fade(0.08, 0.26)(u),
    glow: soft ? 0.72 * Math.min(1.4, stoneGlow) : 0.08,
    p: {
      solidify: plankSolidify,
      pitch: calm ? 0.5 : humPitch,
      bloom: soft ? 0.52 : 0,
      flatMode: flat ? 1 : 0,
    },
  });

  // ---- 2. Twin gorge-edge anchor stones warming from within to pale amber with glowing tuning runes.
  for (let side = -1; side <= 1; side += 2) {
    const sx = side * halfGap;
    const delay = side < 0 ? 0.06 : 0.16;
    const warmFn = warmCurve(delay);

    if (soft) {
      fx.shape(glow, {
        name: 'anchorStones', dur: mainDur, pos: [sx, stoneY],
        size: [sSize * (0.95 + 0.28 * stoneGlow), sSize * (1.15 + 0.28 * stoneGlow)],
        color: 'primary', color2: hot('anchorStones'), glow: 1,
        alpha: (u) => (0.10 + 0.36 * warmFn(u)) * Math.min(1.4, stoneGlow) * stoneEnvAlpha(u) * (calm ? 0.65 : 1),
        p: { power: 1.85 },
      });
    }

    fx.shape(anchorStone, {
      name: 'anchorStones', dur: mainDur, pos: [sx, stoneY],
      size: [(u) => stoneEnvScale(u) * 0.92, (u) => stoneEnvScale(u) * 1.18],
      color: 'primary', color2: 'secondary', color3: own('anchorStones') ? 'primary' : 'accent',
      alpha: stoneEnvAlpha, glow: soft ? 0.36 * Math.min(1.4, stoneGlow) : 0,
      p: {
        warm: warmFn,
        glowAmt: stoneGlow * (calm ? 0.75 : 1),
        pitch: calm ? 0.5 : humPitch,
        flip: side,
        bloom: soft ? 0.54 : 0,
      },
    });
  }

  // ---- 3. Thin rings of light thrown by each anchor stone spreading across the rock face.
  const ringCadence = lerp(0.18, 0.08, (humPitch - 0.45) / 1.4);
  const ringSpans = [
    { x: -halfGap, at: 0.26, dur: 0.60, scale: 1.0 },
    { x: halfGap, at: 0.26 + ringCadence, dur: 0.60, scale: 1.0 },
    { x: 0, at: 0.44 + ringCadence * 0.5, dur: 0.62, scale: 1.32 },
  ];
  const ringCol: Role = own('humRings') ? 'primary' : 'accent';
  for (let i = 0; i < ringSpans.length; i += 1) {
    const r = ringSpans[i]!;
    const rw = (0.72 + 0.52 * ringReach) * r.scale * (0.85 + 0.15 * sSize);
    const rh = rw * (pix ? 0.50 : 0.40);
    const rDur = Math.min(r.dur, DURATION - r.at - 0.08);
    fx.shape(flat ? solidRing : ring, {
      name: 'humRings', at: r.at, dur: rDur, pos: [r.x, ringY],
      size: [(u) => rw * (0.20 + 0.85 * ease.outCubic(u)), (u) => rh * (0.20 + 0.85 * ease.outCubic(u))],
      color: ringCol, color2: hot('humRings'),
      alpha: flat ? (u) => (u > 0.78 ? 0 : 1) : (u) => (calm ? 0.62 : 0.94) * fade(0.06, 0.52)(u),
      glow: soft ? 0.92 * Math.min(1.35, stoneGlow) : 0.12,
      p: flat
        ? { width: (u: number) => (u > 0.76 ? 0 : lerp(pix ? 0.24 : 0.14, pix ? 0.11 : 0.036, ease.out(u))) }
        : { radius: 0.78, width: (u: number) => lerp(0.13, 0.028, ease.out(u)) },
    });

    // Crisp harmonic ping glint right at the stone face when each ring releases.
    fx.shape(burst, {
      name: 'humRings', at: r.at, dur: 0.26, pos: [r.x, stoneY + 0.04 * sSize],
      size: (u) => {
        const s = (0.24 + 0.14 * stoneGlow) * Math.sin(Math.min(1, u) * Math.PI);
        return flat && s < 0.06 ? 0 : s;
      },
      rot: i * 0.35,
      color: hot('humRings'), color2: ringCol,
      alpha: flat ? (u) => (u > 0.80 ? 0 : 1) : (u) => (calm ? 0.58 : 0.90) * fade(0.08, 0.55)(u),
      glow: soft ? 1 : 0.15,
      p: { spikes: 4, sharp: 2.8, inner: 0.15, jitter: 0.08 },
    });
  }

  // ---- 4. Twin singing standing-wave hum ribbons vibrating between the anchor stones.
  const chordAt = 0.14;
  const chordDur = Math.max(0.6, DURATION - chordAt - 0.12);
  const chordW = (0.055 + 0.036 * chordPulse) * (0.85 + 0.15 * sSize);
  const chordNodes = 1 + Math.round(humPitch * 2);
  const chordColA: readonly Role[] = own('humChord')
    ? ['primary', 'secondary']
    : onDark ? ['primary', hot('humChord'), 'primary'] : ['primary', 'secondary'];
  const chordColB: readonly Role[] = own('humChord')
    ? ['primary', 'secondary']
    : onDark ? ['accent', hot('humChord'), 'accent'] : ['accent', 'primary'];

  for (let lane = 0; lane < 2; lane += 1) {
    const baseY = stoneY + (lane === 0 ? 0.04 : 0.24) * sSize;
    const phaseSign = lane === 0 ? 1 : -1;
    fx.ribbon({
      name: 'humChord', at: chordAt, dur: chordDur,
      path: (s, u) => {
        const x = lerp(-halfGap * 0.86, halfGap * 0.86, s);
        const env = Math.sin(s * Math.PI);
        const osc = calm
          ? 0.35 * env
          : Math.sin(s * Math.PI * chordNodes) * Math.cos(u * TAU * (1.2 + humPitch * 1.4)) * env;
        const amp = (0.08 + 0.07 * chordPulse) * sSize * phaseSign;
        return [x, baseY + osc * amp];
      },
      head: (u) => ease.outCubic(Math.min(1, u / 0.26)),
      tail: (u) => ease.in(Math.max(0, (u - 0.68) / 0.28)),
      width: (u) => {
        if (flat && u > 0.82) return 0;
        return chordW * (0.75 + 0.25 * Math.sin(u * Math.PI));
      },
      taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.65,
      color: lane === 0 ? chordColA : chordColB,
      alpha: flat ? (u) => (u > 0.82 ? 0 : 1) : (u) => (calm ? 0.62 : 0.90) * fade(0.10, 0.26)(u),
      glow: soft ? 0.92 : 0.10,
      segments: 24,
    });
  }

  // ---- 5. Luminous chasm mist motes rising gently between the anchor stones (real upward buoyancy).
  if (gorgeMotes > 0) {
    const moteRate = (gorgeMotes * fx.intensity) / 0.60;
    const moteCol: readonly Role[] = own('gorgeMotes')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'primary', 'accent'] : ['primary', 'accent'];
    fx.sprites({
      name: 'gorgeMotes', sprite: 'mote', at: 0.12, dur: 0.60, rate: moteRate,
      life: [0.24, 0.44],
      from: { shape: 'box', w: stoneGap * 0.92, h: 0.22 * sSize, at: [0, ringY - 0.04 * sSize] },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.28 * (calm ? 0.45 : 1), 0.85 * (calm ? 0.45 : 1)],
      gravity: -0.95, drag: 1.5,
      size: pix ? [0.046, 0.072] : flat ? [0.036, 0.058] : [0.044, 0.076],
      sizeOver: keys([0, 0.25], [0.20, 1], [0.74, 0.78], [1, 0]),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.8 },
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: moteCol, glow: soft ? 0.82 : 0.12,
    });
  }

  // ---- 6. Crisp harmonic sparks thrown off the warming anchor stones (real downward gravity & wind).
  if (runeSparks > 0) {
    const perStone = Math.max(2, Math.round((runeSparks * fx.intensity) / 2));
    const sparkCol: readonly Role[] = own('runeSparks')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'accent', 'primary'] : ['accent', 'secondary'];
    for (let side = -1; side <= 1; side += 2) {
      fx.sprites({
        name: 'runeSparks', sprite: 'spark', at: side < 0 ? 0.26 : 0.26 + ringCadence, count: perStone,
        life: [0.24, 0.46],
        from: { shape: 'disc', r: 0.16 * sSize, at: [side * halfGap, stoneY + 0.04 * sSize] },
        dir: Math.PI / 2, spread: 2.3,
        speed: [0.65 * (calm ? 0.45 : 1), 1.85 * (calm ? 0.45 : 1)],
        gravity: 2.2, drag: 1.6,
        size: pix ? [0.052, 0.084] : flat ? [0.042, 0.070] : [0.046, 0.082],
        sizeOver: keys([0, 0.35], [0.16, 1], [0.74, 0.72], [1, 0]),
        alphaOver: pix ? undefined : fade(0.08, 0.42),
        color: sparkCol, glow: soft ? 0.95 : 0.14,
      });
    }
  }

  // ---- 7. Warm resonant gorge light + held hum & harmonic chime sounds.
  fx.light({
    name: 'light', dur: mainDur, pos: [0, stoneY],
    color: 'primary',
    intensity: (u) => (0.35 + 0.85 * Math.sin(u * Math.PI)) * stoneGlow * stoneEnvAlpha(u),
    radius: (1.9 + 0.75 * ringReach) * (0.85 + 0.15 * sSize),
  });
  fx.sound('charge', { at: 0.04, volume: 0.52, pitch: 0.72 + 0.34 * humPitch });
  fx.sound('portal', { at: 0.24, volume: 0.48, pitch: 0.78 + 0.32 * humPitch });
  fx.sound('sparkle', { at: 0.44, volume: 0.42, pitch: 0.95 + 0.35 * humPitch });
  if (!calm) {
    fx.feel({ at: 0.26, shake: 0.12 * Math.min(1.4, stoneGlow), zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'energy.hummed-plank-bridge',
  title: 'Hummed Plank Bridge',
  category: 'energy',
  use: 'A held musical note warms a pair of gorge-edge anchor stones from within to pale amber, throwing thin rings of light across the rock face as a first bridge plank of light solidifies between them.',
  find: {
    en: ['hummed bridge', 'anchor stone', 'song bridge', 'light plank', 'harmonic stone', 'gorge rune', 'resonance ring', 'standing stone'],
    zh: ['哼唱之桥', '锚石', '光板桥', '共鸣符石', '峡谷光环', '声波光桥'],
  },
  events: ['spawn', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  attack: 0.06,
  extent: 2.35,
  // At max stoneGap (2.45), ringReach (1.85), stoneScale (1.45), outer spreading rings stay within 4.1 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    humPitch: { default: 1, min: 0.45, max: 1.85, about: 'Pitch of the held song note: scales standing-wave ripple frequency, harmonic ring cadence and audio pitch.' },
    stoneGlow: { default: 1, min: 0.3, max: 1.8, about: 'Warmth and internal luminosity building inside both anchor stones as they resonate.' },
    stoneGap: { default: 1.75, min: 1.1, max: 2.45, about: 'Distance between the twin gorge-edge anchor stones in units.' },
    stoneScale: { default: 1.05, min: 0.65, max: 1.45, about: 'Size of the carved anchor stones and their resonant base ledges.' },
    ringReach: { default: 1.15, min: 0.55, max: 1.85, about: 'How far the thin rings of light thrown by each anchor stone spread across the rock face.' },
    chordPulse: { default: 1, min: 0.25, max: 1.8, about: 'Width and vibration amplitude of the singing harmonic chord ribbons linking the stones.' },
    gorgeMotes: { default: 14, min: 0, max: 32, about: 'Luminous chasm mist motes lifting between the anchor stones; 0 for none.' },
    runeSparks: { default: 12, min: 0, max: 28, about: 'Crisp harmonic sparks thrown off the warming stone faces; 0 for none.' },
  },
  variants: {
    amberGorge: {
      about: 'Classic low-hum amber resonance: slate-grey anchor stones warming to honey amber with crisp golden rings and mist.',
      colors: ['#f59f00', '#6c757d', '#ffe066', '#fff9db'],
      params: { humPitch: 0.8, stoneGlow: 1.35, ringReach: 1.3, gorgeMotes: 18 },
    },
    choirSoprano: {
      about: 'High crystalline soprano note: electric cyan and sapphire stones with rapid standing waves and wide vivid rings.',
      colors: ['#4dabf7', '#364fc7', '#66d9e8', '#e7f5ff'],
      glow: 1.3,
      params: { humPitch: 1.75, stoneGap: 2.15, ringReach: 1.65, chordPulse: 1.45 },
    },
    mossCairn: {
      about: 'Quiet ancient woodland gorge: emerald and moss stones humming at an unhurried bass tempo with soft mist and no sparks.',
      colors: ['#40c057', '#2b593c', '#96f2d7', '#ebfbee'],
      speed: 0.82,
      params: { humPitch: 0.55, stoneGlow: 0.85, runeSparks: 0, gorgeMotes: 22 },
    },
    emberSpan: {
      about: 'Forged volcanic anchor stones snapping quickly with blazing crimson chords, tight gap, no spreading rings and no mist.',
      colors: ['#ff6b6b', '#495057', '#ffa94d', '#fff5f5'],
      speed: 1.2,
      params: { stoneGap: 1.25, stoneScale: 1.25, gorgeMotes: 0 },
      parts: { humRings: { off: true } },
    },
  },
  source: 'hummed-plank-bridge/hummed-plank-anchor-stone',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
