import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { chestCrystal } from '../../shapes/chest-crystal.ts';

type Param = 'crystal' | 'halo' | 'reach' | 'splay' | 'width' | 'pulses' | 'pulseLen' | 'sparks' | 'motes' | 'bow';

/** One period in seconds: 30 drawings at 15 fps (toon), 24 at 12 fps (pixel), and a multiple of 1/3 s. */
const PERIOD = 2;
const RELEASE = 0.5;
const ATTACK = 0.25;

const cyc = (x: number): number => x - Math.floor(x);

/** Ring of the opening flare. */
const FLARE_KEYS = keys([0, 0], [0.08, 1], [0.28, 0.55], [0.6, 0], [1, 0]);

/** Both the normal and the reduced-motion version share this builder; `calm` holds pulses in place and steadies the gem. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { crystal, halo, reach, splay, width, pulses, pulseLen, sparks, motes, bow } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const S = crystal * k;
  const R = reach * k;
  const W = width;
  const L = pulseLen;
  const n = Math.max(1, Math.round(pulses));
  const pulseDur = PERIOD / n;
  const phase = fx.rand.next();
  const tilt = (fx.rand.next() - 0.5) * 0.14;

  // Two curved 3D arm paths: from the crystal at the origin back around the shoulders and forward down into the arms.
  const cosS = Math.cos(splay);
  const sinS = Math.sin(splay);
  const P2x = R * cosS;
  const P2y = -R * sinS;
  const P2z = (0.40 + 0.45 * bow) * R;
  const P1x = 0.45 * R * cosS + bow * R * sinS;
  const P1y = -0.45 * R * sinS + bow * R * cosS;
  const P1z = -0.18 * R;

  // Energy shimmer along each beam; zero in reduced motion.
  const wave = calm ? 0 : 0.045 * R;
  const armPath = (side: number, waveU: number): ((s: number, u: number) => [number, number, number]) => (s, u) => {
    const m = 1 - s;
    const bx = 2 * m * s * P1x + s * s * P2x;
    const by = 2 * m * s * P1y + s * s * P2y;
    const bz = 2 * m * s * P1z + s * s * P2z;
    const env = wave * Math.sin(Math.PI * s);
    const arg = TAU * (1.4 * s - 2 * waveU * u);
    const w = env * Math.sin(arg);
    const wz = env * 0.55 * Math.cos(arg);
    return [side * (bx + sinS * w), by + cosS * w, bz + wz];
  };

  // Static point along a beam, without the shimmer (s = 0 at the crystal, 1 at the hand).
  const onBeam = (side: number, s: number): [number, number, number] => {
    const m = 1 - s;
    return [side * (2 * m * s * P1x + s * s * P2x), 2 * m * s * P1y + s * s * P2y, 2 * m * s * P1z + s * s * P2z];
  };

  // Pulse packet: a bright head racing from the crystal to the hand, its tail draining into the hand as it arrives.
  const head = (u: number): number => clamp01(cyc(u + phase) * (1 + L));
  const tail = (u: number): number => clamp01(cyc(u + phase) * (1 + L) - L);
  const arrival = 1 / (1 + L);

  // Crystal heartbeat and hand flare, one beat per pulse in each arm (layers on the full period use u over PERIOD).
  const beat = (u: number): number => (calm ? 0.62 : 0.5 + 0.5 * Math.cos(TAU * (n * u + phase)));
  const flare = (u: number): number => {
    if (calm) return 0.42;
    return FLARE_KEYS(cyc(n * u + phase - arrival));
  };
  const breathe = (u: number): number => (calm ? 1 : 0.94 + 0.06 * Math.cos(TAU * (n * u + phase)));

  const outerW = 0.4 * k * W;
  const innerW = 0.13 * k * W;
  const pulseW = 0.36 * k * W;
  const haloSize = S * (1.3 + 0.65 * halo);
  const tipSize = 0.32 * k * (0.85 + 0.2 * W);

  // A beam is thickest just out of the crystal and stays readable down to the hand.
  const beamTaper = (q: number): number => (0.35 + 0.65 * Math.min(1, q / 0.16)) * (1 - 0.38 * q * q);

  const ribbonFade = keys([0, 1], [0.55, 1], [0.9, 0]);
  const beamClose = { size: keys([0, 1], [0.18, 1], [0.56, 0]), alpha: ribbonFade };
  const pulseClose = { size: keys([0, 1], [0.18, 1], [0.52, 0]), alpha: ribbonFade };
  const shapeClose = { size: keys([0, 1], [0.2, 1], [0.58, 0]) };
  const spriteClose = { size: keys([0, 1], [0.22, 1], [0.52, 0]) };

  // ---- 1. Halo behind the crystal: a soft light in soft styles, a breathing ring of light in flat ones.
  if (soft) {
    fx.shape(glow, {
      name: 'halo', pos: [0, 0, -0.22 * S], facing: 'upright',
      size: (u) => haloSize * (0.92 + 0.12 * beat(u)),
      color: 'primary', color2: 'core', glow: 0.8,
      alpha: (u) => 0.3 + 0.32 * beat(u),
      p: { radius: 0.94, power: 2 },
      close: shapeClose,
    });
  } else {
    fx.shape(ring, {
      name: 'halo', pos: [0, 0, -0.22 * S], facing: 'upright',
      size: haloSize,
      color: 'accent', color2: 'core', glow: 0.5,
      alpha: (u) => 0.6 + 0.4 * beat(u),
      p: { radius: (u) => 0.42 + 0.1 * beat(u), width: 0.14, bloom: 0.5 },
      close: shapeClose,
    });
  }

  // Opening flare: one ring of light bursting out from the crystal when the effect starts.
  fx.shape(ring, {
    name: 'halo', loop: false, dur: 0.5, pos: [0, 0, -0.14 * S], facing: 'upright', size: haloSize * 1.05,
    color: 'accent', color2: 'core', glow: 0.85,
    alpha: fall(0.15, ease.out),
    p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.15, 0.02, ease.out), bloom: 0.9 },
  });

  // ---- 2. The two arm beams: a wide body ribbon and a hot inner ribbon per arm.
  for (const side of [1, -1] as const) {
    const path = armPath(side, 1);
    fx.ribbon({
      name: 'beams', path, width: (u) => outerW * breathe(u), taper: beamTaper,
      color: ['primary', 'secondary', 'secondary'], glow: soft ? 0.4 : 0.2, close: beamClose,
    });
    fx.ribbon({
      name: 'beams', path, width: (u) => innerW * (0.92 + 0.08 * breathe(u)), taper: beamTaper,
      color: ['core', 'accent', 'primary'], glow: soft ? 0.6 : 0.3, close: beamClose,
    });
  }

  // ---- 3. Pulses racing down both arms from the crystal: packets riding the path, never drifting particles.
  if (calm) {
    for (const side of [1, -1] as const) {
      const path = armPath(side, 0);
      for (const s0 of [0.34, 0.66]) {
        const half = 0.5 * L;
        fx.ribbon({
          name: 'pulses', path, head: clamp01(s0 + half), tail: clamp01(s0 - half),
          width: (u) => pulseW * (0.82 + 0.18 * Math.cos(TAU * (u + s0 + phase))),
          color: ['accent', 'core', 'core'], glow: 0.9, close: pulseClose,
        });
      }
    }
  } else {
    for (const side of [1, -1] as const) {
      fx.ribbon({
        name: 'pulses', dur: pulseDur, path: armPath(side, 1 / n), head, tail,
        width: (u) => pulseW * (0.9 + 0.1 * Math.cos(TAU * (u + phase))),
        color: ['accent', 'core', 'core'], glow: 1, close: pulseClose,
      });
    }
  }

  // ---- 4. Sparks shed off the beams and drifting motes around the crystal.
  const sparkDir = (side: number): number => (side > 0 ? Math.PI / 2 - splay : Math.PI / 2 + splay);
  for (const side of [1, -1] as const) {
    const b0 = onBeam(side, 0.1);
    const b1 = onBeam(side, 0.82);
    const spanX = Math.max(0.1, Math.abs(b1[0] - b0[0]));
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: sparks * fx.intensity * 0.5,
      life: [0.3, 0.5],
      from: { shape: 'line', from: [b0[0], b0[1]], to: [b1[0], b1[1]] },
      depthOffset: (p) => {
        const s = 0.1 + 0.72 * clamp01(Math.abs(p.x - b0[0]) / spanX);
        const bz = 2 * (1 - s) * s * P1z + s * s * P2z;
        return bz + (p.r[3] - 0.5) * 0.45 * R * p.u;
      },
      dir: sparkDir(side), spread: calm ? 0.3 : 0.65,
      speed: calm ? [0.4, 1.0] : [0.9 * k, 2.1 * k],
      gravity: 1.6, drag: 2.4,
      size: [0.04 * k, 0.068 * k], aspect: [1.6, 2.8], rot: 'velocity',
      sizeOver: fall(0.25), alphaOver: fade(0.06, 0.4),
      color: ['core', 'accent', 'primary'], glow: 1, close: spriteClose,
    });
  }
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'disc', r: S * 0.75 },
    depthOffset: (p) => (p.r[3] - 0.5) * S * 1.4 + (p.r[2] - 0.5) * 0.5 * S * p.u,
    speed: [0.15 * k, 0.55 * k],
    gravity: -0.5, drag: 1.6,
    wobble: calm ? undefined : { amp: 0.12, freq: 2.2 },
    orbit: calm ? 0 : [0.6, 1.4],
    size: [0.04 * k, 0.075 * k],
    sizeOver: keys([0, 0.2], [0.35, 1], [1, 0.15]),
    alphaOver: fade(0.15, 0.45),
    color: ['secondary', 'primary', 'core'], glow: 0.9, close: spriteClose,
  });

  // ---- 5. The chest crystal itself, standing upright in space with parallax from its halo behind and hot core in front.
  // Kept as an upright shape (not fx.mesh) because fx.mesh marks the effect ground-anchored, burying the downward beams.
  fx.shape(chestCrystal, {
    name: 'crystal', pos: [0, 0, 0], facing: 'upright', size: S,
    rot: (u) => tilt + (calm ? 0 : 0.035 * Math.sin(TAU * (n * u + phase))),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: { gleam: (u) => 0.12 + 0.66 * beat(u) },
    close: shapeClose,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'crystal', pos: [0, 0, 0.1 * S], facing: 'upright', size: S * 0.86,
      color: 'core', color2: 'accent', glow: 0.85,
      alpha: (u) => 0.42 + 0.36 * beat(u),
      p: { radius: 0.9, power: 2.2 },
      close: shapeClose,
    });
  } else {
    fx.shape(disc, {
      name: 'crystal', pos: [0, 0, 0.1 * S], facing: 'upright', size: S * 0.38,
      color: 'core', color2: 'accent', glow: 0.55,
      alpha: (u) => 0.5 + 0.35 * beat(u),
      p: { radius: 0.8, hole: -0.1, bloom: 0.6 },
      close: shapeClose,
    });
  }

  // ---- 6. Hand flares: a starburst at each hand as the pulse arrives.
  for (const side of [1, -1] as const) {
    fx.shape(burst, {
      name: 'tips', pos: [side * P2x, P2y, P2z],
      size: (u) => tipSize * (0.6 + 0.75 * flare(u)),
      rot: side * 0.22 + tilt,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.9,
      alpha: (u) => 0.3 + 0.7 * flare(u),
      p: { radius: 0.9, spikes: 6, sharp: 1.5, inner: 0.2, jitter: 0.35 },
      close: { size: keys([0, 1], [0.2, 1], [0.55, 0]) },
    });
  }

  fx.sound('rise', { volume: 0.55 });
  fx.sound('hum', { loop: true, volume: 0.5 });
  fx.sound('sweep', { when: 'stop', volume: 0.45, pitch: 1.15 });
  if (!calm) fx.feel({ shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'energy.chest-crystal-beams',
  title: 'Chest crystal beams',
  category: 'energy',
  use: 'Play on a character whose glowing chest crystal fires beams down both arms; place it at the centre of the chest and stop it when the surge ends.',
  find: {
    en: ['chest crystal beams', 'chest crystal beams down arms', 'crystal in chest arm beams', 'chest gem beam arms', 'crystal chest pulse arms', 'energy beams from chest to arms'],
    zh: ['胸口水晶射出光束', '胸口宝石向双臂射光', '胸口水晶光芒顺臂而下', '胸口水晶光脉冲', '水晶胸口能量光束'],
  },
  events: ['buff.attack', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.35,
  center: [0, -0.65],
  extentMax: 3.15,
  elemental: true,
  kind: 'pathpulse',
  objects: ['crystal'],
  params: {
    crystal: { default: 0.6, min: 0.36, max: 0.86, about: 'Size of the chest crystal gem in units.' },
    halo: { default: 1, min: 0.4, max: 1.8, about: 'Size and strength of the halo around the crystal.' },
    reach: { default: 1.95, min: 1.2, max: 2.6, about: 'Length of each beam from the crystal to the hand in units.' },
    splay: { default: 0.95, min: 0.45, max: 1.3, about: 'Downward angle of each beam below horizontal, in radians.' },
    width: { default: 1, min: 0.5, max: 1.7, about: 'Thickness of the beams and pulses.' },
    pulses: { default: 2, min: 1, max: 5, about: 'Pulses sent down each arm in every two-second period.' },
    pulseLen: { default: 0.36, min: 0.14, max: 0.65, about: 'Length of each pulse packet as a share of its beam.' },
    sparks: { default: 16, min: 0, max: 44, about: 'Sparks shed off the beams per second; 0 for none.' },
    motes: { default: 10, min: 0, max: 30, about: 'Drifting sparkles around the crystal per second; 0 for none.' },
    bow: { default: 0.08, min: 0, max: 0.28, about: 'How far each beam bows outward over the shoulder; 0 for straight beams.' },
  },
  variants: {
    solar: {
      about: 'A golden sunburst: a larger chest gem, three quicker pulses and a shower of hot sparks down both arms.',
      colors: ['#ffb31a', '#b33c00', '#fff2a6'],
      params: { crystal: 0.72, pulses: 3, pulseLen: 0.28, width: 1.2, sparks: 32, halo: 1.25 },
      speed: 1.12,
    },
    glacier: {
      about: 'A slow icy stream: wide pale beams with long single pulses and drifting frost sparkles.',
      colors: ['#58c8ff', '#1a4fd6', '#d8f6ff'],
      params: { width: 1.5, pulseLen: 0.58, pulses: 1, reach: 2.2, splay: 1.05, sparks: 8, motes: 18 },
      speed: 0.78,
    },
    fury: {
      about: 'A crimson barrage: a small crystal with rapid short pulses, dense sparks and no drifting motes.',
      colors: ['#ff2a4d', '#7a0018', '#ffb066'],
      params: { crystal: 0.46, pulses: 4, pulseLen: 0.2, sparks: 40, motes: 0, width: 1.05, splay: 0.78 },
      parts: { motes: { off: true } },
      shapes: { spark: 'streak' },
      speed: 1.25,
      shake: 0.25,
    },
    hush: {
      about: 'A small quiet trickle: a short thin beam with one slow pulse and a few sparkles for an idle charge.',
      colors: ['#b58cff', '#3c2678', '#efe2ff'],
      params: { crystal: 0.4, reach: 1.35, width: 0.65, pulses: 1, pulseLen: 0.5, sparks: 5, motes: 7, halo: 0.65 },
      scale: 0.85,
      speed: 0.6,
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
