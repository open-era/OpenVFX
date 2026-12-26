import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hazardCollar, noEntrySign } from '../../shapes/no-entry.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'blinks' | 'wobble' | 'rim' | 'collar' | 'pulseReach' | 'sparks' | 'sparkSpeed';

const DURATION = 0.7;
const ACTIVE_END = 0.65;
// Radius of the prohibited circle inside its shader quad; leaves margin for the soft bloom without clipping edges.
const SIGN_RAD = 0.78;
// Extra room around soft pulse rings so their outer halo never clips against the quad border.
const RING_ROOM = 1.14;

interface BlinkWindow {
  start: number;
  end: number;
}

/**
 * Beat windows (seconds) inside the 0.7 s effect for 1, 2 or 3 blinks.
 * For the default 2 blinks this matches the brief: 0.15 s on, 0.15 s off, 0.15 s on, then fading out by 0.7 s.
 */
function blinkWindows(count: number): readonly BlinkWindow[] {
  if (count <= 1) return [{ start: 0, end: 0.42 }];
  if (count === 2) return [{ start: 0, end: 0.15 }, { start: 0.3, end: 0.45 }];
  return [{ start: 0, end: 0.11 }, { start: 0.2, end: 0.31 }, { start: 0.4, end: 0.51 }];
}

/** Envelope (0..1) of the blinking sign over layer time u (0..1 of ACTIVE_END). */
function blinkEnvelope(windows: readonly BlinkWindow[], flat: boolean): (u: number) => number {
  const last = windows[windows.length - 1] ?? { start: 0, end: 0.45 };
  const fadeSpan = Math.max(0.08, ACTIVE_END - last.end);
  return (u) => {
    const t = u * ACTIVE_END;
    if (t >= ACTIVE_END) return 0;
    if (t >= last.end) {
      const f = clamp01((t - last.end) / fadeSpan);
      return 1 - ease.in(f);
    }
    for (let i = 0; i < windows.length; i += 1) {
      const w = windows[i];
      if (w && t >= w.start && t <= w.end) {
        if (flat) return 1;
        // Quick edge ramps so soft themes blink crisply without harsh aliasing.
        const rise = clamp01((t - w.start) / 0.018);
        const drop = i === windows.length - 1 ? 1 : clamp01((w.end - t) / 0.018);
        return Math.min(rise, drop);
      }
    }
    // Between blinks: completely off in flat themes (no grey ghost/checker), dim residual outline in soft themes.
    return flat ? 0 : 0.08;
  };
}

/** Size multiplier for the sign: crisp overshoot pop on each beat, and solid shrink-to-zero exit on flat themes. */
function signScale(windows: readonly BlinkWindow[], flat: boolean, calm: boolean): (u: number) => number {
  const last = windows[windows.length - 1] ?? { start: 0, end: 0.45 };
  const fadeSpan = Math.max(0.08, ACTIVE_END - last.end);
  return (u) => {
    const t = u * ACTIVE_END;
    if (t >= ACTIVE_END) return 0;
    if (calm) {
      if (t < 0.08) return 0.72 + 0.28 * ease.outCubic(t / 0.08);
      if (t > last.end) return flat ? 1 - ease.in(clamp01((t - last.end) / fadeSpan)) : 1;
      return 1;
    }
    if (t >= last.end) {
      const f = clamp01((t - last.end) / fadeSpan);
      return flat ? 1 - ease.in(f) : 1 - 0.12 * ease.in(f);
    }
    for (let i = 0; i < windows.length; i += 1) {
      const w = windows[i];
      if (w && t >= w.start && t <= w.end) {
        const dt = t - w.start;
        if (dt < 0.07) return 0.72 + 0.28 * ease.outBack(dt / 0.07);
        return 1;
      }
    }
    // Flat themes snap cleanly to size 0 during the off gap so toon/pixel never show a ghost or checker.
    return flat ? 0 : 0.94;
  };
}

/** Both normal and reduced-motion versions share one builder so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const blinks = calm ? 1 : Math.round(fx.p.blinks);
  const windows = blinkWindows(blinks);
  const wobbleAmp = calm ? 0 : fx.p.wobble;
  const rim = fx.p.rim;
  const collarCount = fx.p.collar > 0 ? Math.max(2, Math.round(fx.p.collar)) : 0;
  const reach = fx.p.pulseReach;
  const sparkCount = fx.p.sparks;
  const sparkSpeed = fx.p.sparkSpeed;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;
  const glowAmt = flat ? 0 : 0.85;

  // Over a dark background, core gives the hot inner highlight. Over light, themes turn core dark/contrasting
  // (navy/yellow), which would tint a red danger sign, so there bad itself carries the highlight.
  const hot: Role = lightBg ? 'bad' : 'core';
  // Unrecoloured, the whole sign reads unmistakably as 'bad' danger red. When the game recolours it (one colour
  // or a list), collar/pulse take 'secondary' and the diagonal bar/sparks take 'accent', so every colour in a
  // multi-colour list shows on a substantial share of the effect.
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'bad');

  // Slight horizontal head-shake wobble damped over the blinks, plus a tiny rotational rock.
  const wobbleDir = fx.rand.sign();
  const wobbleX = (u: number): number => {
    if (wobbleAmp <= 0) return 0;
    const damp = (1 - u) * (1 - u);
    return wobbleDir * wobbleAmp * damp * Math.sin(u * TAU * (blinks + 1.5));
  };
  const wobbleRot = (u: number): number => {
    if (wobbleAmp <= 0) return 0;
    const damp = (1 - u) * (1 - u);
    return wobbleDir * wobbleAmp * 0.45 * damp * Math.sin(u * TAU * (blinks + 1.5));
  };

  // ---- 1. pulse: expanding rejection shock ring(s) drawn BEHIND the sign so the bar stays sharp and clear
  const pulseBeats = calm ? [windows[0]] : windows;
  for (let i = 0; i < pulseBeats.length; i += 1) {
    const beat = pulseBeats[i];
    const maxDur = flat ? (i === 0 ? 0.2 : 0.17) : (i === 0 ? 0.24 : 0.2);
    const pulseDur = beat ? Math.min(maxDur, ACTIVE_END - beat.start) : 0;
    if (beat && pulseDur >= 0.08) {
      const beatReach = R * k * reach * (i === 0 ? 1 : 0.92);
      const pulseColor = own('pulse', 'secondary');
      if (flat) {
        fx.shape(solidRing, {
          name: 'pulse',
          space: 'ground',
          at: beat.start,
          dur: pulseDur,
          size: beatReach,
          color: pulseColor,
          color2: pulseColor,
          color3: 'secondary',
          glow: 0,
          p: {
            radius: ramp(0.74, 0.96, ease.outCubic),
            width: ramp((i === 0 ? 0.085 : 0.07) * chunk, 0),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'pulse',
          space: 'ground',
          at: beat.start,
          dur: pulseDur,
          size: beatReach * RING_ROOM,
          color: pulseColor,
          color2: hot,
          color3: 'secondary',
          glow: 0.75,
          alpha: keys([0, 0], [0.1, i === 0 ? 0.8 : 0.6], [1, 0]),
          p: {
            radius: ramp(0.72 / RING_ROOM, 0.95 / RING_ROOM, ease.outCubic),
            width: ramp(0.1 / RING_ROOM, 0.025 / RING_ROOM, ease.out),
            bloom: lightBg ? 0.45 : 0.65,
          },
        });
      }
    }
  }

  // ---- 2. collar: segmented caution arc brackets framing the denied footprint with clean breathing room
  if (collarCount > 0) {
    const collarQuad = R * k * 1.44;
    const collarWidth = Math.max(0.075 * Math.sqrt(chunk), pix ? 0.14 / Math.max(collarQuad, 0.4) : 0);
    const collarDuty = collarCount <= 4 ? 0.42 : 0.48;
    const baseTurn = Math.PI / collarCount;
    fx.shape(hazardCollar, {
      name: 'collar',
      space: 'ground',
      dur: ACTIVE_END,
      pos: (u) => [wobbleX(u) * 0.4, 0],
      size: (u) => {
        const pop = u < 0.1 ? 0.84 + 0.16 * ease.outCubic(u / 0.1) : 1;
        const beatPulse = calm ? 0 : 0.04 * Math.max(0, Math.sin(u * TAU * blinks));
        const exitScale = flat && u > 0.72 ? 1 - ease.in(clamp01((u - 0.72) / 0.28)) : 1;
        return collarQuad * (pop + beatPulse) * exitScale;
      },
      rot: calm ? baseTurn : (u) => baseTurn + wobbleDir * 0.08 * (1 - u) * Math.sin(u * TAU * blinks),
      color: own('collar', 'secondary'),
      color2: hot,
      color3: 'secondary',
      alpha: flat ? 1 : keys([0, 0], [0.06, 0.92], [0.68, 0.88], [1, 0]),
      glow: flat ? 0 : 0.7,
      p: {
        radius: 0.84,
        width: flat ? (u) => collarWidth * (u > 0.72 ? 1 - ease.in(clamp01((u - 0.72) / 0.28)) : 1) : collarWidth,
        count: collarCount,
        duty: collarDuty,
        turn: 0,
        bloom: flat ? 0 : lightBg ? 0.45 : 0.75,
      },
    });
  }

  // ---- 3. sign: the ground-projected circle with diagonal bar in the bad role
  const signQuad = (R * k) / SIGN_RAD;
  const env = calm
    ? (u: number): number => (flat ? (u < 0.99 ? 1 : 0) : fade(0.1, 0.34)(u))
    : blinkEnvelope(windows, flat);
  const scaleCurve = signScale(windows, flat, calm);
  // Keep strokes chunky enough to stay continuous in toon and pixel themes.
  const rimWidth = Math.max(rim * Math.sqrt(chunk), pix ? 0.15 / Math.max(signQuad, 0.4) : 0);

  fx.shape(noEntrySign, {
    name: 'sign',
    space: 'ground',
    dur: ACTIVE_END,
    pos: (u) => [wobbleX(u), 0],
    size: (u) => signQuad * scaleCurve(u),
    rot: wobbleRot,
    color: 'bad',
    color2: hot,
    color3: 'accent',
    alpha: flat ? (u) => (env(u) > 0.5 ? 1 : 0) : env,
    glow: glowAmt,
    p: {
      radius: SIGN_RAD,
      width: rimWidth,
      fill: flat ? 0 : lightBg ? 0.09 : 0.18,
      bloom: flat ? 0 : lightBg ? 0.5 : 1,
      hot: flat ? 0 : lightBg ? 0 : 0.75,
      barTint: fx.recoloured('sign') ? 1 : 0,
    },
  });

  // ---- 4. sparks: denial flecks hopping radially around the rim with real gravity so game forces and floors reach them
  if (sparkCount > 0) {
    const sparkPaint: Role | readonly Role[] = fx.recoloured('sparks')
      ? (hot === 'bad' ? ['accent', 'secondary'] : ['core', 'accent', 'secondary'])
      : (hot === 'bad' ? 'bad' : ['core', 'bad', 'bad']);
    const sparkSizeOver = flat ? keys([0, 0.5], [0.16, 1], [0.7, 0.85], [1, 0]) : fall(0.3);
    const sparkAlphaOver = flat ? undefined : fade(0.06, 0.35);
    const burstOne = calm ? Math.max(2, sparkCount * 0.45) : sparkCount * fx.intensity;

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0,
      count: burstOne,
      emit: 0.03,
      life: [0.18, 0.34],
      from: { shape: 'ring', r: R * 0.92, at: [0, 0.12 * R] },
      depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.9 + 0.5 * p.u),
      speed: [sparkSpeed * 0.6, sparkSpeed],
      gravity: 7.5,
      drag: 1.6,
      size: [0.055, 0.09],
      aspect: [1.6, 2.8],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: sparkPaint,
      glow: flat ? 0 : 1,
    });

    if (!calm && windows.length >= 2 && windows[1]) {
      fx.sprites({
        name: 'sparks',
        sprite: 'mote',
        at: windows[1].start,
        count: Math.max(2, sparkCount * 0.45 * fx.intensity),
        emit: 0.02,
        life: [0.15, 0.25],
        from: { shape: 'ring', r: R * 0.88, at: [0, 0.1 * R] },
        depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.85 + 0.45 * p.u),
        speed: [sparkSpeed * 0.5, sparkSpeed * 0.8],
        gravity: 7.5,
        drag: 2.0,
        size: [0.05, 0.08],
        sizeOver: sparkSizeOver,
        alphaOver: sparkAlphaOver,
        color: sparkPaint,
        glow: flat ? 0 : 0.9,
      });
    }
  }

  // ---- 5. light: ground warning light pulsing in sync with the sign
  fx.light({
    name: 'light',
    dur: ACTIVE_END,
    pos: [0, 0.25],
    color: 'bad',
    intensity: (u) => 1.2 * env(u),
    radius: R * 3.2,
  });

  // ---- feel & dull buzz audio
  fx.feel({ shake: 0.11, zoom: -0.012 });
  fx.sound('zap', { at: 0, pitch: 0.42, volume: 0.52 });
  fx.sound('hit', { at: 0, pitch: 0.52, volume: 0.32 });
  if (windows.length >= 2 && windows[1]) {
    fx.sound('zap', { at: windows[1].start, pitch: 0.36, volume: 0.38 });
  }
}

export default defineEffect({
  id: 'ui.placement-denied',
  title: "Can't place here",
  category: 'ui',
  kind: 'rings',
  objects: ['sign'],
  use: 'The player tries to build, summon or move a unit onto an invalid tile; play it on the floor at the blocked spot.',
  find: {
    en: ['placement denied', 'cannot place tower here', 'cannot place here', 'cant place', 'tower placement denied', 'invalid spot', 'blocked tile', 'no entry', 'prohibited', 'build error', 'invalid target', 'forbidden'],
    zh: ['无法放置', '禁止建造', '位置无效', '不可放置', '禁止标志', '建造失败'],
  },
  events: ['ui.error'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  // At size 1.7 and pulseReach 2.0 the soft pulse quad reaches 1.7 x 2.0 x 1.14 = 3.88 units.
  extentMax: 4,
  params: {
    size: { default: 0.9, min: 0.5, max: 1.7, about: 'Radius of the prohibited sign on the floor, in units; 0.9 fits one building tile.' },
    blinks: { default: 2, min: 1, max: 3, about: 'How many times the sign blinks on and off before fading; rounded to a whole number.' },
    wobble: { default: 0.14, min: 0, max: 0.34, about: 'Side-to-side shake distance of the sign in units as it denies placement; 0 holds it still.' },
    rim: { default: 0.14, min: 0.08, max: 0.24, about: 'Thickness of the circle rim and diagonal bar as a share of the sign radius.' },
    collar: { default: 4, min: 0, max: 10, about: 'Outer caution arc brackets framing the denied footprint; 0 for none. Rounded to a whole number.' },
    pulseReach: { default: 1.45, min: 1.1, max: 2, about: 'How far the outward warning pulse ring expands, as a multiple of size.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Denial sparks hopping off the rim when placement is rejected; 0 for none.' },
    sparkSpeed: { default: 3.1, min: 1.4, max: 5, about: 'Launch speed of the rejection sparks in units per second; higher throws them further.' },
  },
  variants: {
    locked: {
      about: 'A heavy caution lockout: chunky amber-orange sign with eight hazard dashes and three firm wobbling blinks.',
      colors: ['#ff8c1a', '#b83214', '#ffe066'],
      params: { blinks: 3, rim: 0.22, collar: 8, wobble: 0.26, pulseReach: 1.65 },
      shake: 1.5,
    },
    subtle: {
      about: 'A quiet refusal: a smaller single-blink sign with no outer collar or sparks for gentle strategy clicks.',
      params: { size: 0.65, blinks: 1, wobble: 0.06, collar: 0, sparks: 0, pulseReach: 1.45 },
      volume: 0.55,
      shake: 0.3,
    },
    toxic: {
      about: 'A hazardous zone denial: acid-green sign with a wide violet pulse ring and a lively spray of sparks.',
      colors: ['#8ce619', '#6f2dbd', '#d4ff4a'],
      params: { collar: 6, pulseReach: 1.9, sparks: 22, sparkSpeed: 4.2, rim: 0.16 },
    },
    hologram: {
      about: 'A sleek sci-fi blueprint denial: thin neon-pink and cyan lines over a wider tile with steady precision.',
      colors: ['#ff2e88', '#00b8e6', '#ff94c2'],
      params: { size: 1.25, rim: 0.09, wobble: 0, collar: 4, pulseReach: 1.75, sparks: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
