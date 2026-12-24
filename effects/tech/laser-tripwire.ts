import { bump, clamp01, defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { tripwireEmitter } from '../../shapes/laser-tripwire.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'beams' | 'sweep' | 'span' | 'thickness' | 'pulse' | 'emitterSize' | 'dust' | 'sparks';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
// Seconds the activation takes: emitters snap open and the laser zips across from origin to target.
const OPEN = 0.2;
// Seconds the shutdown takes after stop(): beams blink twice and switch cleanly off.
const RELEASE = 0.72;

interface FrameGeom {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  len: number;
  ang: number;
}

/** Resolve origin-to-target geometry, reading live fx.target when given or framing symmetrically across span. */
function geometry(fx: Fx<Params>): FrameGeom {
  const half = fx.p.span * 0.5;
  const ax = fx.target ? 0 : -half;
  const ay = 0;
  const bx = fx.target ? fx.target[0] : half;
  const by = fx.target ? fx.target[1] : 0;
  const dx = bx - ax;
  const dy = by - ay;
  const raw = Math.hypot(dx, dy);
  const len = Math.max(0.25, raw);
  const tx = raw > 1e-4 ? dx / raw : 1;
  const ty = raw > 1e-4 ? dy / raw : 0;
  return { ax, ay, bx, by, tx, ty, nx: -ty, ny: tx, len, ang: Math.atan2(ty, tx) };
}

/**
 * Shutdown width/size curve over release e in 0..1: crisp double-blink (off, on, off, on, off) sized cleanly in width
 * rather than alpha so flat and pixel themes never ghost or checker. Both blinks stay full width in flat/pixel themes
 * so the beam never drops below a whole pixel line. Reduced motion shrinks calmly once without blinking.
 */
function blinkClose(calm: boolean, flat: boolean): (e: number) => number {
  if (calm) return keys([0, 1], [0.42, 0.35], [0.62, 0], [1, 0]);
  const second = flat ? 1.0 : 0.92;
  return (e) => {
    if (e < 0.13) return 0;
    if (e < 0.31) return 1.05;
    if (e < 0.45) return 0;
    if (e < 0.64) return second;
    if (!flat && e < 0.72) return second * (1 - (e - 0.64) / 0.08);
    return 0;
  };
}

/** Binary alpha companion to blinkClose: 1 while lit (solid, zero flat-fade ghosts) and 0 when switched off. */
function blinkAlpha(closeSize: (e: number) => number): (e: number) => number {
  return (e) => (closeSize(e) > 1e-4 ? 1 : 0);
}

/** Emitter housing shutdown curve: holds through both blinks, then folds cleanly shut before the release ends. */
function emitterClose(calm: boolean): (e: number) => number {
  if (calm) return keys([0, 1], [0.5, 0.5], [0.72, 0], [1, 0]);
  return keys([0, 1], [0.64, 1], [0.78, 0], [1, 0]);
}

/** Distance from point (px, py) to segment (x0, y0)-(x1, y1). */
function segDist(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const l2 = vx * vx + vy * vy;
  if (l2 < 1e-6) return Math.hypot(px - x0, py - y0);
  const t = clamp01(((px - x0) * vx + (py - y0) * vy) / l2);
  return Math.hypot(px - (x0 + vx * t), py - (y0 + vy * t));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(1, Math.round(fx.p.beams));
  const sweep = calm ? 0 : fx.p.sweep;
  const thick = fx.p.thickness;
  const pulseAmp = calm ? 0 : fx.p.pulse;
  const emitSize = fx.p.emitterSize;
  const dustRate = fx.p.dust * fx.intensity;
  const sparkRate = fx.p.sparks * fx.intensity;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';

  // Role mapping:
  // Unrecoloured, every part reads as security-laser red ('bad') with a white-hot core on dark backdrops.
  // Over a light backdrop, unrecoloured 'core' turns deep ink (navy in neon), so we stay in 'bad'.
  // When whole-play recoloured, 'secondary' paints emitters/beamGlow/muzzle and 'accent' paints dust/sparks/lenses,
  // so 2- and 3-colour lists show every colour cleanly across all themes.
  const whole = fx.recoloured();
  const own = (role: Role): Role => (whole ? role : 'bad');
  const hot = (part: string): Role => {
    if (fx.recoloured(part) && !whole) return 'bad';
    return onLight && !whole ? 'bad' : 'core';
  };

  // Flat/pixel themes stay solid (glow: 0) to prevent premultiplied alpha dither warnings.
  const beamGlow = flat ? 0 : 1;
  const softGlow = flat ? 0 : 0.85;
  const closeBeam = blinkClose(calm, flat);
  const closeBeamAlpha = blinkAlpha(closeBeam);
  const closeNode = emitterClose(calm);
  const closeNodeAlpha = blinkAlpha(closeNode);
  const closeMote = { size: keys([0, 1], [0.35, 0]) };

  const g0 = geometry(fx);
  const fanHalf = (len: number): number => (count === 1 ? 0 : Math.min(1.25, 0.28 * (count - 1) * Math.min(1.2, len / 4.2)));
  const fanFrac = (i: number): number => (count === 1 ? 0 : (i / (count - 1)) * 2 - 1);

  const hubSize = emitSize * (1 + 0.06 * (count - 1)) * Math.sqrt(k);
  const recSize = emitSize * (count > 2 ? 0.84 : 0.96) * Math.sqrt(k);

  // Per-beam endpoints at layer time u (sway is 0 during intro and sin(u * TAU) during standing loop).
  const beamEnds = (i: number, u: number, moving: boolean): { p0: Vec2; p1: Vec2; ang: number } => {
    const g = geometry(fx);
    const f = fanFrac(i);
    const fh = fanHalf(g.len);
    const sway = moving ? sweep * Math.sin(u * TAU) : 0;
    const offA = f * fh * 0.14;
    const offB = f * fh + sway;
    const x0 = g.ax + g.nx * offA + g.tx * (hubSize * 0.44);
    const y0 = g.ay + g.ny * offA + g.ty * (hubSize * 0.44);
    const x1 = g.bx + g.nx * offB - g.tx * (recSize * 0.44);
    const y1 = g.by + g.ny * offB - g.ty * (recSize * 0.44);
    return { p0: [x0, y0], p1: [x1, y1], ang: Math.atan2(y1 - y0, x1 - x0) };
  };

  // Beam thickness with crisp pixel floor so thin tripwires stay unbroken solid lines in pixel art at every scale.
  const baseW = Math.max(thick * k, pix ? 0.155 : flat ? 0.12 : 0.052);
  const beat = pulse(2); // 1 Hz gentle pulse (2 cycles per 2 s period, well under 3 Hz limit)
  const introGrow = (u: number): number => 0.25 + 0.75 * ease.outBack(u);
  // Straight beams need only 2 segments: zero internal diagonal vertices to zig-zag against the pixel grid.
  const beamSegs = 2;

  // Prebuild per-beam path and pulse helpers so each ribbon pass stays contiguous for optimal draw-item batching.
  const beamSpecs = Array.from({ length: count }, (_, i) => {
    const phase = (i * 0.17) % 1;
    const pulseMul = (u: number): number => (flat
      ? 1 + pulseAmp * 0.42 * beat((u + phase) % 1)
      : 1 + pulseAmp * (beat((u + phase) % 1) - 0.5) * 0.8);
    const introPath = (s: number): Vec2 => {
      const { p0, p1 } = beamEnds(i, 0, false);
      return [lerp(p0[0], p1[0], s), lerp(p0[1], p1[1], s)];
    };
    const loopPath = (s: number, u: number): Vec2 => {
      const { p0, p1 } = beamEnds(i, u, true);
      return [lerp(p0[0], p1[0], s), lerp(p0[1], p1[1], s)];
    };
    return { phase, pulseMul, introPath, loopPath };
  });

  // ---- 1. Beams (contiguous passes so ribbons batch cleanly within the draw-item budget even at beams = 5)
  // Soft outer laser aura (soft themes only, carrying 'secondary' when recoloured).
  if (soft) {
    for (const b of beamSpecs) {
      fx.ribbon({
        name: 'beamGlow', loop: false, dur: OPEN, path: b.introPath, head: ramp(0, 1, ease.outCubic), tail: 0,
        width: baseW * 3.0, taper: () => 1, color: own('secondary'), alpha: 0.32, glow: 1, segments: beamSegs,
      });
      fx.ribbon({
        name: 'beamGlow', at: OPEN, path: b.loopPath, head: 1, tail: 0,
        width: (u) => baseW * 3.0 * b.pulseMul(u), taper: () => 1, color: own('secondary'),
        alpha: (u) => 0.28 + 0.12 * pulseAmp * beat((u + b.phase) % 1), glow: 1, segments: beamSegs,
        close: { size: closeBeam, alpha: closeBeamAlpha },
      });
    }
  }

  // Crisp main tripwire beams in the 'bad' role.
  for (const b of beamSpecs) {
    fx.ribbon({
      name: 'beams', loop: false, dur: OPEN, path: b.introPath, head: ramp(0, 1, ease.outCubic), tail: 0,
      width: baseW, taper: () => 1, color: 'bad', alpha: 1, glow: beamGlow, segments: beamSegs,
    });
    fx.ribbon({
      name: 'beams', at: OPEN, path: b.loopPath, head: 1, tail: 0,
      width: (u) => baseW * b.pulseMul(u), taper: () => 1, color: 'bad', alpha: 1, glow: beamGlow, segments: beamSegs,
      close: { size: closeBeam, alpha: closeBeamAlpha },
    });
  }

  // Hot inner laser filament on dark soft themes for unmistakable optical intensity.
  if (soft && !onLight) {
    for (const b of beamSpecs) {
      fx.ribbon({
        name: 'beams', loop: false, dur: OPEN, path: b.introPath, head: ramp(0, 1, ease.outCubic), tail: 0,
        width: baseW * 0.4, taper: () => 1, color: hot('beams'), alpha: 0.9, glow: 1, segments: beamSegs,
      });
      fx.ribbon({
        name: 'beams', at: OPEN, path: b.loopPath, head: 1, tail: 0,
        width: (u) => baseW * 0.4 * b.pulseMul(u), taper: () => 1, color: hot('beams'),
        alpha: (u) => 0.8 + 0.2 * pulseAmp * beat((u + b.phase) % 1), glow: 1, segments: beamSegs,
        close: { size: closeBeam, alpha: closeBeamAlpha },
      });
    }
  }

  // ---- 2. Emitters at both ends (origin hub + receiver diodes)
  const emitColor: Role = own('secondary');
  const lensColor: Role = whole ? 'accent' : fx.recoloured('emitters') ? 'accent' : hot('emitters');
  const ledPulse = (u: number): number => 0.72 + 0.28 * (pulseAmp > 0 ? beat(u) : 1);

  const hubPos = (): Vec2 => {
    const g = geometry(fx);
    return [g.ax, g.ay];
  };
  const hubRot = (u: number, moving: boolean): number => {
    const g = geometry(fx);
    const sway = moving ? sweep * Math.sin(u * TAU) : 0;
    return g.ang + Math.atan2(sway, g.len);
  };

  // Origin emitter: intro + standing loop.
  fx.shape(tripwireEmitter, {
    name: 'emitters', loop: false, dur: OPEN, pos: () => hubPos(), rot: () => hubRot(0, false),
    size: (u) => hubSize * introGrow(u), color: emitColor, color2: lensColor, color3: 'secondary',
    glow: softGlow, p: { lit: 1, bloom: soft ? 1 : 0 },
  });
  fx.shape(tripwireEmitter, {
    name: 'emitters', at: OPEN, pos: () => hubPos(), rot: (u) => hubRot(u, true),
    size: hubSize, color: emitColor, color2: lensColor, color3: 'secondary',
    glow: softGlow, p: { lit: ledPulse, bloom: soft ? 1 : 0 },
    close: { size: closeNode, alpha: closeNodeAlpha, p: { lit: closeBeam } },
  });

  // Target receiver emitter(s): one per beam endpoint, tracking the sweep cleanly.
  for (let i = 0; i < count; i += 1) {
    const recPos = (u: number, moving: boolean): Vec2 => {
      const g = geometry(fx);
      const f = fanFrac(i);
      const fh = fanHalf(g.len);
      const sway = moving ? sweep * Math.sin(u * TAU) : 0;
      const offB = f * fh + sway;
      return [g.bx + g.nx * offB, g.by + g.ny * offB];
    };
    const recRot = (u: number, moving: boolean): number => beamEnds(i, u, moving).ang + Math.PI;

    fx.shape(tripwireEmitter, {
      name: 'emitters', loop: false, dur: OPEN, pos: () => recPos(0, false), rot: () => recRot(0, false),
      size: (u) => recSize * introGrow(u), color: emitColor, color2: lensColor, color3: 'secondary',
      glow: softGlow, p: { lit: ramp(0.25, 1, ease.out), bloom: soft ? 1 : 0 },
    });
    fx.shape(tripwireEmitter, {
      name: 'emitters', at: OPEN, pos: (u) => recPos(u, true), rot: (u) => recRot(u, true),
      size: recSize, color: emitColor, color2: lensColor, color3: 'secondary',
      glow: softGlow, p: { lit: ledPulse, bloom: soft ? 1 : 0 },
      close: { size: closeNode, alpha: closeNodeAlpha, p: { lit: closeBeam } },
    });
  }

  // ---- 3. Muzzle aperture rings / optical flares at emitter nozzles
  // Drawn on the origin projector hub and (for 1-2 beams) on each receiver; for 3+ beam fans the receiver diodes'
  // own built-in lens and bloom carry the far wall while keeping draw items comfortably within budget.
  const muzCol = own('secondary');
  const muzHot = whole ? 'accent' : fx.recoloured('muzzle') ? 'accent' : hot('muzzle');
  const muzSize = emitSize * 0.95 * Math.sqrt(k);
  const muzA = (): Vec2 => {
    const g = geometry(fx);
    return [g.ax + g.tx * hubSize * 0.44, g.ay + g.ty * hubSize * 0.44];
  };
  const muzRec = (i: number) => (u: number, moving: boolean): Vec2 => {
    const g = geometry(fx);
    const f = fanFrac(i);
    const fh = fanHalf(g.len);
    const sway = moving ? sweep * Math.sin(u * TAU) : 0;
    const offB = f * fh + sway;
    return [g.bx + g.nx * offB - g.tx * recSize * 0.44, g.by + g.ny * offB - g.ty * recSize * 0.44];
  };
  const recMuzzleCount = count <= 2 ? count : 0;

  if (flat) {
    fx.shape(solidRing, {
      name: 'muzzle', loop: false, dur: OPEN, pos: () => muzA(), size: muzSize * 1.15,
      color: muzCol, color2: muzHot, color3: 'accent', glow: 0,
      p: { radius: ramp(0.2, 0.86, ease.outCubic), width: ramp(0.18, 0) },
    });
    fx.shape(solidRing, {
      name: 'muzzle', at: OPEN, pos: () => muzA(), size: muzSize * 0.54,
      color: muzCol, color2: muzHot, color3: 'accent', glow: 0,
      p: { radius: (u) => 0.36 + 0.14 * ease.out(beat(u)), width: (u) => 0.18 + 0.05 * beat(u) },
      close: { size: closeBeam, alpha: closeBeamAlpha },
    });
    for (let i = 0; i < recMuzzleCount; i += 1) {
      const posB = muzRec(i);
      fx.shape(solidRing, {
        name: 'muzzle', at: OPEN, pos: (u) => posB(u, true), size: muzSize * 0.54,
        color: muzCol, color2: muzHot, color3: 'accent', glow: 0,
        p: { radius: (u) => 0.36 + 0.14 * ease.out(beat(u)), width: (u) => 0.18 + 0.05 * beat(u) },
        close: { size: closeBeam, alpha: closeBeamAlpha },
      });
    }
  } else {
    fx.shape(ring, {
      name: 'muzzle', loop: false, dur: OPEN, pos: () => muzA(), size: muzSize * 1.25,
      color: muzCol, color2: muzHot, color3: 'accent', glow: 1, alpha: keys([0, 0.85], [0.5, 0.55], [1, 0]),
      p: { radius: ramp(0.18, 0.8, ease.outCubic), width: ramp(0.15, 0.03, ease.out) },
    });
    fx.shape(glow, {
      name: 'muzzle', at: OPEN, pos: () => muzA(), size: muzSize * 0.9,
      color: muzCol, color2: muzHot, color3: 'accent', glow: 1,
      alpha: (u) => (onLight ? 0.34 : 0.48) + 0.2 * (pulseAmp > 0 ? beat(u) : 0.5), p: { power: 2.6 },
      close: { size: closeBeam, alpha: closeBeamAlpha },
    });
    for (let i = 0; i < recMuzzleCount; i += 1) {
      const posB = muzRec(i);
      fx.shape(glow, {
        name: 'muzzle', at: OPEN, pos: (u) => posB(u, true), size: muzSize * 0.9,
        color: muzCol, color2: muzHot, color3: 'accent', glow: 1,
        alpha: (u) => (onLight ? 0.34 : 0.48) + 0.2 * (pulseAmp > 0 ? beat(u) : 0.5), p: { power: 2.6 },
        close: { size: closeBeam, alpha: closeBeamAlpha },
      });
    }
  }

  // ---- 4. Dust motes drifting across the passage that light up as they cross a beam
  // Max life 1 s divides PERIOD (2 s) cleanly for seamless looping; real gravity pulls dust gently across the beams.
  const fh0 = fanHalf(g0.len);
  const bandH = Math.max(0.7, (fh0 + sweep) * 2 + 0.72);
  const midX = (g0.ax + g0.bx) * 0.5;
  const midY = (g0.ay + g0.by) * 0.5;
  const dustColor: Role | readonly Role[] = whole
    ? 'accent'
    : fx.recoloured('dust')
      ? 'bad'
      : onLight
        ? 'bad'
        : ['core', 'bad'];

  const staticSegs: readonly { x0: number; y0: number; x1: number; y1: number }[] = Array.from({ length: count }, (_, i) => {
    const { p0, p1 } = beamEnds(i, 0, false);
    return { x0: p0[0], y0: p0[1], x1: p1[0], y1: p1[1] };
  });
  const litRadius = Math.max(0.28, thick * 2.4 + sweep * 0.5);
  const dustLightUp = (p: Particle): void => {
    let best = 99;
    for (let i = 0; i < staticSegs.length; i += 1) {
      const s = staticSegs[i];
      if (s) {
        const d = segDist(p.x, p.y, s.x0, s.y0, s.x1, s.y1);
        if (d < best) best = d;
      }
    }
    const near = clamp01(1 - best / litRadius);
    const wave = sweep > 0 ? 0.55 + 0.45 * Math.sin(p.u * TAU + p.r[0] * TAU) : 1;
    const lit = near * near * wave;
    // Dust flares brightly when crossing a beam; sized cleanly in flat themes (which chunk small marks up).
    p.size *= flat ? 0.55 + 0.72 * lit : 0.55 + 1.25 * lit;
    const shade = 0.54 + 0.46 * lit;
    p.rgb[0] *= shade;
    p.rgb[1] *= shade;
    p.rgb[2] *= shade;
    if (!flat) p.alpha *= 0.34 + 0.66 * lit;
  };

  if (dustRate > 0) {
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: dustRate, life: [0.65, 1],
      from: { shape: 'box', w: g0.len * 0.84, h: bandH, at: [midX, midY + 0.28] },
      dir: -Math.PI * 0.5, spread: 0.9, speed: [0.12, 0.32], gravity: 0.85, drag: 0.7,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.0 },
      size: flat ? [0.044, 0.068] : [0.065, 0.11],
      sizeOver: pix ? keys([0, 0.35], [0.15, 1], [0.78, 0.9], [1, 0]) : keys([0, 0.25], [0.15, 1], [0.8, 0.85], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.14, 0.22),
      color: dustColor, glow: beamGlow, each: dustLightUp, close: closeMote,
    });
  }

  // ---- 5. Crossing scintillations along the beam + shut-off sparks on stop
  const sparkColor: Role | readonly Role[] = whole
    ? 'accent'
    : fx.recoloured('sparks')
      ? 'bad'
      : onLight
        ? 'bad'
        : ['core', 'bad'];

  if (sparkRate > 0) {
    if (sweep > 0) {
      fx.sprites({
        name: 'sparks', at: OPEN, sprite: 'flare', rate: sparkRate, life: [0.22, 0.45],
        from: { shape: 'box', w: g0.len * 0.82, h: Math.max(0.5, (fh0 + sweep) * 1.6), at: [midX, midY] },
        dir: -Math.PI * 0.5, spread: 1.6, speed: [0.08, 0.22], gravity: 0.55, drag: 1.5,
        size: flat ? [0.046, 0.072] : [0.075, 0.125], sizeOver: bump(0.35),
        alphaOver: pix ? undefined : bump(0.35), spin: calm || pix ? 0 : [-3, 3],
        color: sparkColor, glow: beamGlow, close: closeMote,
      });
    } else {
      const perBeam = sparkRate / count;
      for (let i = 0; i < count; i += 1) {
        const { p0, p1 } = beamEnds(i, 0, false);
        fx.sprites({
          name: 'sparks', at: OPEN, sprite: 'flare', rate: perBeam, life: [0.25, 0.5],
          from: { shape: 'line', from: p0, to: p1 },
          dir: -Math.PI * 0.5, spread: 1.6, speed: [0.08, 0.24], gravity: 0.55, drag: 1.5,
          size: flat ? [0.048, 0.072] : [0.078, 0.13], sizeOver: bump(0.35),
          alphaOver: pix ? undefined : bump(0.35), spin: calm || pix ? 0 : [-3, 3],
          color: sparkColor, glow: beamGlow, close: closeMote,
        });
      }
    }
    // Crisp shut-off spark pops at both ends when the beams blink off on stop (finish well before release end).
    const stopAt = calm ? RELEASE * 0.2 : RELEASE * 0.46;
    const stopLife: readonly [number, number] = calm ? [0.1, 0.16] : [0.12, 0.19];
    const stopSpeed: readonly [number, number] = calm ? [0.6, 1.4] : [1.1, 2.5];
    fx.sprites({
      name: 'sparks', when: 'stop', at: stopAt, sprite: 'spark',
      count: Math.max(3, Math.round(sparkRate * 0.55)), emit: 0.025, life: stopLife,
      from: { shape: 'point', at: [g0.ax + g0.tx * hubSize * 0.4, g0.ay + g0.ty * hubSize * 0.4] },
      dir: g0.ang, spread: 1.6, speed: stopSpeed,
      gravity: 3.5, drag: 4.5, size: flat ? [0.04, 0.062] : [0.055, 0.085], aspect: pix ? 1 : [2, 3],
      sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), color: sparkColor, glow: beamGlow,
    });
    fx.sprites({
      name: 'sparks', when: 'stop', at: stopAt, sprite: 'spark',
      count: Math.max(3, Math.round(sparkRate * 0.55)), emit: 0.025, life: stopLife,
      from: { shape: 'point', at: [g0.bx - g0.tx * recSize * 0.4, g0.by - g0.ty * recSize * 0.4] },
      dir: g0.ang + Math.PI, spread: 1.6, speed: stopSpeed,
      gravity: 3.5, drag: 4.5, size: flat ? [0.04, 0.062] : [0.055, 0.085], aspect: pix ? 1 : [2, 3],
      sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), color: sparkColor, glow: beamGlow,
    });
  }

  // ---- 6. Dynamic lights at both ends
  fx.light({
    name: 'light', pos: [g0.ax, g0.ay], color: 'bad',
    intensity: (u) => 0.9 + 0.25 * pulseAmp * beat(u), radius: 2.4 + emitSize * 2,
    close: { alpha: closeBeam },
  });
  fx.light({
    name: 'light', pos: [g0.bx, g0.by], color: 'bad',
    intensity: (u) => 0.9 + 0.25 * pulseAmp * beat(u), radius: 2.4 + emitSize * 2,
    close: { alpha: closeBeam },
  });

  // ---- Sounds & subtle camera feel
  fx.sound('zap', { volume: 0.45, pitch: 1.4 });
  fx.sound('charge', { loop: true, volume: 0.28, pitch: 1.25 });
  fx.sound('pop', { when: 'stop', at: RELEASE * 0.12, volume: 0.35, pitch: 1.45 });
  fx.sound('pop', { when: 'stop', at: RELEASE * 0.46, volume: 0.48, pitch: 0.85 });
  if (!calm) {
    fx.feel({ at: 0, shake: 0.03 });
    fx.feel({ when: 'stop', at: RELEASE * 0.46, shake: 0.04 });
  }
}

export default defineEffect({
  id: 'tech.laser-tripwire',
  title: 'Laser tripwire',
  category: 'tech',
  kind: 'lightcast',
  objects: ['emitters'],
  use: 'Security lasers stretched across a passage from origin to target: place it on the wall emitter, aim at the opposite wall, and stop it when disarmed.',
  find: {
    en: ['laser tripwire', 'security laser', 'tripwire', 'laser alarm', 'laser beam', 'hallway laser', 'laser grid', 'stealth trap'],
    zh: ['激光绊线', '红外警报', '安防激光', '激光陷阱', '激光射线', '红外线'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.9,
  extentMax: 5.0,
  params: {
    beams: { default: 1, min: 1, max: 5, about: 'Number of laser beams stretched across the passage; 1 is a single tripwire, more form a fan. Rounded to a whole number.' },
    sweep: { default: 0, min: 0, max: 1.2, about: 'Distance in units the beams sweep slowly up and down over each 2 s cycle; 0 holds them still.' },
    span: { default: 4.4, min: 2, max: 7.2, about: 'Length of the tripwire in units when no target point is given.' },
    thickness: { default: 0.08, min: 0.045, max: 0.16, about: 'Width of each thin security beam in units: 0.045 a razor thread, 0.16 a bold line.' },
    pulse: { default: 0.25, min: 0, max: 0.7, about: 'Depth of the faint pulse along the beams and emitter lights; 0 holds them steady.' },
    emitterSize: { default: 0.46, min: 0.24, max: 0.66, about: 'Size of the glowing wall emitter and receiver nodes at both ends, in units.' },
    dust: { default: 24, min: 0, max: 48, about: 'Dust motes per second drifting across the passage that light up as they cross a beam; 0 for none.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Bright crossing scintillations per second along the beams and shut-off sparks on stop; 0 for none.' },
  },
  variants: {
    vault: {
      about: 'A high-security vault fan: three sweeping crimson beams with dense dust catching the light.',
      params: { beams: 3, sweep: 0.75, dust: 34, emitterSize: 0.48 },
    },
    scanner: {
      about: 'A cyan biometric scanner: a single bold sweeping beam with bright sparkling dust.',
      colors: ['#2ef2ff', '#0077ff', '#d8ffff'],
      params: { beams: 1, sweep: 1.0, thickness: 0.12, dust: 36, sparks: 16 },
    },
    grid: {
      about: 'A five-beam amber security fan stretched taut across a wide passage with strong pulsing.',
      colors: ['#ffaa1d', '#d94f00', '#fff0a6'],
      params: { beams: 5, sweep: 0, thickness: 0.065, emitterSize: 0.36, pulse: 0.45 },
    },
    stealth: {
      about: 'A long, thin violet covert tripwire spanning a wide corridor with sparse dust and quiet emitters.',
      colors: ['#a832ff', '#5214b8', '#e6b8ff'],
      params: { span: 5.4, thickness: 0.062, emitterSize: 0.38, dust: 16, sparks: 6, pulse: 0.12 },
    },
    perimeter: {
      about: 'A heavy industrial containment barrier: twin green sweeping beams with large emitters.',
      colors: ['#4dff5a', '#168f3a', '#d8ff6b'],
      params: { beams: 2, sweep: 0.45, thickness: 0.13, emitterSize: 0.56, pulse: 0.55 },
    },
  },
  source: 'atomic-age/pulse-tripwire',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
