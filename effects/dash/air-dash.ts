import { defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { airCollar } from '../../shapes/air-collar.ts';

type Params = 'ringSize' | 'ringTilt' | 'ringWidth' | 'streakLength' | 'streaks' | 'streakWidth' | 'motes' | 'sparks';

// Extra quad margin around the upright ring so even thick rings (ringWidth 0.32) never clip their soft glow.
const ROOM = 1.38;

/** Vertical slots in -0.64..+0.64 for 2..5 streaks: centre first when odd, symmetric flanks outward. */
function streakSlots(count: number): readonly number[] {
  if (count <= 2) return [-0.36, 0.36];
  if (count === 3) return [0, -0.54, 0.54];
  if (count === 4) return [-0.18, 0.18, -0.58, 0.58];
  return [0, -0.32, 0.32, -0.64, 0.64];
}

/** Shared builder for full and reduced-motion versions (`calm` softens motion and drops camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringSize;
  const tilt = fx.p.ringTilt;
  const L = fx.p.streakLength;
  const k = Math.sqrt(fx.intensity);
  // Hard-edged themes thicken fine lines slightly so the collar reads clearly in toon and pixel.
  const rw = (fx.p.ringWidth * (1 + 0.3 * (fx.look.chunk - 1))) / ROOM;
  const quadH = R * ROOM * k;

  // ---- Main upright shock collar: true 3D ring around the +x dash axis, snapping out in 0.10 s and thinning cleanly by 0.24 s.
  const collarDur = 0.25;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const collarRadius = calm
    ? ramp(0.46 / ROOM, 0.84 / ROOM, ease.outCubic)
    : (u: number): number => (0.28 + 0.5 * ease.outCubic(Math.min(1, u / 0.4)) + 0.1 * ease.out(u)) / ROOM;
  const collarWidth = flat
    ? keys([0, rw * 1.15], [0.22, rw * 1.05], [0.62, rw * 0.72], [0.76, 0], [1, 0])
    : keys([0, rw * 1.15], [0.22, rw * 1.05], [0.62, rw * 0.72], [0.92, 0]);
  const zFactor = Math.sqrt(Math.max(0, 1 - tilt * tilt));
  const collarLoop = (s: number, u: number): Vec3 => {
    const a = TAU * s;
    const r = quadH * collarRadius(u);
    const xShift = calm ? 0 : -0.12 * R * ease.outCubic(u);
    const across = r * Math.cos(a);
    return [xShift + across * tilt, r * Math.sin(a), -across * zFactor];
  };
  const collarFade = soft ? fall(0.45, ease.out) : keys([0, 1], [0.74, 1], [0.78, 0]);
  // Brief inner sheen flash at the launch instant using the collar shader, paired with the full 3D circular collar rim.
  const quadW = quadH * Math.min(1, 0.64 * tilt + 0.38);
  fx.shape(airCollar, {
    name: 'collar',
    facing: 'upright',
    dur: 0.055,
    pos: [0, 0, 0],
    size: [quadW * 0.48, quadH * 0.48],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: soft ? ramp(0.42, 0, ease.out) : keys([0, 1], [0.65, 1], [0.75, 0]),
    glow: 0.85,
    p: {
      radius: ramp(0.24 / ROOM, 0.72 / ROOM, ease.outCubic),
      tilt,
      width: keys([0, rw * 0.9], [0.6, rw * 0.55], [0.85, 0]),
      sheen: calm ? 0.05 : ramp(0.3, 0, ease.outCubic),
      bloom: fall(0.3, ease.out),
    },
  });
  if (soft) {
    fx.ribbon({
      name: 'collar',
      dur: collarDur,
      segments: 36,
      path: collarLoop,
      width: (u) => quadH * collarWidth(u) * 2.5,
      taper: () => 1,
      color: ['secondary', 'primary', 'secondary'],
      alpha: (u) => 0.48 * collarFade(u),
      glow: 0.9,
    });
  }
  fx.ribbon({
    name: 'collar',
    dur: collarDur,
    segments: 36,
    path: collarLoop,
    width: (u) => quadH * collarWidth(u) * 1.18,
    taper: () => 1,
    color: ['primary', 'core', 'secondary', 'core', 'primary'],
    alpha: collarFade,
    glow: 0.92,
  });

  // ---- Secondary forward echo collar: smaller, tighter 3D upright ripple snapping just ahead along +x.
  const echoX = Math.min(L * 0.28, 0.9);
  const echoTilt = Math.max(0.16, tilt * 0.9);
  const echoH = quadH * 0.58;
  const echoZ = Math.sqrt(Math.max(0, 1 - echoTilt * echoTilt));
  const echoRadius = ramp(0.28 / ROOM, 0.84 / ROOM, ease.outCubic);
  const echoWidth = flat
    ? keys([0, rw * 1.05], [0.32, rw * 0.82], [0.72, 0], [1, 0])
    : keys([0, rw * 1.0], [0.32, rw * 0.78], [0.88, 0]);
  const echoLoop = (s: number, u: number): Vec3 => {
    const a = TAU * s;
    const r = echoH * echoRadius(u);
    const xBase = calm ? echoX : echoX * (0.65 + 0.4 * ease.outCubic(u));
    const across = r * Math.cos(a);
    return [xBase + across * echoTilt, r * Math.sin(a), -across * echoZ];
  };
  const echoFade = soft ? fall(0.4, ease.out) : keys([0, 1], [0.7, 1], [0.74, 0]);
  if (soft) {
    fx.ribbon({
      name: 'echo',
      at: 0.035,
      dur: 0.2,
      segments: 32,
      path: echoLoop,
      width: (u) => echoH * echoWidth(u) * 2.1,
      taper: () => 1,
      color: ['accent', 'secondary', 'accent'],
      alpha: (u) => 0.44 * echoFade(u),
      glow: 0.85,
    });
  }
  fx.ribbon({
    name: 'echo',
    at: 0.035,
    dur: 0.2,
    segments: 32,
    path: echoLoop,
    width: (u) => echoH * echoWidth(u) * 1.05,
    taper: () => 1,
    color: ['secondary', 'core', 'accent', 'core', 'secondary'],
    alpha: echoFade,
    glow: 0.85,
  });

  // ---- Ghostly air streaks: sweeping slipstream ribbons whipping forward along +x from the collar.
  const count = calm ? 2 : Math.round(fx.p.streaks);
  const slots = streakSlots(count);
  const baseW = fx.p.streakWidth * k;
  const taper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.5;
  // Flat themes stay solid and vanish cleanly via width -> 0 and tail -> head so pixel never dithers dotted lines.
  const streakAlpha = fx.look.solid > 0.2 ? 1 : fall(0.72);

  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i] ?? 0;
    const dist = Math.abs(slot);
    const jitterY = (fx.rand.next() - 0.5) * 0.1 * R;
    const y0 = slot * R * 0.86 + jitterY;
    // Flanking streaks curve gently inward into the aerodynamic slipstream wake as they rush ahead.
    const yMid = slot * R * 0.42 + jitterY * 0.6;
    const y1 = slot * R * 0.52 + jitterY * 0.4;
    const x0 = -0.06 * R + dist * 0.16 * R;
    // Keep x1 + travel <= streakLength so the streaks stay strictly inside the declared reach.
    const x1 = L * (0.84 - 0.15 * dist) + (fx.rand.next() - 0.5) * 0.06 * L;
    const w = baseW * (1 - 0.26 * dist);
    const at = i === 0 ? 0 : 0.015 + dist * 0.025;
    const dur = Math.max(0.22, 0.33 - at - dist * 0.015);
    const head = calm ? ramp(0.2, 0.94, ease.outCubic) : ramp(0.16, 1, ease.outCubic);
    const tail = calm ? keys([0, 0], [0.48, 0.15], [0.98, 0.94]) : keys([0, 0], [0.22, 0.02], [0.68, 0.58], [0.98, 1]);

    const zSign = i === 0 ? 0 : i % 2 === 1 ? 1 : -1;
    const zSpan = zSign * Math.sqrt(Math.max(0.16, 1 - dist * dist)) * R * 0.52;
    fx.ribbon({
      name: 'streaks',
      at,
      dur,
      path: (s, u): Vec3 => {
        const travel = calm ? 0 : 0.14 * L * ease.outCubic(u);
        const x = lerp(x0, x1, s) + travel;
        // Quadratic curve through (y0, yMid, y1) for a sleek pinched slipstream silhouette in 3D space.
        const inv = 1 - s;
        const y = inv * inv * y0 + 2 * inv * s * yMid + s * s * y1;
        const z = zSpan * (1 - 0.42 * s);
        return [x, y, z];
      },
      head,
      tail,
      width: keys([0, w * 0.9], [0.24, w], [0.64, w * 0.78], [0.96, 0]),
      taper,
      color: i === 0 ? ['primary', 'secondary', 'core'] : ['secondary', 'accent', 'core'],
      alpha: streakAlpha,
      glow: 0.85,
      segments: 22,
    });
  }

  // ---- Air motes scattering outward from the upright ring (no ground dust; buoyant lift responds to gravity/wind).
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: fx.p.motes * fx.intensity,
    at: 0.015,
    emit: 0.04,
    life: [0.16, 0.25],
    from: { shape: 'line', from: [0.08 * R, -R * 0.82], to: [0.08 * R, R * 0.82] },
    dir: 0,
    spread: 2.3,
    speed: calm ? [1.0, 2.0] : [2.4, 5.0],
    drag: 4.5,
    gravity: -6.5,
    size: [0.06, 0.11],
    sizeOver: keys([0, 0.5], [0.16, 1], [0.68, 0.78], [1, 0]),
    alphaOver: fade(0.05, 0.22),
    depthOffset: (p) => (p.r[3]! - 0.5) * R * 1.35 * (0.45 + 0.55 * p.u),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
  });

  // ---- Crisp wind flecks flicked forward off the ring along the dash path.
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      count: fx.p.sparks * fx.intensity,
      at: 0.01,
      emit: 0.04,
      life: [0.14, 0.24],
      from: { shape: 'line', from: [0.05 * R, -R * 0.72], to: [0.05 * R, R * 0.72] },
      dir: 0,
      spread: 0.65,
      speed: calm ? [L * 1.0, L * 1.8] : [L * 2.2, L * 4.0],
      drag: 4.8,
      gravity: -2.2,
      size: [0.05, 0.08],
      aspect: [2.8, 5.2],
      rot: 'velocity',
      sizeOver: keys([0, 0.7], [0.15, 1], [0.74, 0.65], [1, 0]),
      alphaOver: fade(0.05, 0.22),
      depthOffset: (p) => (p.r[3]! - 0.5) * R * 1.15 * (0.4 + 0.6 * p.u),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
    });
  }

  fx.light({ name: 'light', dur: 0.18, color: 'primary', intensity: ramp(1.4, 0, ease.outCubic), radius: R * 3.2 });
  if (!calm) fx.feel({ shake: 0.08, zoom: 0.025 });
  fx.sound('whoosh', { pitch: 1.18, volume: 0.85 });
  fx.sound('pop', { at: 0.01, pitch: 1.35, volume: 0.4 });
}

export default defineEffect({
  id: 'dash.air-dash',
  title: 'Air dash',
  category: 'dash',
  kind: 'trail', objects: [],
  use: 'A character dashes in mid-air. Place at the launch point and orient along the dash direction (+x); an upright shock collar snaps across the path while ghostly streaks and air motes trail ahead.',
  find: {
    en: ['air dash', 'mid-air dash', 'aerial dash', 'dash', 'shock collar', 'air ring', 'speed streaks', 'dodge', 'evade'],
    zh: ['空中冲刺', '空冲', '冲刺', '气环', '残影', '瞬步', '闪避'],
  },
  events: ['dash', 'jump'],
  timing: 'once',
  duration: 0.35,
  extent: 1.85,
  center: [0.85, 0],
  // At ringSize 1.8, ringTilt 0.65 and streakLength 4.2, collar spans [-2.2, +2.2] in y and [-2.1, +4.2] in x around [0.85, 0].
  extentMax: 3.5,
  elemental: true,
  params: {
    ringSize: { default: 1, min: 0.5, max: 1.8, about: 'Half-height of the upright shock collar in units; 1 matches a character one unit tall.' },
    ringTilt: { default: 0.36, min: 0.18, max: 0.65, about: 'Foreshortened width of the upright ring: 0.18 is nearly edge-on, 0.65 a wide three-quarter angle.' },
    ringWidth: { default: 0.16, min: 0.08, max: 0.32, about: 'Thickness of the shock collar rim as a share of its radius.' },
    streakLength: { default: 2.5, min: 1, max: 4.2, about: 'How far the ghostly air streaks reach forward along the dash path, in units.' },
    streaks: { default: 3, min: 2, max: 5, about: 'Number of ghostly streaks trailing along the dash path; rounded to a whole number.' },
    streakWidth: { default: 0.18, min: 0.08, max: 0.34, about: 'Peak width of the main centre streak in units; flanking streaks scale in proportion.' },
    motes: { default: 10, min: 2, max: 28, about: 'Air motes scattering out from the upright shock collar.' },
    sparks: { default: 8, min: 0, max: 24, about: 'Sharp wind flecks flicked forward off the ring along the dash; 0 for none.' },
  },
  variants: {
    sonic: {
      about: 'A supersonic air snap: cyan-white, razor-steep thick collar with four long streaks and heavy wind flecks.',
      colors: ['#5cf2ff', '#1b6bff', '#ffffff'],
      params: { ringTilt: 0.22, ringWidth: 0.24, streakLength: 3.6, streaks: 4, sparks: 18 },
    },
    phantom: {
      about: 'A ghostly spectral dash: slow violet mist with a wide collar, thick streaks, heavy motes and no echo or sparks.',
      colors: ['#c49bff', '#5a2be2', '#f2e8ff'],
      speed: 0.72,
      opacity: 0.85,
      params: { ringSize: 1.25, ringTilt: 0.52, streakLength: 3.1, streakWidth: 0.26, motes: 22 },
      parts: { sparks: { off: true }, echo: { off: true } },
    },
    flutter: {
      about: 'A quick light air-hop: compact warm-gold collar with two short, snappy streaks and sparse motes.',
      colors: ['#ffd95a', '#ff8c24', '#fff8d6'],
      speed: 1.35,
      params: { ringSize: 0.65, streakLength: 1.3, streaks: 2, streakWidth: 0.12, motes: 5, sparks: 4 },
    },
    gale: {
      about: 'A wide hurricane surge: tall emerald-mint collar driving five broad streaks and a dense cloud of motes.',
      colors: ['#5bffb0', '#128a68', '#e6fff2'],
      params: { ringSize: 1.5, ringTilt: 0.48, ringWidth: 0.22, streaks: 5, streakWidth: 0.26, motes: 24, sparks: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
