import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { beamRail, chimeWave, hangingBell, hangingCog } from '../../shapes/hanging-cog-bells.ts';

type Param = 'bells' | 'cogSize' | 'bellSize' | 'teeth' | 'spin' | 'spacing' | 'swing' | 'ringReach' | 'sparks';

const DURATION = 2.5;
const BEAM_Y = 1.16;
const BEAM_HALF_H = 0.24;
const ANCHOR_Y = 1.09;
const COG_Y = 0.48;
const BELL_Y = 0.17;
const FIRST_STRIKE = 0.24;
const CHIME_DUR = 0.9;
const FLARE = 0.5;
// Geometry of shapes/hanging-cog-bells.ts in its own uv units.
const BELL_TOP = 0.64;
const BELL_BOT = -0.24;
const BELL_LOOP_TOP = 0.78 + 0.095 + 0.032;
const BELL_LIP_UV = 0.12 + 0.30 + 0.10 * FLARE + 0.020 + 0.050;

type Station = {
  cogX: number;
  bellX: number;
  contactX: number;
  strikeAt: number;
  phase: number;
  swayPhase: number;
  damp: number;
  freq: number;
};

/** Half-width of the bell body at a local uv height, matching the shader's profile. */
function bellWidthUv(yUv: number): number {
  const t = clamp01((yUv - BELL_BOT) / (BELL_TOP - BELL_BOT));
  return 0.12 + (0.30 + 0.10 * FLARE) * Math.pow(1 - t, 0.62);
}

function make(fx: Fx<Param>, calm: boolean): void {
  const { bells, cogSize, bellSize, teeth, spin, spacing, swing, ringReach, sparks } = fx.p;
  const n = Math.max(2, Math.round(bells));
  const toothCount = Math.max(6, Math.round(teeth));
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.14 : 1;
  const fly = calm ? 0.38 : 1;
  const S = (0.4 * cogSize) / 0.84;
  const lugReach = 0.96 * S;
  const B = 0.44 * bellSize;
  const contactHalfW = bellWidthUv((COG_Y - BELL_Y) / B) * B;
  const bellGapX = lugReach + contactHalfW + 0.015;
  const lipHalf = BELL_LIP_UV * B;
  const gap = bellGapX + lipHalf + lugReach + 0.09;
  const centers: number[] = [];
  for (let i = 0; i < n; i += 1) centers.push((i - (n - 1) / 2) * gap);
  const first = centers[0] ?? 0;
  const last = centers[n - 1] ?? 0;
  const minX = first - lugReach;
  const maxX = last + bellGapX + lipHalf;
  const shift = (minX + maxX) / 2;
  const beamHalf = (maxX - minX) / 2 + 0.2;

  const stations: Station[] = [];
  for (let i = 0; i < n; i += 1) {
    const cogX = (centers[i] ?? 0) - shift;
    const bellX = cogX + bellGapX;
    stations.push({
      cogX,
      bellX,
      contactX: bellX - contactHalfW,
      strikeAt: FIRST_STRIKE + i * spacing + fx.rand.range(-0.012, 0.012),
      phase: fx.rand.range(0, TAU / toothCount),
      swayPhase: fx.rand.range(0, TAU),
      damp: fx.rand.range(3.0, 3.8),
      freq: fx.rand.range(8.8, 11.0),
    });
  }
  const lastStrike = stations[stations.length - 1]?.strikeAt ?? FIRST_STRIKE;
  const outStart = Math.max(1.92, lastStrike + CHIME_DUR * 0.92);
  const outEnd = 2.42;
  const rack = (t: number): number => 1 - ease.smooth(clamp01((t - outStart) / (outEnd - outStart)));
  const rackAt = (u: number): number => rack(u * DURATION);

  const cogArm = ANCHOR_Y - COG_Y;
  const bellArm = ANCHOR_Y - BELL_Y;
  const cordReach = bellArm - BELL_LOOP_TOP * B;

  const bellAngle = (st: Station, t: number): number => {
    const base = motion * 0.016 * Math.sin(2.3 * t + st.swayPhase);
    const tau = t - st.strikeAt;
    if (tau <= 0) return base;
    return base + motion * swing * 2 * Math.exp(-st.damp * tau) * Math.sin(st.freq * tau);
  };
  const bellClap = (st: Station, t: number): number => {
    const tau = t - st.strikeAt;
    if (tau <= 0) return 0;
    return motion * 0.9 * Math.exp(-2.8 * tau) * Math.sin(st.freq * 1.05 * tau);
  };
  const bellLit = (st: Station, t: number): number => {
    const tau = t - st.strikeAt;
    return tau <= 0 ? 0 : Math.exp(-3.6 * tau);
  };
  const cogAngle = (st: Station, t: number): number => {
    const base = motion * 0.012 * Math.sin(1.9 * t + st.swayPhase * 0.7);
    const tau = t - st.strikeAt;
    if (tau <= 0) return base;
    return base - motion * swing * 1.05 * Math.exp(-6 * tau) * Math.sin(15 * tau);
  };
  const cogLit = (st: Station, t: number): number => {
    const tau = t - st.strikeAt;
    return tau <= 0 ? 0 : Math.exp(-6.5 * tau);
  };

  // The overhead beam.
  const beamSizes: readonly [Curve, Curve] = [u => beamHalf * rackAt(u), u => BEAM_HALF_H * rackAt(u)];
  fx.shape(beamRail, {
    name: 'beam',
    dur: DURATION,
    pos: u => [0, BEAM_Y * rackAt(u)],
    size: beamSizes,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.12,
    p: { shine: 0.7 },
  });

  // Chains and cords: a rigid arm to each cog's axle and a cord to each bell's crown.
  for (const st of stations) {
    fx.ribbon({
      name: 'chains',
      dur: DURATION,
      segments: 3,
      taper: () => 1,
      width: u => 0.062 * rackAt(u),
      alpha: keys([0, 1], [0.92, 1], [0.968, 0], [1, 0]),
      color: ['primary', 'secondary'],
      path: (s, u) => {
        const t = u * DURATION;
        const sc = rack(t);
        const a = cogAngle(st, t);
        const d = s * cogArm * sc;
        return [st.cogX * sc + d * Math.sin(a), ANCHOR_Y * sc - d * Math.cos(a)];
      },
    });
    fx.ribbon({
      name: 'chains',
      dur: DURATION,
      segments: 3,
      taper: () => 1,
      width: u => 0.05 * rackAt(u),
      alpha: keys([0, 1], [0.92, 1], [0.968, 0], [1, 0]),
      color: ['secondary', 'primary'],
      path: (s, u) => {
        const t = u * DURATION;
        const sc = rack(t);
        const a = bellAngle(st, t);
        const d = s * cordReach * sc;
        return [st.bellX * sc + d * Math.sin(a), ANCHOR_Y * sc - d * Math.cos(a)];
      },
    });
  }

  // The hanging cogs, spinning so each striker lug sweeps down onto its bell at its own moment.
  for (const st of stations) {
    fx.shape(hangingCog, {
      name: 'cogs',
      dur: DURATION,
      pos: u => {
        const t = u * DURATION;
        const sc = rack(t);
        const a = cogAngle(st, t);
        return [st.cogX * sc + cogArm * sc * Math.sin(a), ANCHOR_Y * sc - cogArm * sc * Math.cos(a)];
      },
      rot: u => cogAngle(st, u * DURATION),
      size: u => S * rackAt(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.18,
      p: {
        turn: u => spin * motion * (st.strikeAt - u * DURATION),
        teeth: toothCount,
        phase: st.phase,
        spoke: 0.075,
        hub: 0.26,
        bore: 0.11,
        lit: u => cogLit(st, u * DURATION),
        shine: 0.7,
      },
    });
  }

  // The bells hanging to the right of each cog, swinging from their crown cords when struck.
  for (const st of stations) {
    fx.shape(hangingBell, {
      name: 'bells',
      dur: DURATION,
      pos: u => {
        const t = u * DURATION;
        const sc = rack(t);
        const a = bellAngle(st, t);
        return [st.bellX * sc + bellArm * sc * Math.sin(a), ANCHOR_Y * sc - bellArm * sc * Math.cos(a)];
      },
      rot: u => bellAngle(st, u * DURATION),
      size: u => B * rackAt(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.25,
      p: {
        lit: u => bellLit(st, u * DURATION),
        flare: FLARE,
        clap: u => bellClap(st, u * DURATION),
        bloom: 0.55,
      },
    });
  }

  // Each strike: a bright impact star in the middle of a sound ring spreading from the contact point.
  for (const st of stations) {
    fx.shape(chimeWave, {
      name: 'chimes',
      at: st.strikeAt,
      dur: CHIME_DUR,
      rot: u => 0.35 * u,
      pos: u => {
        const sc = rack(st.strikeAt + u * CHIME_DUR);
        return [st.contactX * sc, COG_Y * sc];
      },
      size: u => 0.84 * ringReach * k * (0.62 + 0.38 * ease.outCubic(u)) * rack(st.strikeAt + u * CHIME_DUR),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: keys([0, 1], [0.62, 1], [1, 0]),
      glow: 0.55,
      p: {
        radius: u => 0.16 + 0.72 * ease.outCubic(u),
        width: u => keys([0, 0.17], [0.55, 0.085], [1, 0.014])(u),
        echo: 0.15,
        bloom: 0.7,
        flash: u => keys([0, 0.75], [0.07, 1], [0.16, 0.55], [0.26, 0])(u),
        spikes: 6,
      },
    });
  }
  // Sparks, clack and chime for each strike.
  stations.forEach((st, i) => {
    const pitch = 0.94 + 0.14 * (i / Math.max(1, n - 1));

    fx.sprites({
      name: 'sparks',
      at: st.strikeAt,
      sprite: 'spark',
      count: Math.round(sparks * fx.intensity),
      life: [0.2, 0.34],
      from: { shape: 'point', at: [st.contactX, COG_Y] },
      speed: [1.1 * k * fly, 2.9 * k * fly],
      gravity: 5.5,
      drag: 1.7,
      size: [0.055, 0.095],
      aspect: [2, 4],
      sizeOver: keys([0, 1], [0.25, 0.95], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.65,
    });

    fx.sound('click', { at: st.strikeAt, pitch: 1.16 + 0.06 * i, volume: 0.2 });
    fx.sound('chime', { at: st.strikeAt, pitch, volume: 0.42 });
    fx.feel({ at: st.strikeAt, shake: 0.055 });
  });
}

export default defineEffect({
  id: 'tech.hanging-cog-bells',
  title: 'Hanging cogs strike bells',
  category: 'tech',
  use: 'Place at a clockwork chime rack when its hanging gears swing round and strike a row of brass bells one after another.',
  find: {
    en: [
      'hanging cogs strike bells sequentially',
      'gears hitting bells in order',
      'clockwork bell chime sequence',
      'hanging cog bell rack',
      'mechanical bells ringing in turn',
    ],
    zh: ['悬挂齿轮依次敲响铜铃', '齿轮敲钟', '机械钟铃依次响起', '吊挂齿轮击钟'],
  },
  events: ['level.start', 'checkpoint', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.9,
  kind: 'orbit',
  objects: ['beam', 'chains', 'cogs', 'bells'],
  elemental: true,
  params: {
    bells: { default: 3, min: 2, max: 4, about: 'Number of hanging cogs and bells in the row, rounded to a whole number.' },
    cogSize: { default: 1, min: 0.8, max: 1.2, about: 'Size of each hanging cog and its striker lug.' },
    bellSize: { default: 1, min: 0.8, max: 1.2, about: 'Size of each hanging bell and its clapper.' },
    teeth: { default: 12, min: 8, max: 16, about: 'Number of teeth around each cog, rounded to a whole number.' },
    spin: { default: 3.4, min: 2, max: 5, about: 'Turning speed of the cogs in radians per second, keeping each striker on time.' },
    spacing: { default: 0.28, min: 0.18, max: 0.32, about: 'Seconds between successive strikes along the rack.' },
    swing: { default: 0.18, min: 0.08, max: 0.32, about: 'How far each struck bell and cog recoils, in radians.' },
    ringReach: { default: 1, min: 0.65, max: 1.35, about: 'Reach of the sound rings spreading from each struck bell.' },
    sparks: { default: 12, min: 5, max: 20, about: 'Sparks thrown off by each strike.' },
  },
  variants: {
    clockwork: {
      about: 'Four small brass cogs tap a quick row of bright bells with short rings.',
      colors: ['#ffd76e', '#7d3d12', '#ff7a2a', '#fff6d6'],
      params: { bells: 4, cogSize: 0.8, bellSize: 0.8, spacing: 0.2, spin: 4.4, ringReach: 0.8, swing: 0.14, sparks: 12 },
    },
    cathedral: {
      about: 'Two large slow-gold bells swing widely and throw broad glowing rings.',
      colors: ['#e8c06a', '#5b3410', '#ff9e3d', '#fff1c4'],
      speed: 0.85,
      params: { bells: 2, cogSize: 1.15, bellSize: 1.2, spacing: 0.32, spin: 2.2, swing: 0.3, ringReach: 1.3, sparks: 18 },
    },
    toyTin: {
      about: 'A small fast tin toy plays four quick high strikes in bright cyan and pink.',
      scale: 0.76,
      speed: 1.25,
      colors: ['#7ef0ff', '#1f4f8a', '#ff7bd5', '#ffffff'],
      params: { bells: 4, cogSize: 0.84, bellSize: 0.82, spacing: 0.18, spin: 4.8, swing: 0.15, ringReach: 0.72, sparks: 6 },
    },
    noRings: {
      about: 'The cogs strike the bells with sparks and swinging metal, and the flash and spreading sound rings are switched off.',
      colors: ['#c9d6e2', '#3b4a5c', '#ffb347', '#ffffff'],
      parts: { chimes: { off: true } },
      params: { spacing: 0.24, swing: 0.24, sparks: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
