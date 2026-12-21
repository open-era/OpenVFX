import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { stadiumRoof } from '../../shapes/stadium-roof.ts';

type Params =
  | 'count' | 'beat' | 'ribs' | 'radius' | 'depth' | 'oculus' | 'panel' | 'lamp' | 'digitSize' | 'beamLen' | 'sparks';

const DURATION = 3.4;
const RIM_SCALE = 0.68;
const RIM_OUT = 0.9;
const RIM_W = 0.11;
const LAMP_R = (RIM_OUT + RIM_OUT - RIM_W) / 2;

/** One builder shared by the normal and the calm reduced-motion builds so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, beat, ribs, radius, depth, oculus, panel, lamp, digitSize, beamLen, sparks } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const digitsN = Math.max(1, Math.round(count));
  const lead = Math.min(digitsN * beat, 1.72);
  const beatDur = lead / digitsN;
  const openDur = calm ? 1 : 0.82;
  const tClose = Math.max(DURATION - 0.72, lead + openDur + 0.18);
  const exitDur = DURATION - tClose;

  const pr = radius * k;
  const prh = pr * depth;
  const r = pr / RIM_OUT;
  const rh = r * depth;
  const lr = LAMP_R / RIM_OUT;
  const ds = digitSize * k;
  const tilt = fx.rand.range(-0.16, 0.16) * (calm ? 0.25 : 1);
  const burstRot = fx.rand.angle();

  // The stadium roof shape runs the whole play: during the countdown its open=0 state draws only the oval rim and
  // inner ring around each digit, then it unfolds its ribs and panels out to the rim when the last digit lands.
  const countdownLocal = (t: number): number => {
    const i = Math.min(digitsN - 1, Math.max(0, Math.floor(t / beatDur)));
    return clamp01((t - i * beatDur) / beatDur);
  };
  const roofScale = (u: number): number => {
    const t = u * DURATION;
    if (t < lead) {
      const local = countdownLocal(t);
      return calm ? RIM_SCALE - 0.04 * Math.sin(local * Math.PI) : RIM_SCALE - 0.12 + 0.12 * ease.outCubic(local);
    }
    if (t < lead + openDur) {
      const x = clamp01((t - lead) / openDur);
      if (calm) return RIM_SCALE + (1 - RIM_SCALE) * ease.smooth(x);
      return RIM_SCALE + (1 - RIM_SCALE) * ease.outCubic(x) + 0.045 * Math.sin(x * Math.PI);
    }
    if (t < tClose) return 1;
    const y = clamp01((t - tClose) / exitDur);
    if (flat) return Math.max(0, 1 - ease.in(clamp01(y / 0.88)));
    return 1 + 0.12 * ease.in(y);
  };
  const uClose = tClose / DURATION;

  fx.shape(stadiumRoof, {
    name: 'roof',
    dur: DURATION,
    size: [(u) => r * roofScale(u), (u) => rh * roofScale(u)],
    rot: (u) => tilt * (1 - ease.outCubic(clamp01((u * DURATION - lead) / openDur))),
    color: 'gold',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.88], [0.08, 1], [uClose, 1], [uClose + (1 - uClose) * 0.86, 0], [1, 0]),
    glow: soft ? 0.6 : 0.15,
    p: {
      open: (u) => {
        const x = clamp01((u * DURATION - lead) / openDur);
        return calm ? ease.smooth(x) : ease.outCubic(x);
      },
      ribs,
      truss: 0.05,
      rim: 0.11,
      oculus,
      panel,
      lamp,
      shine: (u) => {
        if (calm) return 0.15;
        return -1.6 + 3.2 * ease.inOut(clamp01((u * DURATION - lead - 0.08) / (openDur + 0.5)));
      },
      solid: flat ? 1 : 0,
    },
  });

  // Countdown digits in gold, one per beat, each popping in and out before the next.
  for (let i = 0; i < digitsN; i += 1) {
    const at = i * beatDur;
    const digit = String(digitsN - i);
    const isLast = i === digitsN - 1;
    const digitDur = isLast ? beatDur * 1.06 : beatDur;
    const sizeCurve = (u: number): number => {
      const enter = calm ? ease.out(clamp01(u / 0.25)) : ease.outCubic(clamp01(u / 0.22));
      const s = ds * (1 + (calm ? 0.12 : 0.42) * (1 - enter));
      if (flat) {
        const end = Math.max(0, 1 - ease.in(clamp01((u - 0.72) / 0.26)));
        return u > 0.98 ? 0 : s * end;
      }
      return s * (1 + 0.14 * ease.in(clamp01((u - 0.7) / 0.3)));
    };
    fx.text({
      name: 'digits',
      text: digit,
      at,
      dur: digitDur,
      pos: [0, 0],
      size: sizeCurve,
      color: 'gold',
      alpha: flat ? 1 : keys([0, 0], [0.12, 1], [0.72, 1], [0.96, 0], [1, 0]),
      rot: calm ? 0 : keys([0, -0.05], [0.3, 0], [1, 0.05]),
    });
    fx.light({
      name: 'digits',
      at,
      dur: beatDur * 0.78,
      color: 'gold',
      intensity: keys([0, 0.25], [0.22, 1], [1, 0]),
      radius: pr,
    });

    // A few gold sparks hop off each countdown beat.
    fx.sprites({
      name: 'sparks',
      at: at + 0.02,
      sprite: 'spark',
      count: Math.round(6 * n),
      emit: 0.05,
      life: [0.22, 0.42],
      from: { shape: 'ring', r: ds * 0.7 },
      speed: [1.2 * k, 2.8 * k],
      drag: 4,
      gravity: 1,
      size: [0.06 * k, 0.105 * k],
      aspect: [2, 3.6],
      sizeOver: keys([0, 0.35], [0.2, 1], [1, 0]),
      alphaOver: fade(0.06, 0.45),
      color: ['core', 'gold', 'accent'],
      glow: soft ? 1 : 0.25,
    });

    if (!calm) fx.feel({ at: at + 0.02, shake: 0.04 + i * 0.015 });
    fx.sound('tick', { at, pitch: 0.95 + i * 0.07, volume: 0.55 });
  }

  // Transformation: a gold starburst and glow flare where the last digit lands, throwing sparks up and out.
  fx.shape(burst, {
    name: 'flare',
    at: lead,
    dur: flat ? 0.5 : 0.56,
    size: flat
      ? keys([0, pr * 0.2], [0.22, pr * 0.85], [0.9, 0], [1, 0])
      : keys([0, pr * 0.22], [0.25, pr * 0.8], [1, pr * 0.9]),
    rot: burstRot,
    color: 'accent',
    color2: 'core',
    alpha: flat ? 1 : keys([0, 0.85], [0.25, 0.8], [1, 0]),
    glow: soft ? 0.85 : 0.12,
    p: { spikes: 10, sharp: 2.2, inner: (u) => 0.34 - 0.24 * ease.out(clamp01(u)), jitter: 0.45 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flare',
      at: lead,
      dur: 0.62,
      size: keys([0, pr * 0.3], [0.3, pr * 1.25], [1, pr * 1.4]),
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0], [0.1, 0.85], [0.5, 0.55], [1, 0]),
      glow: 1,
      p: { power: 1.7 },
    });
  }
  fx.sprites({
    name: 'sparks',
    at: lead,
    sprite: 'spark',
    count: Math.round(sparks * n),
    emit: 0.1,
    life: [0.42, 0.85],
    from: { shape: 'ring', r: pr * 0.16 },
    speed: [1.4 * k, 3.4 * k],
    drag: 2.6,
    gravity: 1.4,
    size: [0.06 * k, 0.11 * k],
    aspect: [2.2, 4.4],
    sizeOver: keys([0, 0.35], [0.18, 1], [1, 0]),
    alphaOver: fade(0.05, 0.42),
    color: ['core', 'gold', 'accent'],
    glow: soft ? 1 : 0.22,
  });

  // Floodlight beams rising from three lamps on the upper rim once the roof has opened.
  const beamAt = lead + openDur * 0.45;
  const beamDur = DURATION - beamAt;
  const uB0 = Math.min(0.72, Math.max(0.35, (tClose - 0.06 - beamAt) / beamDur));
  const uB1 = Math.min(0.98, uB0 + 0.18);
  const bw = 0.42 * k * (0.7 + 0.3 * beamLen);
  for (const ang of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
    const x0 = pr * lr * Math.cos(ang);
    const y0 = prh * lr * Math.sin(ang);
    const len = beamLen * k * (calm ? 0.72 : 1);
    const x1 = x0 + Math.cos(ang) * len * 0.55;
    const y1 = y0 + len;
    fx.ribbon({
      name: 'roof',
      at: beamAt,
      dur: beamDur,
      segments: 4,
      path: (s) => [x0 + (x1 - x0) * s, y0 + (y1 - y0) * s],
      head: keys([0, 0], [0.16, 1], [1, 1]),
      tail: keys([0, 0], [uB0, 0], [uB1, 1], [1, 1]),
      width: (u) => bw * keys([0, 0.5], [0.15, 1], [uB0, 0.9], [uB1, 0], [1, 0])(u),
      taper: (s) => 0.26 + 0.74 * (1 - s) ** 0.9,
      color: ['primary', 'secondary', 'accent'],
      alpha: flat ? 1 : keys([0, 0], [0.12, 0.7], [uB0, 0.66], [uB1, 0], [1, 0]),
      glow: soft ? 0.95 : 0.15,
    });
  }

  // Slow gold motes lifting off the opened roof rim.
  const moteAt = lead + openDur * 0.55;
  fx.sprites({
    name: 'sparks',
    at: moteAt,
    sprite: 'mote',
    count: Math.round(sparks * 0.55 * n),
    emit: 0.26,
    life: [0.42, 0.7],
    from: { shape: 'ring', r: pr * 0.84 },
    speed: [0.05, 0.3],
    drag: 1.2,
    gravity: -0.5 * k,
    size: [0.045 * k, 0.08 * k],
    sizeOver: keys([0, 0.6], [0.25, 1], [1, 0]),
    alphaOver: fade(0.12, 0.42),
    color: ['gold', 'core', 'accent'],
    glow: soft ? 1 : 0.3,
  });

  fx.light({
    name: 'roof',
    at: lead,
    dur: 0.9,
    color: 'gold',
    intensity: keys([0, 0.2], [0.25, 1.6], [1, 0]),
    radius: pr * 1.9,
  });
  if (!calm) fx.feel({ at: lead + 0.04, shake: 0.2, zoom: 0.05 });
  fx.sound('rise', { at: lead, pitch: 0.92, volume: 0.72 });
  fx.sound('chime', { at: lead + openDur, pitch: 1, volume: 0.66 });
  fx.sound('sweep', { at: tClose, pitch: 1.1, volume: 0.4 });
}

export default defineEffect({
  id: 'celebration.stadium-roof-countdown',
  title: 'Stadium roof countdown',
  category: 'celebration',
  use: 'Play at a match intro or victory beat as gold countdown digits flare and unfold into a glowing stadium roof overhead.',
  find: {
    en: ['gold countdown stadium roof', 'countdown becomes stadium dome', 'stadium roof reveal countdown', 'gold digits stadium canopy', 'arena roof countdown'],
    zh: ['金色倒计时变成体育场穹顶', '倒计时化为球场屋顶', '体育场屋顶倒计时', '金色数字展开球场地顶'],
  },
  events: ['level.start', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 4.3,
  needs: ['text'],
  kind: 'glyph',
  objects: ['roof'],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of gold countdown digits before the roof unfolds.' },
    beat: { default: 0.42, min: 0.26, max: 0.62, about: 'Seconds each countdown digit holds before the next.' },
    ribs: { default: 16, min: 8, max: 28, about: 'Radial roof ribs around the stadium canopy.' },
    radius: { default: 2.35, min: 1.7, max: 3.0, about: 'Half-width of the stadium roof.' },
    depth: { default: 0.58, min: 0.42, max: 0.78, about: 'How flat the oval roof sits (height over width).' },
    oculus: { default: 0.34, min: 0.16, max: 0.54, about: 'Size of the open inner ring as a share of the roof.' },
    panel: { default: 0.72, min: 0, max: 1, about: 'How far roof membrane fills between the ribs; 0 for open ribs only.' },
    lamp: { default: 1, min: 0, max: 1.6, about: 'Size of the floodlight lamps round the rim; 0 for none.' },
    digitSize: { default: 1.25, min: 0.85, max: 1.7, about: 'Cap height of the countdown digits.' },
    beamLen: { default: 1, min: 0.5, max: 1.5, about: 'Length of the floodlight beams rising from the rim.' },
    sparks: { default: 40, min: 14, max: 80, about: 'Gold sparks thrown off as the digits land and the roof opens.' },
  },
  variants: {
    goldRush: {
      about: 'A blazing all-gold ceremony roof with dense ribs, big lamps and a thick shower of sparks.',
      colors: ['#ffd54a', '#ff9d1c', '#fff1a8', '#fffbe6'],
      params: { ribs: 24, panel: 0.9, lamp: 1.3, sparks: 70, beamLen: 1.3 },
    },
    mini: {
      about: 'A compact two-digit countdown that pops into a small stadium roof quickly for a short spot.',
      colors: ['#8ff0ff', '#5a7bff', '#ff4fd8', '#ffffff'],
      params: { radius: 1.8, count: 2, beat: 0.3, ribs: 10, digitSize: 1, beamLen: 0.6, sparks: 18 },
      speed: 1.15,
    },
    nightMatch: {
      about: 'A cool blue evening match under tall floodlights, with a taller roof and a four-digit countdown.',
      colors: ['#8fe3ff', '#2f55c8', '#ffd54a', '#f2fbff'],
      params: { ribs: 20, depth: 0.72, oculus: 0.42, panel: 0.55, lamp: 1.4, beamLen: 1.45, count: 4, beat: 0.34 },
      speed: 0.9,
    },
    skeleton: {
      about: 'An open gold truss frame with no membrane panels and no rim lamps, like a bare roof structure.',
      params: { panel: 0, lamp: 0, ribs: 12, oculus: 0.42 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
