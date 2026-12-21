import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params = 'width' | 'range' | 'flicker' | 'core' | 'shimmer' | 'emitter' | 'splash' | 'impact';

// One second: a whole number of drawings in every stepped theme (15 at 15 fps toon, 12 at 12 fps pixel).
const PERIOD = 1;
// The beam shoots out from the emitter to the target in 0.1 s, then holds seamlessly.
const OPEN = 0.1;
// Snappy laser shut-off: the outer body thins away first, leaving a hot hairline that vanishes cleanly before the end.
const RELEASE = 0.32;
// Real forces on impact sparks, so a top-down game (gravity: 0) or breeze (wind) moves them naturally.
const SPARK_GRAVITY = 8.5;
const SPARK_DRAG = 2.3;

// Unit sphere centered on the emitter for the glowing 3D muzzle core (front silhouette is a disc in 2D).
const EMITTER_ORB = {
  kind: 'lathe' as const,
  segments: 16,
  profile: Array.from({ length: 9 }, (_, i): Vec2 => {
    const a = -Math.PI * 0.5 + (i / 8) * Math.PI;
    return [i === 0 || i === 8 ? 0 : Math.cos(a), Math.sin(a)];
  }),
};

/** Shared builder for full and reduced-motion versions; `calm` removes edge flicker, camera shake and busy shimmer. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width: baseWidth, range, flicker, core: coreShare, shimmer, emitter, splash, impact } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next() * TAU;
  // Flat and pixel themes get slightly chunkier beam weight so the body and core read boldly without soft glow.
  const weight = 1 + 0.24 * (chunk - 1);
  const baseW = baseWidth * k * weight;
  const flick0 = calm ? 0 : flicker;
  const shimmer0 = calm ? shimmer * 0.3 : shimmer;
  const emitterR = (0.18 + baseW * 0.68) * emitter;
  const impactR = (0.2 + baseW * 0.74) * impact;
  const filament = fx.recoloured('core') ? 'accent' : 'core';
  const contact = fx.recoloured('impact') ? 'secondary' : 'primary';

  // Live beam geometry: aims at fx.target when the game calls handle.aim(), otherwise along +x to range.
  const tip = (): Vec2 => fx.target ?? [range, 0];
  const tip3 = (): [number, number, number] => {
    const [tx, ty] = tip();
    return [tx, ty, 0];
  };
  const span = (): { tx: number; ty: number; len: number; ux: number; uy: number; nx: number; ny: number; ang: number } => {
    const [tx, ty] = tip();
    const len = Math.max(0.2, Math.hypot(tx, ty));
    return { tx, ty, len, ux: tx / len, uy: ty / len, nx: -ty / len, ny: tx / len, ang: Math.atan2(ty, tx) };
  };
  const beamLen = (): number => span().len;
  const beamAng = (): number => span().ang;
  // Live inputs: games can pulse width or flicker while the beam is held via handle.set().
  const liveW = (): number => Math.max(0.04, Math.min(1.8, fx.input('width', baseWidth))) * k * weight;
  const liveFlicker = (): number => (calm ? 0 : Math.max(0, Math.min(2.5, fx.input('flicker', flicker))));

  // Closing curves over RELEASE (0 at stop, 1 at end). The outer body thins away first, then the hot core holds a
  // brief razor hairline before vanishing cleanly; in pixel themes it finishes one step earlier so no lone bar lingers.
  const bodyEnd = pixel ? 0.54 : 0.62;
  const coreEnd = pixel ? 0.66 : 0.74;
  const bodyThin = keys([0, 1], [0.16, 0.7], [bodyEnd * 0.76, 0.14], [bodyEnd, 0]);
  const bodyAlphaOut = keys([0, 1], [bodyEnd - 0.001, 1], [bodyEnd, 0]);
  const coreThin = keys([0, 1], [0.22, 0.86], [coreEnd * 0.78, 0.2], [coreEnd, 0]);
  const coreAlphaOut = keys([0, 1], [coreEnd - 0.001, 1], [coreEnd, 0]);
  const shimThin = keys([0, 1], [0.35, 0]);
  const shimAlphaOut = keys([0, 1], [0.349, 1], [0.35, 0]);
  // Emitter and impact orbs shrink in lockstep with the closing filament so no stray end-dots outlive the beam.
  const orbClose = keys([0, 1], [0.12, 1.04], [bodyEnd, 0.24], [coreEnd - 0.02, 0]);
  const orbAlphaOut = keys([0, 1], [coreEnd - 0.021, 1], [coreEnd - 0.02, 0]);
  const softAlphaOut = keys([0, 1], [0.5, 0.2], [coreEnd - 0.02, 0]);
  const sparkClose = { size: keys([0, 1], [0.45, 0]) };

  const introReach = ramp(0.04, 1, ease.outCubic);
  const beamTaper = (s: number): number => Math.min(1, 0.48 + s * 10, 0.48 + (1 - s) * 10);
  const introTaper = (s: number): number => beamTaper(s) * (1 - 0.38 * ease.in(clamp01((s - 0.72) / 0.28)));
  const bodyPulse = (u: number): number =>
    1 + liveFlicker() * (0.14 * Math.sin(u * TAU * 5 + phase) + 0.09 * Math.sin(u * TAU * 9 + phase * 1.7));
  const corePulse = (u: number): number =>
    1 + liveFlicker() * (0.1 * Math.sin(u * TAU * 7 + phase * 1.3));
  const shaftPath = (reach: (u: number) => number) => (s: number, u: number): [number, number, number] => {
    const sp = span();
    const d = s * reach(u);
    return [sp.tx * d, sp.ty * d, 0];
  };
  const helixPath = (turns: number, speed: number, radScale: number, phaseOff: number, flip: number) =>
    (s: number, u: number): [number, number, number] => {
      const sp = span();
      const env = Math.sin(Math.PI * s) ** 0.45;
      const r = liveW() * radScale * env;
      const th = flip * (s * turns * TAU - u * speed * TAU) + phase + phaseOff;
      const off = Math.cos(th) * r;
      return [sp.tx * s + sp.nx * off, sp.ty * s + sp.ny * off, Math.sin(th) * r];
    };
  const collarPath = (atTip: boolean, r: number, spinDir: number) => (s: number, u: number): [number, number, number] => {
    const sp = span();
    const ox = atTip ? sp.tx : 0;
    const oy = atTip ? sp.ty : 0;
    const th = s * TAU + u * TAU * spinDir + phase;
    const off = Math.cos(th) * r;
    return [ox + sp.nx * off, oy + sp.ny * off, Math.sin(th) * r];
  };

  // ---- 1. Beam body: 3D energy shaft plus a rippling plasma helix wrapping around it
  fx.ribbon({
    name: 'beam', loop: false, dur: OPEN, segments: 32,
    path: shaftPath(introReach), taper: introTaper,
    width: (u) => liveW() * (soft ? 1.85 : 1.15) * bodyPulse((u - 1) * (OPEN / PERIOD)),
    color: 'primary', glow: soft ? 0.92 : 0.22,
    close: { size: bodyThin, alpha: bodyAlphaOut },
  });
  fx.ribbon({
    name: 'beam', at: OPEN, segments: 36,
    path: shaftPath(() => 1), taper: beamTaper,
    width: (u) => liveW() * (soft ? 1.85 : 1.15) * bodyPulse(u),
    color: 'primary', glow: soft ? 0.92 : 0.22,
    close: { size: bodyThin, alpha: bodyAlphaOut },
  });
  fx.ribbon({
    name: 'beam', at: OPEN, segments: 48,
    path: (s, u) => {
      const sp = span();
      const env = Math.sin(Math.PI * s) ** 0.5;
      const r = liveW() * (0.24 + 0.36 * liveFlicker()) * env;
      const th = s * TAU * 3 - u * TAU * 4 + phase;
      const off = Math.cos(th) * r;
      return [sp.tx * s + sp.nx * off, sp.ty * s + sp.ny * off, Math.sin(th) * r];
    },
    taper: (s) => Math.sin(Math.PI * s) ** 0.35,
    width: (u) => liveW() * (0.42 + 0.16 * liveFlicker()) * bodyPulse(u),
    color: ['secondary', 'primary', 'secondary'], glow: soft ? 0.72 : 0.18,
    close: { size: bodyThin, alpha: bodyAlphaOut },
  });

  // ---- 2. Shimmer: counter-wound 3D energy helix gliding from emitter to target
  if (shimmer0 > 0) {
    fx.ribbon({
      name: 'shimmer', at: OPEN, segments: 48,
      path: helixPath(4, 5, 0.56, Math.PI, -1),
      taper: (s) => Math.sin(Math.PI * s) ** 0.5,
      width: () => liveW() * (0.2 + 0.1 * Math.min(shimmer0, 2.5)),
      color: [filament, 'accent', 'primary'], glow: soft ? 0.95 : 0.3,
      close: { size: shimThin, alpha: shimAlphaOut },
    });
  }

  // ---- 3. Hot core line: narrow white-hot inner filament riding uninterrupted down the centre of the beam
  fx.ribbon({
    name: 'core', loop: false, dur: OPEN, segments: 24,
    path: shaftPath(introReach), taper: introTaper,
    width: (u) => liveW() * coreShare * 1.15 * corePulse((u - 1) * (OPEN / PERIOD)),
    color: filament, glow: soft ? 1 : 0.25,
    close: { size: coreThin, alpha: coreAlphaOut },
  });
  fx.ribbon({
    name: 'core', at: OPEN, segments: 24,
    path: shaftPath(() => 1), taper: beamTaper,
    width: (u) => liveW() * coreShare * 1.15 * corePulse(u),
    color: filament, glow: soft ? 1 : 0.25,
    close: { size: coreThin, alpha: coreAlphaOut },
  });

  // Soft-light themes also get luminous shimmer streaks gliding rapidly around the 3D shaft.
  if (soft) {
    const edge = (side: number): Vec2 => {
      const [x, y] = tip();
      const offset = side * liveW() * 0.24 / beamLen();
      return [0.06 * x - offset * y, 0.06 * y + offset * x];
    };
    const shimmerRate = shimmer0 > 0 ? Math.round((8 + 10 * shimmer0) * fx.intensity) : 0;
    fx.sprites({
      name: 'shimmer', at: OPEN, sprite: 'spark', rate: shimmerRate, life: 0.25,
      // Launch parallel to the live beam. The core owns drift, velocity and jitter.
      from: {
        shape: 'line',
        get from() { return edge(-1); },
        get to() { return edge(1); },
      },
      get dir() { return beamAng(); },
      get speed() { return 0.88 * beamLen() / 0.25; },
      depthOffset: p => (p.r[3]! - 0.5) * liveW() * 1.15,
      spread: 0, rot: 'velocity',
      size: [Math.max(0.03, baseW * 0.11), Math.max(0.05, baseW * 0.18)],
      aspect: [4.5, 8],
      sizeOver: bump(0.42), alpha: 0.6, alphaOver: bump(0.42),
      color: ['core', 'accent', 'primary'], glow: 1, close: sparkClose,
    });
  }

  // ---- 4. Emitter: glowing 3D energy orb, aperture collar ring and ignition flare on the gun or hand origin
  const emitPulse = (u: number): number => 1 + flick0 * 0.12 * Math.sin(u * TAU * 4);
  if (soft) {
    fx.shape(glow, {
      name: 'emitter', pos: [0, 0, 0], facing: 'camera', size: (u) => emitterR * 2.4 * emitPulse(u), color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.78 + flick0 * 0.12 * Math.sin(u * TAU * 5), p: { radius: 0.92, power: 2.0 },
      close: { size: orbClose, alpha: softAlphaOut },
    });
  }
  // Brief ignition star drawn behind the orb so its spikes radiate outward cleanly in flat themes.
  if (!calm) {
    fx.shape(burst, {
      name: 'emitter', loop: false, dur: 0.15, pos: [0, 0, 0], facing: 'camera',
      size: ramp(emitterR * 3.15, emitterR * 0.65, ease.outCubic), rot: fx.rand.angle(),
      color: 'primary', color2: 'core', glow: soft ? 0.95 : 0.2,
      alpha: soft ? fall(0.25, ease.out) : 1,
      p: { radius: 0.62, spikes: 7, sharp: 2.3, inner: 0.28, jitter: 0.4 },
    });
  }
  fx.mesh({
    name: 'emitter', pos: [0, 0, 0], geometry: EMITTER_ORB,
    size: (u) => emitterR * 0.74 * emitPulse(u),
    color: 'primary', color2: 'core', color3: 'core',
    rim: 1, emissive: soft ? 1 : 0.4, fallback: 'none',
    close: { size: orbClose },
  });
  fx.ribbon({
    name: 'emitter', segments: 24,
    path: collarPath(false, emitterR * 0.78, 1),
    taper: () => 1, width: (u) => emitterR * 0.14 * emitPulse(u),
    color: ['primary', filament, 'primary'], glow: soft ? 0.85 : 0.22,
    close: { size: orbClose, alpha: orbAlphaOut },
  });
  fx.light({
    name: 'emitter', pos: [0, 0], color: 'primary',
    intensity: (u) => (0.95 + flick0 * 0.22 * Math.sin(u * TAU * 4)) * fx.intensity,
    radius: Math.max(1.6, emitterR * 7),
    close: { alpha: orbClose },
  });

  // ---- 5. Impact: hot contact glow, perpendicular 3D collar ring and sizzling flare at the far end
  const hitPulse = (u: number): number => 1 + flick0 * 0.15 * Math.sin(u * TAU * 6 + 1.1);
  if (soft) {
    fx.shape(glow, {
      name: 'impact', at: OPEN, pos: tip3, facing: 'camera', size: (u) => impactR * 2.5 * hitPulse(u),
      color: contact, color2: 'core', glow: 1,
      alpha: (u) => 0.82 + flick0 * 0.14 * Math.sin(u * TAU * 6), p: { radius: 0.92, power: 1.9 },
      close: { size: orbClose, alpha: softAlphaOut },
    });
  }
  // Crackling contact star sits behind the hot disc so its spikes frame the hit point without scribbling across it.
  if (!calm) {
    fx.shape(burst, {
      name: 'impact', at: OPEN, pos: tip3, facing: 'camera',
      size: (u) => impactR * (2.25 + 0.48 * flick0 * Math.sin(u * TAU * 5)) * (pixel ? 0.95 : 1),
      rot: (u) => u * TAU,
      color: contact, color2: 'core', glow: soft ? 0.9 : 0.15,
      alpha: soft ? 0.85 : 1,
      p: { radius: 0.60, spikes: 6, sharp: 2.4, inner: 0.3, jitter: 0.42 },
      close: { size: orbClose },
    });
  }
  fx.shape(disc, {
    name: 'impact', at: OPEN, pos: tip3, facing: 'camera', size: (u) => impactR * 1.42 * hitPulse(u),
    color: contact, color2: 'core', glow: soft ? 0.9 : 0.2,
    p: { radius: 0.54, bloom: soft ? 0.95 : 0 },
    close: { size: orbClose },
  });
  fx.ribbon({
    name: 'impact', at: OPEN, segments: 24,
    path: collarPath(true, impactR * 0.88, -1),
    taper: () => 1, width: (u) => impactR * 0.16 * hitPulse(u),
    color: [contact, filament, contact], glow: soft ? 0.88 : 0.24,
    close: { size: orbClose, alpha: orbAlphaOut },
  });
  fx.light({
    name: 'impact', at: OPEN, get pos() { return tip(); }, color: contact,
    intensity: (u) => (1.15 + flick0 * 0.25 * Math.sin(u * TAU * 5)) * fx.intensity,
    radius: Math.max(2, impactR * 8),
    close: { alpha: orbClose },
  });

  // ---- 6. Sparks: lively splash spraying back off the target in 3D under real gravity and wind
  // Resolve the live contact and the cone direction before gravity, wind and floor response.
  const source = { shape: 'point' as const, get at() { return tip(); } };

  const spd = calm ? 0.6 : 1;
  const sparkSize: readonly [number, number] = [0.064 * Math.sqrt(chunk), 0.105 * Math.sqrt(chunk)];
  // Continuous spray while the beam holds on target. Max life 0.5 s divides PERIOD (1 s) cleanly.
  fx.sprites({
    name: 'sparks', at: OPEN, sprite: 'spark', rate: splash * fx.intensity, life: [0.22, 0.5],
    from: source, get dir() { return beamAng() + Math.PI; }, spread: 2.75, speed: [3.0 * spd, 7.2 * spd],
    depthOffset: p => (p.r[3]! - 0.5) * 3.0 * spd * ease.out(p.u),
    drag: SPARK_DRAG, gravity: SPARK_GRAVITY,
    size: sparkSize, aspect: pixel ? [1.8, 2.8] : [2.8, 5.2],
    sizeOver: fall(0.35), alphaOver: fade(0.04, 0.28),
    color: ['core', 'primary', 'secondary'], glow: 1,
    close: sparkClose,
  });
  // Hot ember motes popping out of the hit spot alongside the streaks.
  const emberRate = splash > 0 ? splash * 0.35 * fx.intensity : 0;
  fx.sprites({
    name: 'sparks', at: OPEN, sprite: 'mote', rate: emberRate, life: [0.2, 0.5],
    from: source, get dir() { return beamAng() + Math.PI; }, spread: 2.9, speed: [1.8 * spd, 4.6 * spd],
    depthOffset: p => (p.r[3]! - 0.5) * 2.2 * spd * ease.out(p.u),
    drag: SPARK_DRAG, gravity: SPARK_GRAVITY,
    size: [0.06 * Math.sqrt(chunk), 0.095 * Math.sqrt(chunk)],
    sizeOver: fall(0.32), alphaOver: fade(0.05, 0.35),
    color: ['core', 'primary', 'secondary'], glow: 1,
    close: sparkClose,
  });
  // Initial impact pop right as the opening beam strikes the target at OPEN.
  const initBurst = splash > 0 ? Math.round(splash * 0.45 * k) : 0;
  fx.sprites({
    name: 'sparks', loop: false, at: OPEN, sprite: 'spark', count: initBurst, emit: 0.03, life: [0.2, 0.42],
    from: source, get dir() { return beamAng() + Math.PI; }, spread: 2.85, speed: [3.4 * spd, 7.6 * spd],
    depthOffset: p => (p.r[3]! - 0.5) * 3.2 * spd * ease.out(p.u),
    drag: SPARK_DRAG, gravity: SPARK_GRAVITY,
    size: sparkSize, aspect: pixel ? [1.8, 2.8] : [2.8, 5.2],
    sizeOver: fall(0.3), alphaOver: fade(0.04, 0.3),
    color: ['core', 'primary', 'secondary'], glow: 1,
    close: sparkClose,
  });

  // ---- Sound & camera feel
  fx.sound('zap', { volume: 0.7, pitch: 1.15 });
  fx.sound('charge', { loop: true, volume: 0.45, pitch: 1.1 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 1.4 });
  if (!calm) {
    fx.feel({ shake: 0.12, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'beam.laser',
  title: 'Laser beam',
  category: 'beam',
  kind: 'lightcast',
  use: 'A continuous beam fired from a gun, turret or hand to a live aim point; place it at the emitter, aim with handle.aim() and call stop() when firing ends.',
  find: {
    en: ['laser', 'laser beam', 'beam', 'ray', 'continuous beam', 'laser gun', 'energy beam', 'cutting beam', 'laser sight'],
    zh: ['激光', '激光束', '射线', '持续光束', '能量光束', '激光枪'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3.7,
  // At full range the contact is 7.5 from centre. The rotating flare, at
  // maximum width, impact scale and flicker together, needs another 8 units.
  extentMax: 15.5,
  center: [2.5, 0],
  elemental: true,
  params: {
    width: {
      default: 0.34, min: 0.1, max: 0.72,
      about: 'Full width of the beam body in units; 0.34 is a rifle laser, 0.72 a heavy cutter. Also driven live with handle.set("width", n).',
    },
    range: {
      default: 5, min: 2, max: 10,
      about: 'Length along +x in units when the game has not set a live aim point with handle.aim().',
    },
    flicker: {
      default: 0.65, min: 0, max: 1.5,
      about: 'How strongly the beam edges ripple and flicker; 0 holds a steady bar. Also driven live with handle.set("flicker", n).',
    },
    core: {
      default: 0.38, min: 0.12, max: 0.72,
      about: 'Width of the white-hot inner line as a share of the beam body.',
    },
    shimmer: {
      default: 1, min: 0, max: 2.5,
      about: 'Strength and density of the energy shimmer gliding along the band; 0 leaves a plain beam.',
    },
    emitter: {
      default: 1, min: 0.3, max: 2.2,
      about: 'Size of the glowing ball and ignition flare on the emitter.',
    },
    splash: {
      default: 24, min: 0, max: 55,
      about: 'Impact sparks spraying per second where the beam hits; 0 leaves only the contact glow.',
    },
    impact: {
      default: 1, min: 0.3, max: 2.2,
      about: 'Size of the hot contact light and flare at the far end of the beam.',
    },
  },
  variants: {
    sight: {
      about: 'A thin crimson targeting sight with steady edges, a pinpoint emitter and no impact sparks.',
      colors: ['#ff2a40', '#8c081a', '#ff9aa8'],
      params: { width: 0.2, flicker: 0, core: 0.44, shimmer: 0, emitter: 0.45, impact: 0.5, splash: 0 },
      parts: { shimmer: { off: true }, sparks: { off: true } },
      volume: 0.3, shake: 0,
    },
    cutter: {
      about: 'A heavy amber industrial cutting beam with fiercely rippling edges, a blazing hotspot and a shower of sparks.',
      colors: ['#ff8a1f', '#b33000', '#ffe36e'],
      params: { width: 0.58, flicker: 1.3, core: 0.46, shimmer: 1.8, emitter: 1.4, impact: 1.6, splash: 50 },
      shake: 1.6, pitch: 0.8,
    },
    disruptor: {
      about: 'An unstable acid-green disruptor with rapid shimmer pulses, jagged flickering edges and a narrow core.',
      colors: ['#5cff47', '#0f7a24', '#d8ff7a'],
      params: { width: 0.44, flicker: 1.45, core: 0.18, shimmer: 2.3, splash: 32 },
      speed: 1.25, pitch: 1.25,
    },
    sniper: {
      about: 'A long ice-blue precision beam with a crisp high-focus core and tight emitter glow.',
      colors: ['#47d1ff', '#1b5cff', '#e8fbff'],
      params: { range: 9, width: 0.2, flicker: 0.25, core: 0.58, shimmer: 1.5, emitter: 0.7, impact: 0.9, splash: 14 },
      pitch: 1.3,
    },
    void: {
      about: 'A deep violet energy beam with a broad, calm core and glowing shimmer that leaves no sparks where it hits.',
      colors: ['#9b4dff', '#3b0b8c', '#e5b8ff'],
      params: { width: 0.4, flicker: 0.35, core: 0.6, shimmer: 2, emitter: 1.3, impact: 1.2, splash: 0 },
      parts: { sparks: { off: true } },
      pitch: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
