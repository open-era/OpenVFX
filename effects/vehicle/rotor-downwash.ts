import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { downwashStreaks, downwashWaves } from '../../shapes/downwash.ts';

type Params = 'radius' | 'strength' | 'eye' | 'waves' | 'streaks' | 'dust' | 'debris' | 'swirl';

// 4/3 s (~1.33 s): exact whole number of frames in both stepped themes (20 at 15 fps toon, 16 at 12 fps pixel).
const PERIOD = 4 / 3;
// Release after stop(): waves die down and dust settles cleanly to empty.
const RELEASE = 0.8;
// Longest particle life for continuous streams: half the period (2/3 s) divides 4/3 s cleanly so loops close seamlessly.
const STREAM_LIFE = PERIOD / 2;

/** Shared builder for full and reduced-motion (`calm`) versions so both stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const S = fx.p.strength;
  // Sub-linear throw scaling keeps high-strength gusts violent and dense without flinging particles far past radius.
  const push = 0.55 + 0.45 * S;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const eye = fx.p.eye;
  const waveCount = Math.round(fx.p.waves);
  const beats = calm ? 1 : 2;
  const swirl = calm ? fx.p.swirl * 0.25 : fx.p.swirl;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Flat themes need crisp solid marks and endings by shrinking/thinning rather than half-transparent fades.
  const waveGlow = flat ? 0 : 0.48;
  const streakGlow = flat ? 0 : 0.55;
  const dustGlow = flat ? 0 : 0.38;
  const debrisGlow = flat ? 0 : 0.65;

  // On stop(), ground waves and streaks thin smoothly to zero pixels by ~70% of the release, then drop their quads so
  // no ghost, checkerboard or lingering quad remains near the end in flat or soft themes.
  const waveClose = {
    size: flat ? keys([0, 1], [0.7, 0.88], [0.72, 0]) : ramp(1, 0.88, ease.out),
    p: { width: keys([0, 1], [0.68, 0]) },
    alpha: flat ? keys([0, 1], [0.7, 1], [0.72, 0]) : keys([0, 1], [0.74, 0]),
  };
  const streakClose = {
    size: flat ? keys([0, 1], [0.66, 0.9], [0.68, 0]) : ramp(1, 0.9, ease.out),
    p: { width: keys([0, 1], [0.64, 0]) },
    alpha: flat ? keys([0, 1], [0.66, 1], [0.68, 0]) : keys([0, 1], [0.7, 0]),
  };
  const particleClose = { size: keys([0, 1], [0.4, 0]) };

  // ---- 1. Concentric surging ground wind & dust waves rippling outward from the clear centre ----
  const waveWidth = (0.2 + 0.11 * Math.min(S, 1.8)) * (flat ? Math.max(1, chunk * 0.82) : 1);
  fx.shape(downwashWaves, {
    name: 'waves',
    space: 'ground',
    size: R * 1.18,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: waveGlow,
    alpha: flat ? 1 : 0.94,
    p: {
      eye,
      waves: waveCount,
      beats,
      width: waveWidth,
      swirl,
      gust: calm ? 0.55 : 0.78,
      phase,
    },
    close: waveClose,
  });

  // ---- 2. Flattened radial grass & ground-shear wind streaks ----
  if (fx.p.streaks > 0) {
    const streakW = (0.28 + 0.24 * fx.p.streaks) * (0.78 + 0.22 * S) * (pix ? 1.32 : flat ? 1.18 : 1);
    const spokeCount = Math.round(16 + 6 * Math.min(R / 1.8, 1.5));
    fx.shape(downwashStreaks, {
      name: 'streaks',
      space: 'ground',
      size: R * 1.16,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: streakGlow,
      alpha: flat ? 1 : 0.92,
      p: {
        eye: Math.min(eye * 1.02, 0.45),
        spokes: spokeCount,
        beats,
        width: streakW,
        swirl,
        phase,
      },
      close: streakClose,
    });
  }

  // ---- 3. Dust: rolling outer ground collar + outer-edge curls lifting up & blowing away ----
  if (fx.p.dust > 0) {
    const dustRate = fx.p.dust * n;
    const puffScale = ((0.17 + 0.068 * R) / Math.sqrt(chunk)) * (soft ? 1.16 : 1);
    const puffSizeOver = pix
      ? keys([0, 0.45], [0.22, 1], [0.76, 0.88], [1, 0])
      : keys([0, 0.4], [0.28, 1.05], [0.78, 1.25], [1, 0.12]);
    const puffAlpha = pix ? undefined : fade(0.14, 0.4);
    const orbitRate = swirl * (calm ? 0.35 : 0.95);

    // 360-degree rolling dust wall around the outer perimeter, keeping the centre eye completely clear.
    fx.sprites({
      name: 'dust',
      space: 'ground',
      sprite: 'puff',
      rate: dustRate * 0.62,
      life: [STREAM_LIFE * 0.65, STREAM_LIFE],
      from: { shape: 'ring', r: R * Math.max(eye + 0.46, 0.76) },
      spread: 0.34,
      speed: [0.95 * R * push * (calm ? 0.6 : 1), 1.75 * R * push * (calm ? 0.6 : 1)],
      drag: 3.3,
      orbit: orbitRate !== 0 ? [orbitRate * 0.65, orbitRate * 1.25] : undefined,
      size: [puffScale * 0.82, puffScale * 1.35],
      sizeOver: puffSizeOver,
      rot: [0, TAU],
      spin: calm ? [-0.5, 0.5] : [-1.8, 1.8],
      color: ['secondary', 'primary'],
      alpha: flat ? 1 : 0.84,
      alphaOver: puffAlpha,
      glow: dustGlow,
      close: particleClose,
    });

    // Outer-edge dust curling upward and outward from both rims (keeps clear eye empty in every view, uses real buoyant gravity).
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'dust',
        space: 'view',
        sprite: 'puff',
        rate: dustRate * 0.19,
        life: [STREAM_LIFE * 0.7, STREAM_LIFE],
        from: { shape: 'box', w: R * 0.34, h: R * 0.52, at: [side * R * 0.88, 0.04 * R] },
        dir: side < 0 ? Math.PI * 0.72 : Math.PI * 0.28,
        spread: 0.85,
        speed: [0.65 * R * push * (calm ? 0.55 : 1), 1.3 * R * push * (calm ? 0.55 : 1)],
        drag: 2.6,
        gravity: -2.8 * push * (calm ? 0.6 : 1),
        size: [puffScale * 0.78, puffScale * 1.26],
        sizeOver: puffSizeOver,
        rot: [0, TAU],
        spin: calm ? [-0.4, 0.4] : [-1.5, 1.5],
        wobble: { amp: 0.05 * R, freq: 2.2 },
        color: ['secondary', 'primary'],
        alpha: flat ? 1 : 0.68,
        alphaOver: puffAlpha,
        glow: dustGlow,
        close: particleClose,
      });

      // On stop(), lingering outer-edge dust settles gently downward onto the floor and shrinks away.
      fx.sprites({
        name: 'dust',
        when: 'stop',
        space: 'view',
        sprite: 'puff',
        count: Math.max(2, fx.p.dust * 0.14 * k),
        emit: 0.16,
        life: [0.32, 0.48],
        from: { shape: 'box', w: R * 0.36, h: R * 0.42, at: [side * R * 0.86, 0.14 * R] },
        dir: side < 0 ? Math.PI * 0.8 : Math.PI * 0.2,
        spread: 0.8,
        speed: [0.2 * R, 0.45 * R],
        drag: 2.6,
        gravity: 2.6 * push,
        size: [puffScale * 0.7, puffScale * 1.05],
        sizeOver: keys([0, 0.9], [0.55, 0.7], [1, 0]),
        rot: [0, TAU],
        color: ['secondary', 'primary'],
        alpha: flat ? 1 : 0.62,
        alphaOver: pix ? undefined : fade(0.05, 0.45),
        glow: dustGlow,
      });
    }
  }

  // ---- 4. Debris: small leaves and grit skittering & hopping outward along the floor ----
  if (fx.p.debris > 0) {
    const debrisRate = fx.p.debris * n;
    const leafSizeOver = pix
      ? keys([0, 0.6], [0.15, 1], [0.78, 0.9], [1, 0])
      : keys([0, 0.45], [0.15, 1], [0.8, 0.75], [1, 0]);
    const leafAlpha = pix ? undefined : fade(0.08, 0.25);
    const orbitRate = swirl * (calm ? 0.4 : 1.15);

    // Leaves & flat chips skittering radially outward 360 degrees along the floor.
    fx.sprites({
      name: 'debris',
      space: 'ground',
      sprite: 'shard',
      rate: debrisRate * 0.6,
      life: [STREAM_LIFE * 0.6, STREAM_LIFE],
      from: { shape: 'ring', r: R * Math.max(eye + 0.18, 0.42) },
      spread: 0.28,
      speed: [1.55 * R * push * (calm ? 0.6 : 1), 2.65 * R * push * (calm ? 0.6 : 1)],
      drag: 2.9,
      orbit: orbitRate !== 0 ? [orbitRate * 0.6, orbitRate * 1.2] : undefined,
      size: [0.072, 0.125],
      aspect: [1.4, 2.3],
      sizeOver: leafSizeOver,
      rot: [0, TAU],
      spin: calm ? [-2, 2] : [-9, 9],
      wobble: { amp: 0.05 * R, freq: 4.5 },
      color: ['accent', 'secondary'],
      alphaOver: leafAlpha,
      glow: debrisGlow,
      close: particleClose,
    });

    // Grit grains hopping upward and outward from the outer rims with real downward gravity (bounces on `floor`).
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'debris',
        space: 'view',
        sprite: 'spark',
        rate: debrisRate * 0.2,
        life: [STREAM_LIFE * 0.55, STREAM_LIFE],
        from: { shape: 'box', w: R * 0.34, h: R * 0.44, at: [side * R * 0.78, 0.02 * R] },
        dir: side < 0 ? Math.PI * 0.68 : Math.PI * 0.32,
        spread: 0.9,
        speed: [1.15 * R * push * (calm ? 0.55 : 1), 2.0 * R * push * (calm ? 0.55 : 1)],
        drag: 2.2,
        gravity: 6.2 * push,
        size: [0.058, 0.09],
        aspect: [1.7, 2.8],
        sizeOver: leafSizeOver,
        color: ['core', 'accent', 'primary'],
        alphaOver: leafAlpha,
        glow: debrisGlow,
        close: particleClose,
      });
    }
  }

  // ---- 5. Subtle rotor-beat ground light, camera rumble & rushing air sound ----
  const beatPulse = pulse(beats);
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => (soft ? 0.55 : 0.35) * (0.75 + 0.25 * beatPulse(u)) * Math.min(S, 1.6),
    radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  if (!calm) {
    fx.feel({ shake: Math.min(0.28, 0.09 * S) });
  }

  fx.sound('whoosh', {
    loop: true,
    pitch: Math.max(0.45, 0.72 - 0.08 * (R - 1.8) + 0.1 * (S - 1)),
    volume: Math.min(1, 0.5 + 0.28 * S),
  });
  fx.sound('sweep', {
    when: 'stop',
    pitch: 0.55,
    volume: Math.min(0.7, 0.32 * S),
  });
}

export default defineEffect({
  id: 'vehicle.rotor-downwash',
  title: 'Rotor downwash',
  category: 'vehicle',
  objects: [],
  use: 'Air blasts down from a hovering helicopter or drone onto the ground. Play it on the floor directly under the aircraft and stop it when it lifts away.',
  find: {
    en: [
      'rotor downwash', 'helicopter wind', 'chopper dust', 'hover dust', 'drone downwash',
      'vtol wash', 'ground blast', 'dust ring', 'landing pad', 'rotor wash',
    ],
    zh: ['旋翼下洗气流', '直升机扬尘', '悬停气流', '无人机风环', '地面尘浪', '起降尘土'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 2.65,
  // At radius 3.4 and strength 2.2 together, ground waves, curling dust and skittering debris stay inside 6.4 units.
  extentMax: 6.4,
  params: {
    radius: {
      default: 1.8, min: 0.9, max: 3.4,
      about: 'Radius of the downwash ring on the ground in units; 1.8 suits a hovering helicopter or heavy drone.',
    },
    strength: {
      default: 1, min: 0.4, max: 2.2,
      about: 'Force of the rotor blast: scales outward push, wave weight, dust curl lift and camera rumble.',
    },
    eye: {
      default: 0.24, min: 0.1, max: 0.42,
      about: 'Size of the calm clear centre under the rotor hub, as a share of the blast radius.',
    },
    waves: {
      default: 3, min: 2, max: 5,
      about: 'Concentric dust and pressure wave rings rippling outward across the ground at once; rounded to a whole number.',
    },
    streaks: {
      default: 1, min: 0, max: 2,
      about: 'Weight of the flattened radial grass and wind-shear streaks along the floor; 0 for none.',
    },
    dust: {
      default: 26, min: 0, max: 60,
      about: 'Dust puffs billowing across the floor and curling upward at the outer edge per second; 0 for none.',
    },
    debris: {
      default: 22, min: 0, max: 55,
      about: 'Small leaves and grit skittering and hopping outward along the ground per second; 0 for none.',
    },
    swirl: {
      default: 0.35, min: -1, max: 1,
      about: 'Rotational torque twist from the rotor blades; negative twists the other way and 0 blows straight outward.',
    },
  },
  variants: {
    sandstorm: {
      about: 'A desert brown-out: wide ochre dust wall, heavy curling clouds and dense flying grit.',
      colors: ['#e8b86d', '#9e6a32', '#ffe0a3'],
      params: { radius: 2.3, strength: 1.5, dust: 48, debris: 36 },
      volume: 1.25,
    },
    meadow: {
      about: 'A low hover over tall grass: bold flattened green streaks, swirling leaves and lighter dust.',
      colors: ['#7fd962', '#3a8c4a', '#d8ff7a'],
      params: { streaks: 1.8, dust: 14, debris: 40, eye: 0.28 },
    },
    snow: {
      about: 'Hovering over powder snow: icy white-out waves and thick curling powder clouds with minimal grit.',
      colors: ['#d8f3ff', '#7cb8e8', '#ffffff'],
      params: { dust: 50, debris: 10, waves: 4, swirl: 0.65 },
    },
    drone: {
      about: 'A small agile drone: compact rapid ripples, brisk pitch, light dust and no heavy debris.',
      params: { radius: 1.0, strength: 0.7, waves: 4, dust: 12, debris: 0, eye: 0.18 },
      speed: 1.35,
      pitch: 1.6,
      volume: 0.6,
    },
    heavyLift: {
      about: 'A heavy transport chopper: massive ground-shaking blast zone with reversed torque and a thick outer dust curl.',
      params: { radius: 2.8, strength: 1.9, eye: 0.34, dust: 52, debris: 44, swirl: -0.75 },
      shake: 1.8,
      pitch: 0.7,
      volume: 1.3,
    },
    cropField: {
      about: 'A drone hovering low over a crop field: bold golden-green crop rows bending straight outward, flying chaff and light dust.',
      colors: ['#b8d94a', '#7cab33', '#ffe27a', '#f2f7c8'],
      params: { radius: 2.4, strength: 1.3, waves: 2, streaks: 2, dust: 10, debris: 48, eye: 0.26, swirl: 0 },
      speed: 1.05,
      pitch: 1.35,
      volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
