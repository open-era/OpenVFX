import { TAU, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { songNote } from '../../shapes/song-note.ts';

type Params =
  | 'ringRadius'
  | 'thickness'
  | 'noteSize'
  | 'height'
  | 'bounces'
  | 'ripple'
  | 'sparkles'
  | 'squash'
  | 'sway';

/** Lowest point of the musical note in its own half-size units. */
const NOTE_BOTTOM = 0.78;
/** Seconds kept after the last landing for the final lift and clean exit. */
const TAIL = 0.4;
/** Share of rebound height that survives each successive bounce. */
const DECAY = 0.56;

function make(fx: Fx<Params>, calm: boolean): void {
  const { ringRadius, thickness, noteSize, height, bounces: bounceParam, ripple, sparkles, squash, sway } = fx.p;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const bounces = Math.max(2, Math.min(4, Math.round(bounceParam)));
  const ringR = ringRadius * k * (calm ? 0.92 : 1);
  const note = noteSize * k * (calm ? 0.96 : 1);
  const tube = Math.min(thickness * k, ringR * 0.34);
  const peakH = height * k * (calm ? 0.56 : 1);
  const rippleR = ripple * k;
  const side = fx.rand.sign();
  const phase = fx.rand.range(0, TAU);
  const jitter = (): number => fx.rand.range(-0.035, 0.035) * k;
  const swayAmt = Math.min(sway * k * (calm ? 0.55 : 1), ringR * 0.36);

  const contactX: number[] = [];
  for (let i = 0; i <= bounces; i += 1) {
    const direction = i % 2 === 0 ? 1 : -1;
    contactX.push(side * direction * swayAmt * Math.max(0.55, 1 - 0.09 * i) + jitter());
  }
  const dropX = -side * swayAmt * 1.15 + jitter();
  const dropPeak = peakH * 0.92;
  const peaks: number[] = [dropPeak];
  for (let i = 1; i <= bounces; i += 1) peaks.push(peakH * 0.95 * Math.pow(DECAY, i - 1));

  const weights = peaks.map((h) => Math.sqrt(Math.max(0.03, h)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const active = dur - TAIL;
  const flights = weights.map((w) => active * w / totalWeight);
  const starts: number[] = [];
  const contacts: number[] = [];
  let clock = 0;
  for (const flight of flights) {
    starts.push(clock);
    clock += flight;
    contacts.push(clock);
  }
  const firstContact = contacts[0] ?? 0;
  const lastContact = contacts[bounces] ?? active;

  const noteHeight = (t: number): number => {
    if (t <= firstContact) {
      const v = Math.max(0, Math.min(1, t / (flights[0] ?? 1)));
      return dropPeak * (1 - v * v);
    }
    for (let i = 1; i <= bounces; i += 1) {
      const end = contacts[i] ?? active;
      if (t <= end || i === bounces) {
        const begin = starts[i] ?? end;
        const v = Math.max(0, Math.min(1, (t - begin) / (flights[i] ?? 1)));
        return (peaks[i] ?? 0) * 4 * v * (1 - v);
      }
    }
    return 0;
  };

  const noteX = (t: number): number => {
    if (t <= firstContact) {
      const v = Math.max(0, Math.min(1, t / (flights[0] ?? 1)));
      return lerp(dropX, contactX[0] ?? 0, v);
    }
    for (let i = 1; i <= bounces; i += 1) {
      const end = contacts[i] ?? active;
      if (t <= end || i === bounces) {
        const begin = starts[i] ?? end;
        const v = Math.max(0, Math.min(1, (t - begin) / (flights[i] ?? 1)));
        return lerp(contactX[i - 1] ?? 0, contactX[i] ?? 0, v);
      }
    }
    return contactX[bounces] ?? 0;
  };

  const squashAt = (t: number): number => {
    let best = 0;
    for (const tc of contacts) {
      const d = Math.abs(t - tc);
      if (d < 0.095) {
        const v = 1 - d / 0.095;
        if (v * v > best) best = v * v;
      }
    }
    return best;
  };

  const ringPulseAt = (t: number): number => {
    let best = 0;
    for (const tc of contacts) {
      const ahead = t - (tc - 0.03);
      if (ahead >= 0) {
        const d = t - tc;
        const v = d < 0 ? 1 + d / 0.03 : 1 - d / 0.34;
        if (v > 0 && v * v > best) best = v * v;
      }
    }
    return best;
  };

  const finalLift = (t: number): number => {
    const ft = Math.max(0, Math.min(TAIL, t - lastContact));
    const v = Math.min(1, ft / (TAIL * 0.72));
    return ((peaks[bounces] ?? 0) * 0.82 + note * 0.34) * ease.outCubic(v);
  };

  const ringQuad = ringR * 2;
  const ringRuv = (ringR - tube * 0.5) / ringQuad;
  const ringWuv = tube / ringQuad;
  const ringFade = keys([0, 0.8], [0.04, 1], [0.9, 1], [0.972, 0], [1, 0]);
  const ringHatch = keys([0, 0.9], [0.035, 1], [0.9, 1], [0.972, 0], [1, 0]);
  const noteFade = keys([0, 0.5], [0.04, 1], [0.905, 1], [0.965, 0], [1, 0]);
  const noteHatch = keys([0, 0.88], [0.035, 1], [0.905, 1], [0.96, 0], [1, 0]);

  // ---- 1. Glowing ring pad lying on the ground: soft pool and halo, bright tube, hot filament.
  if (soft) {
    fx.shape(glow, {
      name: 'ringGlow', space: 'ground', dur,
      size: (u) => ringR * 1.7 * ringFade(u) * (1 + 0.06 * ringPulseAt(u * dur)),
      color: 'primary', color2: 'core', glow: 0.85,
      alpha: (u) => 0.25 * (0.5 + 0.55 * ringPulseAt(u * dur)) * ringHatch(u),
      p: { radius: 0.95, power: 2.1 },
    });
    fx.shape(ring, {
      name: 'ringGlow', space: 'ground', dur,
      size: (u) => ringQuad * ringFade(u) * (1 + 0.05 * ringPulseAt(u * dur)),
      color: 'secondary', color2: 'primary', glow: 0.7,
      alpha: (u) => 0.24 * (0.58 + 0.5 * ringPulseAt(u * dur)) * ringHatch(u),
      p: { radius: ringRuv, width: (tube * 2.3) / ringQuad },
    });
  }
  fx.shape(ring, {
    name: 'ring', space: 'ground', dur,
    size: (u) => ringQuad * ringFade(u) * (1 + 0.055 * ringPulseAt(u * dur)),
    color: 'primary', color2: 'secondary', glow: 0.62,
    alpha: flat ? 1 : ringHatch,
    p: { radius: ringRuv, width: (u) => ringWuv * (1 + 0.55 * ringPulseAt(u * dur)) },
  });
  fx.shape(ring, {
    name: 'ring', space: 'ground', dur,
    size: (u) => ringQuad * 0.975 * ringFade(u) * (1 + 0.05 * ringPulseAt(u * dur)),
    color: 'core', color2: 'core', glow: 0.95,
    alpha: flat ? 1 : ringHatch,
    p: { radius: ringRuv / 0.975, width: (u) => (ringWuv * 0.36 / 0.975) * (1 + 0.7 * ringPulseAt(u * dur)) },
  });

  // ---- 2. Expanding ground ripples, contact flashes and impact stars at every landing.
  for (let i = 0; i <= bounces; i += 1) {
    const tc = contacts[i] ?? active;
    const weight = i === 0 ? 1 : Math.max(0.55, Math.pow(0.82, i));
    const cx = contactX[i] ?? 0;
    const rQuad = rippleR * weight * 1.05;
    const rDur = Math.min(0.34, dur - tc - 0.06);
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: tc, dur: rDur, pos: [cx, 0],
      size: rQuad,
      color: 'accent', color2: i % 2 === 0 ? 'secondary' : 'primary', glow: 0.7,
      alpha: flat ? 1 : keys([0, 0.8], [0.12, 1], [0.6, 0.75], [1, 0]),
      p: { radius: ramp(0.18, 0.93, ease.outCubic), width: ramp(0.16, 0, ease.inOut) },
    });
    if (i === 0 || i === bounces) {
      fx.shape(ring, {
        name: 'ripple', space: 'ground', at: tc + 0.03, dur: Math.max(0.2, rDur - 0.03), pos: [cx, 0],
        size: rQuad * 0.74,
        color: 'secondary', color2: 'accent', glow: 0.82,
        alpha: flat ? 1 : keys([0, 0.75], [0.14, 1], [0.55, 0.7], [1, 0]),
        p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.13, 0, ease.in) },
      });
    }
    if (soft) {
      fx.shape(glow, {
        name: 'flash', space: 'ground', at: tc, dur: 0.3, pos: [cx, 0],
        size: ringR * 0.74 * weight,
        color: 'primary', color2: 'accent', glow: 0.88,
        alpha: keys([0, 0.5], [0.16, 0.72], [1, 0]),
        p: { radius: 0.96, power: 2.2 },
      });
    }
    const burstQuad = note * (i === 0 ? 0.58 : 0.36 + 0.16 * weight);
    fx.shape(burst, {
      name: 'flash', at: tc, dur: 0.22, pos: [cx, -note * 0.04],
      size: keys([0, burstQuad * 0.35], [0.22, burstQuad], [0.68, burstQuad * 0.92], [1, 0]),
      rot: fx.rand.range(0, TAU),
      color: 'primary', color2: 'accent', glow: 0.8,
      alpha: flat ? 1 : keys([0, 0.9], [0.2, 1], [1, 0]),
      p: { spikes: i === 0 ? 8 : 6, sharp: 2.1, inner: ramp(0.34, 0.12), jitter: 0.28 },
    });
  }

  // ---- 3. Parabolic bounce trails that follow each drop and rebound.
  for (let f = 0; f <= bounces; f += 1) {
    const flight = flights[f] ?? 0.3;
    const start = starts[f] ?? 0;
    const x0 = f === 0 ? dropX : contactX[f - 1] ?? 0;
    const x1 = contactX[f] ?? 0;
    const peak = peaks[f] ?? dropPeak;
    const trailDur = flight + 0.16;
    const land = flight / trailDur;
    const trailW = (f === 0 ? 0.105 : 0.15) * k * (calm ? 0.85 : 1) * Math.max(0.55, 1 - 0.1 * f);
    fx.ribbon({
      name: 'trail', at: start, dur: trailDur, segments: 20,
      path: (s) => {
        const v = Math.max(0, Math.min(1, s));
        const x = lerp(x0, x1, v);
        const y = note * NOTE_BOTTOM + (f === 0 ? peak * (1 - v * v) : peak * 4 * v * (1 - v));
        return [x, y];
      },
      head: (u) => Math.min(1, u / land),
      tail: (u) => Math.max(0, (u - land) / Math.max(0.001, 1 - land)),
      width: (u) => trailW * (1 - u * u),
      taper: (s) => 0.08 + 0.92 * Math.pow(Math.max(0, Math.min(1, s)), 0.7),
      color: ['secondary', 'accent', 'primary', 'core'],
      alpha: flat ? 1 : keys([0, 0.85], [0.1, 1], [1, 0.95]),
      glow: 0.85,
    });
  }

  // ---- 4. The glowing musical note: falls, compresses on the ring and rebounds, staying a note throughout.
  if (soft) {
    fx.shape(glow, {
      name: 'noteGlow', dur,
      pos: (u) => {
        const t = u * dur;
        const rise = t > lastContact ? finalLift(t) : noteHeight(t);
        const x = t > lastContact ? contactX[bounces] ?? 0 : noteX(t);
        return [x, rise + note * 0.46];
      },
      size: (u) => note * 1.6 * noteFade(u) * (1 + 0.14 * squashAt(u * dur)),
      color: 'primary', color2: 'accent', glow: 0.85,
      alpha: (u) => 0.24 * (0.62 + 0.42 * squashAt(u * dur)) * noteHatch(u),
      p: { radius: 0.95, power: 2.2 },
    });
  }
  fx.shape(songNote, {
    name: 'note', dur,
    pos: (u): Vec2 => {
      const t = u * dur;
      const q = squashAt(t);
      const rise = t > lastContact ? finalLift(t) : noteHeight(t);
      const x = t > lastContact ? contactX[bounces] ?? 0 : noteX(t);
      return [x, rise + note * NOTE_BOTTOM * (1 - squash * q)];
    },
    size: [
      (u) => {
        const q = squashAt(u * dur);
        return note * noteFade(u) * (1 + 0.58 * squash * q);
      },
      (u) => {
        const q = squashAt(u * dur);
        return note * noteFade(u) * (1 - squash * q);
      },
    ],
    rot: (u) => {
      const t = u * dur;
      const lean = (calm ? 0 : 0.12) * (t > lastContact ? contactX[bounces] ?? 0 : noteX(t)) / Math.max(0.18, swayAmt);
      const rock = (calm ? 0.04 : 0.15) * side * Math.sin(t * 4.8 + phase);
      return lean + rock * (1 - 0.45 * squashAt(t));
    },
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.52,
    alpha: noteAlphaFor(flat, noteHatch),
    p: { pair: 0, weight: 1.12 },
  });

  // ---- 5. Musical sparkles kicked up from every contact.
  for (let i = 0; i <= bounces; i += 1) {
    const tc = contacts[i] ?? active;
    const weight = i === 0 ? 1 : Math.max(0.55, Math.pow(0.8, i));
    const count = Math.max(1, Math.round(sparkles * fx.intensity * weight / (calm ? 2.4 : 1)));
    const cx = contactX[i] ?? 0;
    const speedScale = k * (calm ? 0.62 : 1) * (0.72 + 0.28 * weight);
    const life = Math.max(0.16, Math.min(0.34, dur - tc - 0.04));
    const spin: number | readonly [number, number] = calm ? 0 : [-4, 4];
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: tc, count, emit: 0.02,
      from: { shape: 'disc', r: note * 0.26, at: [cx, 0.05] },
      dir: Math.PI / 2, spread: 2.35,
      speed: [1.45 * speedScale * weight, 3.75 * speedScale],
      gravity: (calm ? 5.2 : 7.6) * k, drag: 1.5,
      life: [life * 0.68, life],
      size: [0.07 * k, 0.15 * k],
      sizeOver: keys([0, 0.65], [0.14, 1], [0.74, 0.88], [1, 0]),
      alphaOver: flat ? 1 : fade(0.08, 0.34),
      rot: [0, TAU], spin,
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  fx.light({
    name: 'ring', color: 'primary', radius: ringR * 2.15,
    intensity: (u) => (0.34 + 0.5 * ringPulseAt(u * dur)) * ringHatch(u),
  });

  fx.sound('sparkle', { volume: 0.22, pitch: 1.1 });
  for (let i = 0; i <= bounces; i += 1) {
    const tc = contacts[i] ?? active;
    if (i === 0) fx.sound('pop', { at: tc, volume: 0.46, pitch: 0.94 });
    else fx.sound('chime', { at: tc, volume: Math.max(0.2, 0.4 - 0.05 * i), pitch: 1.02 + 0.13 * i });
  }
}

function noteAlphaFor(flat: boolean, hatch: (u: number) => number): number | ((u: number) => number) {
  return flat ? 1 : hatch;
}

export default defineEffect({
  id: 'light.bounce-ring-note',
  title: 'Glowing bounce ring musical note',
  category: 'light',
  use: 'Play at a glowing ring pad to have a musical note drop onto it, rebound in diminishing hops and scatter musical sparkles.',
  find: {
    en: ['glowing bounce ring musical note', 'bouncing musical note on a glowing ring', 'note rebounding off a ring', 'glowing note bouncing back up', 'music note bounce pad', 'luminous note hop ring'],
    zh: ['发光音符弹跳圆环', '音符在光环上弹跳', '音乐符号回弹光圈', '发光音符弹起'],
  },
  events: ['pickup.item', 'spell.cast'],
  timing: 'once', duration: 2.3,
  extent: 1.9, extentMax: 2.7, center: [0, 0.42],
  kind: 'glyph', objects: [], elemental: true,
  params: {
    ringRadius: { default: 0.88, min: 0.72, max: 1.08, about: 'Outer radius of the glowing ring pad in units.' },
    thickness: { default: 0.16, min: 0.1, max: 0.24, about: 'Thickness of the glowing ring tube in units.' },
    noteSize: { default: 0.7, min: 0.54, max: 0.86, about: 'Half-size of the bouncing musical note in units.' },
    height: { default: 1.1, min: 0.78, max: 1.32, about: 'Height of the first rebound above the ring in units.' },
    bounces: { default: 3, min: 2, max: 4, about: 'Number of rebounds the note makes after it first lands.' },
    ripple: { default: 1.25, min: 0.95, max: 1.6, about: 'Reach of the widest ripple spreading from the ring in units.' },
    sparkles: { default: 12, min: 4, max: 20, about: 'Number of glowing sparkles released at the first landing.' },
    squash: { default: 0.17, min: 0.08, max: 0.28, about: 'How far the note flattens as it touches the ring.' },
    sway: { default: 0.24, min: 0.08, max: 0.34, about: 'Sideways spread of the bounce points across the ring in units.' },
  },
  variants: {
    bass: { about: 'A heavy amber note slamming a wide, low ring with few sparks.', colors: ['#ffbe3d', '#d85a24', '#fff2a6'], speed: 1.14, params: { ringRadius: 1.06, noteSize: 0.84, height: 0.84, squash: 0.28, ripple: 1.55, sparkles: 5, bounces: 2, thickness: 0.23 } },
    lullaby: { about: 'A gentle lavender note making soft airy hops on a slender pale ring.', colors: ['#b79bff', '#6f8ff2', '#f3dcff'], speed: 0.84, params: { ringRadius: 0.74, noteSize: 0.6, height: 1.28, squash: 0.12, ripple: 1.02, sparkles: 18, thickness: 0.11, sway: 0.14 } },
    pulse: { about: 'A brisk cyan note snapping off a fat magenta ring in tight bright hops.', colors: ['#3ff3ff', '#ff3fa8', '#f2ffff'], speed: 1.28, parts: { ringGlow: { off: true } }, params: { height: 1.26, ringRadius: 0.98, thickness: 0.24, noteSize: 0.76, ripple: 1.22, sparkles: 16, bounces: 4 } },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
