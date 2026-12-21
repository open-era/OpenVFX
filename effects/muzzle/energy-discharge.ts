import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { barrelRing, energyStreak } from '../../shapes/energy-muzzle.ts';

type Params = 'size' | 'ringCount' | 'ringTravel' | 'streakLength' | 'arcs' | 'motes' | 'reach' | 'coolTime';

// Total clip length: emitter flare/rings/arcs finish by 0.24 s; cooling glow cools cleanly by coolTime (default 0.30 s, max 0.34 s).
const DURATION = 0.36;

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const S = fx.p.size * k;
  const ringCount = Math.round(fx.p.ringCount);
  const travel = fx.p.ringTravel * k;
  const streakLen = fx.p.streakLength * S;
  const arcCount = Math.round(fx.p.arcs);
  const moteCount = fx.p.motes * fx.intensity;
  const reach = fx.p.reach * k;
  const coolDur = fx.p.coolTime;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  // ---- 1. Cooling emitter glow at (0, 0): lingers faintly for coolTime (0.3 s) as the muzzle cools down.
  // Soft themes use a smooth fading glow; flat themes shrink a crisp solid pip so toon/pixel leave no smudge or checker.
  if (soft) {
    fx.shape(glow, {
      name: 'coolGlow', dur: coolDur, pos: [0, 0], size: ramp(0.62 * S, 0.3 * S, ease.out),
      color: 'secondary', color2: 'primary', glow: 0.9,
      alpha: keys([0, 0.72], [0.22, 0.48], [0.7, 0.2], [1, 0]),
      p: { power: 2.1 },
    });
  } else {
    fx.shape(disc, {
      name: 'coolGlow', dur: coolDur, pos: [0, 0],
      size: keys([0, 0.24 * S], [0.28, 0.2 * S], [0.84, 0.08 * S], [1, 0]),
      color: 'secondary', color2: 'primary', glow: 0.25,
      alpha: keys([0, 1], [0.84, 1], [0.95, 0]),
      p: { radius: 0.78, hole: -0.1, bloom: 0 },
    });
  }

  // ---- 2. Round hot-core flare popping at the emitter right on fire (0.00..0.13 s).
  const flareDur = calm ? 0.14 : 0.12;
  fx.shape(disc, {
    name: 'flare', dur: flareDur, pos: [0, 0],
    size: keys([0, 0.22 * S], [0.18, 0.5 * S], [0.58, 0.34 * S], [1, 0]),
    color: 'primary', color2: 'core', glow: 1,
    alpha: keys([0, 1], [0.74, 1], [0.95, 0]),
    p: { radius: 0.74, hole: -0.1, bloom: soft ? 1 : 0 },
  });

  // ---- 3. Short horizontal anamorphic lens streak piercing cleanly across the emitter (0.00..0.14 s).
  const streakDur = calm ? 0.15 : 0.135;
  const streakW = Math.max(0.5, streakLen * 1.08);
  const streakH = Math.max(0.2, 0.27 * S);
  const streakAspect = streakW / streakH;
  const baseThick = Math.min(0.28, 0.16 + 0.045 * Math.max(0, chunk - 1));
  fx.shape(energyStreak, {
    name: 'streak', dur: streakDur, pos: [0, 0],
    size: [streakW, streakH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 1,
    alpha: keys([0, 1], [0.72, 1], [0.9, 0]),
    p: {
      span: keys([0, 0.42], [0.18, 0.88], [0.72, 0.74], [1, 0.16]),
      thick: keys([0, baseThick * 1.15], [0.22, baseThick], [0.82, 0]),
      bloom: soft ? 1 : 0,
      aspect: streakAspect,
    },
  });

  // ---- 4. Thin upright ring(s) snapping out around the barrel's +x axis and travelling forward as they fade.
  const ringAspect = 0.36;
  const drawnRings = calm ? Math.min(ringCount, 2) : ringCount;
  for (let i = 0; i < drawnRings; i += 1) {
    const frac = drawnRings > 1 ? i / (drawnRings - 1) : 0;
    const delay = i * 0.03;
    const dur = Math.max(0.16, 0.21 - i * 0.01);
    const scale = 1 - frac * 0.24;
    const maxR = (0.74 + 0.12 * (1 - frac)) * S * scale;
    const dist = travel * (1 - frac * 0.28);
    const ringW = Math.min(0.19, (0.095 + 0.025 * Math.max(0, chunk - 1)) * (1 - frac * 0.12));
    // The muzzle lip catches a brief reflection as each ring leaves it.
    fx.shape(barrelRing, {
      name: 'rings', at: delay, dur: dur * 0.24, facing: 'upright', pos: [0.1 * S, 0, 0],
      size: [maxR * ringAspect * 1.2, maxR * 1.2],
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0.95,
      alpha: fall(0.2), p: { radius: 0.22, width: ramp(ringW, 0, ease.out), aspect: ringAspect, bloom: soft ? 1 : 0 },
    });
    const expand = ramp(0.22, 0.78, ease.outCubic);
    const thickness = keys([0, ringW * 1.25], [0.22, ringW], [0.8, 0]);
    const fade = keys([0, 1], [0.72, 1], [0.84, 0]);
    const loop = (s: number, u: number): Vec3 => {
      const a = 2 * Math.PI * s, r = maxR * 1.2 * expand(u);
      const across = r * Math.cos(a);
      return [0.1 * S + dist * ease.outCubic(u) + across * ringAspect, r * Math.sin(a),
        -across * Math.sqrt(1 - ringAspect * ringAspect)];
    };
    const rim = { name: 'rings', at: delay, dur, path: loop, segments: 40, taper: () => 1, glow: 0.95 };
    if (soft) fx.ribbon({ ...rim, width: u => 4.4 * maxR * thickness(u), alpha: u => 0.54 * fade(u),
      color: ['secondary', 'secondary', 'primary', 'secondary', 'secondary'] });
    fx.ribbon({ ...rim, width: u => 1.2 * maxR * thickness(u), alpha: fade,
      color: ['core', 'primary', 'secondary', 'primary', 'core'] });
  }

  // ---- 5. Small crackling energy arcs spitting forward along +x (default 3).
  const drawnArcs = calm ? Math.min(arcCount, 2) : arcCount;
  for (let i = 0; i < drawnArcs; i += 1) {
    const spreadSpan = drawnArcs > 1 ? 0.62 : 0;
    const baseAngle = drawnArcs > 1 ? lerp(-spreadSpan * 0.5, spreadSpan * 0.5, i / (drawnArcs - 1)) : 0;
    const jitterAng = (fx.rand.next() - 0.5) * 0.16;
    const a = baseAngle + jitterAng;
    const len = reach * (0.7 + 0.32 * fx.rand.next());
    const bend1 = (fx.rand.next() - 0.5) * 0.28 * S;
    const bend2 = (fx.rand.next() - 0.5) * 0.24 * S;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = -sa;
    const ny = ca;
    const at = 0.008 + i * 0.012;
    const dur = 0.15 + 0.04 * fx.rand.next();
    const w0 = (0.068 + 0.024 * Math.max(0, chunk - 1)) * Math.min(1.4, Math.sqrt(S));
    const arcPath = (s: number, u: number): Vec3 => {
      const dist = len * s * (0.72 + 0.28 * ease.outCubic(u));
      const zig = Math.sin(s * Math.PI) * (bend1 * Math.sin(s * Math.PI * 2 + i * 1.9) + bend2 * (1 - 2 * s));
      return [0.06 * S + ca * dist + nx * zig, sa * dist + ny * zig, dist * jitterAng * 2 + zig * Math.cos(i * 2.4)];
    };
    fx.ribbon({
      name: 'arcs', at, dur, path: arcPath,
      head: ramp(0.05, 1, ease.outExpo),
      tail: keys([0, 0], [0.28, 0.05], [1, 1]),
      width: keys([0, w0], [0.38, w0 * 0.88], [0.85, 0]),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['secondary', 'secondary', 'primary', 'core'],
      alpha: keys([0, 1], [0.76, 1], [0.9, 0]),
      glow: 1, segments: 10,
    });
  }

  // ---- 6. Bright ion motes spitting forward through the ring along +x (no smoke at all), with real gravity for forces-kept.
  if (moteCount > 0) {
    const moteSpeed = Math.max(3.6, reach * 4.8);
    fx.sprites({
      name: 'motes', sprite: 'mote', at: 0.018, emit: 0.036, count: moteCount, life: [0.14, 0.26],
      from: { shape: 'line', from: [0.22 * S, -0.14 * S], to: [0.22 * S, 0.14 * S] }, dir: 0, spread: 0.58,
      depthOffset: p => (p.r[3] - 0.5) * (0.22 * S + 0.6 * reach * p.u),
      speed: [moteSpeed * 0.65, moteSpeed * 1.25], drag: 2.8, gravity: 1.8,
      size: [0.036 * Math.sqrt(S), 0.07 * Math.sqrt(S)], aspect: [1.15, 2.0], rot: 'velocity',
      sizeOver: keys([0, 0.75], [0.18, 1], [0.68, 0.75], [1, 0]),
      alphaOver: fall(0.74), color: ['core', 'primary', 'secondary', 'secondary'], glow: 1,
    });
  }

  // ---- 7. Light, feel and sound.
  fx.light({
    name: 'light', dur: coolDur, pos: [0.1 * S, 0], color: 'primary',
    intensity: keys([0, 1.8], [0.16, 1.1], [0.48, 0.34], [1, 0]),
    radius: Math.max(2.2, 2.8 * S),
  });
  fx.feel({ shake: 0.08, zoom: 0.018 });
  fx.sound('shoot', { volume: 0.85, pitch: 1.35 });
  fx.sound('zap', { at: 0.015, volume: 0.5, pitch: 1.5 });
}

export default defineEffect({
  id: 'muzzle.energy-discharge',
  title: 'Energy weapon flash',
  category: 'muzzle',
  kind: 'rings', objects: [],
  use: 'A laser, plasma or railgun fires: place it at the emitter tip pointing along +x (rotation sets the barrel direction).',
  find: {
    en: ['energy muzzle', 'laser flash', 'plasma flash', 'sci-fi muzzle', 'blaster flash', 'energy discharge', 'railgun muzzle', 'beam muzzle'],
    zh: ['能量枪口', '激光枪口', '等离子闪光', '科幻枪口焰', '射线开火', '电磁枪口'],
  },
  events: ['attack.shoot', 'projectile.fire'],
  timing: 'once',
  duration: DURATION,
  center: [0.65, 0],
  extent: 1.9,
  // At size 2.1, ringTravel 2.4, streakLength 2.4 and reach 3.0, forward rings/arcs/motes reach about 4.8 units from center.
  extentMax: 5.0,
  elemental: true,
  params: {
    size: { default: 1, min: 0.45, max: 2.1, about: 'Overall scale of the emitter flare, upright rings, lens streak and cooling glow.' },
    ringCount: { default: 1, min: 0, max: 4, about: 'Number of thin upright rings snapping forward around the barrel axis; 0 leaves none. Rounded to a whole number.' },
    ringTravel: { default: 1.1, min: 0.35, max: 2.4, about: 'Distance the upright rings travel forward along +x as they expand and fade, in units.' },
    streakLength: { default: 1.15, min: 0.4, max: 2.4, about: 'Half-length of the horizontal lens streak across the emitter, in units.' },
    arcs: { default: 3, min: 0, max: 6, about: 'Number of small forward energy arcs spitting out from the emitter; 0 for none. Rounded to a whole number.' },
    motes: { default: 7, min: 0, max: 20, about: 'Number of bright ion motes spitting forward along the barrel axis; 0 for none.' },
    reach: { default: 1.6, min: 0.7, max: 3.0, about: 'How far forward the small energy arcs and ion motes spit along +x, in units.' },
    coolTime: { default: 0.3, min: 0.14, max: 0.34, about: 'Seconds the emitter stays faintly glowing as it cools after the shot.' },
  },
  variants: {
    laser: {
      about: 'A crisp crimson laser pulse: a razor-wide horizontal lens streak, tight single ring and bright red-white beam motes.',
      colors: ['#ff2e55', '#990a28', '#ffe0e8'], speed: 1.2,
      params: { size: 0.9, ringCount: 1, streakLength: 2.0, arcs: 0, motes: 6, reach: 2.1, coolTime: 0.24 },
      parts: { arcs: { off: true } },
    },
    plasma: {
      about: 'A hot emerald plasma bolt: a big glowing core with two heavy rings, four crackling arcs and a slow cooling glow.',
      colors: ['#38ff8c', '#0e9955', '#e0ffef'],
      params: { size: 1.35, ringCount: 2, ringTravel: 1.35, streakLength: 0.8, arcs: 4, motes: 12, coolTime: 0.34 },
    },
    railgun: {
      about: 'An electromagnetic railgun shot: four fast upright rings racing far ahead with six violent arcs and strong recoil.',
      colors: ['#4fd8ff', '#2852ff', '#ffffff'], shake: 2.5, zoom: 2.2,
      params: { size: 1.4, ringCount: 4, ringTravel: 2.2, streakLength: 2.1, arcs: 6, motes: 16, reach: 2.8 },
    },
    ion: {
      about: 'A compact violet ion pistol: small quick snap with two tight rings and crackling arcs, no horizontal lens streak.',
      colors: ['#b86bff', '#5b1fd6', '#f2e6ff'], speed: 1.25,
      params: { size: 0.72, ringCount: 2, ringTravel: 0.85, arcs: 3, motes: 8, reach: 1.2 },
      parts: { streak: { off: true } },
    },
    shrinkingLaserDot: {
      about: 'A red laser dot flashes in place and shrinks to a pinpoint.',
      colors: ['#ff1735', '#b60018', '#ffefef'], shake: 0, zoom: 0, glow: 0.7, speed: 0.85,
      params: { size: 2, ringCount: 0, arcs: 0, motes: 0, coolTime: 0.3 },
      parts: { streak: { off: true }, light: { off: true }, flare: { size: 0.36 } },
    },
    overheat: {
      about: 'An overcharged golden thermal lance: huge radiant flare and prolonged emitter cooling glow with three wide rings.',
      colors: ['#ffcc33', '#ff621a', '#fff8d6'], glow: 1.4,
      params: { size: 1.6, ringCount: 3, ringTravel: 1.5, streakLength: 1.7, arcs: 5, motes: 14, coolTime: 0.34 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
