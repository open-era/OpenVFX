import { clamp01, defineEffect, ease, fade, keys, materialPaint, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { switchBuzz, switchLever, switchPlate } from '../../shapes/tech-jammed-switch-rattle-sparks.ts';

type Params =
  | 'plateSize'
  | 'leverLength'
  | 'rattleAmp'
  | 'rattleTime'
  | 'sparkCount'
  | 'sparkSpeed'
  | 'arcCount'
  | 'smoke';

const DUR = 1.8;
// Seconds: the plate pops in, then the jammed lever rattles from RATTLE_START until tBreak = RATTLE_START + rattleTime.
const OPEN = 0.1;
const RATTLE_START = 0.1;
// Part of the duration where the plate and snapped lever fold away cleanly.
const CLOSE_START = 0.78;
const CLOSE_END = 0.93;
const UP = Math.PI / 2;
// 5.625 Hz: at 12 fps (pixel) a sample falls near each swing peak, and at 15 fps (toon) the lever alternates sides.
const RATTLE_FREQ = 5.625;

/** Shared builder for the full play and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { plateSize, leverLength, rattleAmp, rattleTime, sparkCount, sparkSpeed, arcCount, smoke } = fx.p;
  const S = plateSize;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const tBreak = RATTLE_START + rattleTime;
  const closeA = CLOSE_START * DUR;
  const closeB = CLOSE_END * DUR;
  const phaseA = fx.rand.next() * TAU;
  const phaseB = fx.rand.next() * TAU;
  // Where the stuck lever sits (nearly upright, jammed between its two positions).
  const stuckAngle = 0.1 + 0.08 * (fx.rand.next() - 0.5);
  // Where it snaps free to once the contact breaks through.
  const breakAngle = -0.98 + 0.08 * (fx.rand.next() - 0.5);
  const contact: Vec2 = [0, -0.04 * S];

  // ---- Timing curves shared by the plate, lever and quiver arcs.
  const grow = (t: number): number => {
    if (t < OPEN) return 0.3 + 0.7 * ease.outBack(clamp01(t / OPEN));
    if (t <= closeA) return 1;
    const x = clamp01((t - closeA) / (closeB - closeA));
    const s = 1 - ease.inOut(x);
    return flat && s < 0.18 ? 0 : s;
  };
  const quad = (u: number): number => S * grow(u * DUR);

  // ---- Plate and lever shiver together while the switch is jammed, then recoil as it snaps free.
  const joltAmp = S * (0.04 + 0.09 * rattleAmp) * (calm ? 0.16 : 1);
  const shiver = (u: number): Vec2 => {
    const t = u * DUR;
    if (t < RATTLE_START || t >= DUR) return [0, 0];
    if (t < tBreak) {
      const r = clamp01((t - RATTLE_START) / Math.max(0.001, rattleTime));
      const env = 0.3 + 0.7 * r;
      return [
        Math.sin(TAU * 5.2 * t + phaseA) * joltAmp * env,
        Math.cos(TAU * 4.1 * t + phaseB) * joltAmp * 0.7 * env,
      ];
    }
    const dt = t - tBreak;
    const env = Math.exp(-dt * 9);
    return [
      Math.sin(TAU * 3.4 * dt + phaseA) * joltAmp * 3.1 * env,
      Math.cos(TAU * 2.9 * dt + phaseB) * joltAmp * 2.1 * env,
    ];
  };

  // ---- Lever angle (radians, 0 points straight up): rattles around the stuck angle, then snaps to breakAngle.
  const leverAngle = (t: number): number => {
    if (t < tBreak) {
      if (t < RATTLE_START) return stuckAngle;
      const r = clamp01((t - RATTLE_START) / Math.max(0.001, rattleTime));
      const amp = rattleAmp * (0.35 + 0.65 * r);
      if (calm) return stuckAngle + amp * 0.2 * Math.sin(TAU * 1.4 * t + phaseA);
      const vib = 0.72 * Math.sin(TAU * RATTLE_FREQ * t + phaseA)
        + 0.28 * Math.sin(TAU * RATTLE_FREQ * 1.62 * t + phaseB);
      return stuckAngle + amp * vib;
    }
    const dt = t - tBreak;
    const over = calm ? 0.14 : 0.3;
    return breakAngle + over * Math.exp(-dt * 7.5) * Math.sin(TAU * 4.2 * dt);
  };

  // ---- Quiver-arc pulse over the rattle layer (u 0..1).
  const buzzEnvelope = keys([0, 0], [0.18, 0.5], [0.82, 1], [1, 0]);
  const buzzPulse = (u: number): number => {
    const t = RATTLE_START + u * rattleTime;
    const env = buzzEnvelope(u);
    if (calm) return env * (0.62 + 0.24 * Math.sin(TAU * 1.3 * t + phaseA));
    return env * (0.52 + 0.48 * Math.abs(Math.sin(TAU * RATTLE_FREQ * 0.5 * t + phaseA)));
  };

  // ---- 1. Mounting plate (object) and 2. jammed toggle lever (object).
  fx.shape(switchPlate, {
    name: 'plate',
    dur: DUR,
    pos: shiver,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    p: { bevel: 1, solid: flat ? 1 : 0 },
  });
  fx.shape(switchLever, {
    name: 'lever',
    dur: DUR,
    pos: shiver,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.28 : 0,
    p: { angle: (u) => leverAngle(u * DUR), len: leverLength, thick: 1, solid: flat ? 1 : 0 },
  });

  // ---- 3. Quiver arcs either side of the pivot while the switch is jammed (before the first spark).
  fx.shape(switchBuzz, {
    name: 'buzz',
    at: RATTLE_START,
    dur: rattleTime,
    pos: (u) => {
      const j = shiver(RATTLE_START + u * rattleTime);
      return [j[0], -0.06 * S + j[1]];
    },
    size: S * 0.98,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0,
    p: { pulse: buzzPulse, solid: flat ? 1 : 0 },
  });
  fx.light({
    name: 'buzz',
    at: RATTLE_START,
    dur: rattleTime,
    pos: contact,
    color: 'accent',
    intensity: (u) => buzzPulse(u) * (calm ? 0.5 : 0.85),
    radius: S * 2.4,
  });

  // ---- 4. Jumping contact arcs when the switch breaks loose.
  const arcs = Math.max(1, Math.min(4, Math.round(arcCount)));
  const corners = [0.72, Math.PI - 0.72, -(Math.PI - 0.72), -0.72];
  for (let i = 0; i < arcs; i += 1) {
    const base = corners[i] as number;
    const ang = base + (fx.rand.next() - 0.5) * 0.42;
    const reach = (0.74 + 0.14 * fx.rand.next()) * S;
    const dirx = Math.cos(ang);
    const diry = Math.sin(ang);
    const startPt: Vec2 = [dirx * 0.09 * S, contact[1] + diry * 0.09 * S];
    const endPt: Vec2 = [dirx * reach * 0.82, diry * reach];
    const dx = endPt[0] - startPt[0];
    const dy = endPt[1] - startPt[1];
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const pa = fx.rand.next() * TAU;
    const pb = fx.rand.next() * TAU;
    const jag = (0.15 + 0.09 * fx.rand.next()) * S;
    const path = (s: number, u: number): Vec2 => {
      const bulge = Math.sin(Math.PI * s);
      const zig = 0.62 * Math.sin(s * Math.PI * 4 + pa) + 0.38 * Math.sin(s * Math.PI * 7 + pb);
      const flick = 0.82 + 0.18 * Math.sin(u * TAU * 2.2 + pa + s * 6);
      const off = jag * bulge * zig * flick;
      return [startPt[0] + dx * s + nx * off, startPt[1] + dy * s + ny * off];
    };
    const w = (0.085 + 0.03 * fx.rand.next()) * S;
    fx.ribbon({
      name: 'arc',
      at: tBreak + i * 0.012,
      dur: 0.34 - i * 0.025,
      path,
      head: keys([0, 0.1], [0.3, 1], [1, 1]),
      tail: keys([0, 0], [0.5, 0], [1, 0.94]),
      width: keys([0, 0], [0.1, w], [0.45, w * 0.9], [0.8, w * 0.5], [1, 0]),
      taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s),
      color: i === 0 ? ['primary', 'accent', 'core'] : ['accent', 'core', 'primary'],
      alpha: 1,
      glow: 0.95,
      segments: 26,
    });
  }

  // ---- 5. Discharge flash: starburst plus soft glow and light.
  const flashSize = keys([0, 0.5], [0.16, 1], [0.55, 0.86], [1, 0]);
  fx.shape(burst, {
    name: 'flash',
    at: tBreak,
    dur: flat ? 0.2 : 0.28,
    size: (u) => S * 1.05 * flashSize(u),
    color: 'core',
    color2: 'accent',
    glow: soft ? 0.95 : 0,
    alpha: soft ? keys([0, 1], [0.28, 0.9], [1, 0]) : 1,
    p: { radius: ramp(0.35, 1, ease.outCubic), spikes: 10, sharp: 1.45, inner: 0.14, jitter: 0.5 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: tBreak,
      dur: 0.3,
      size: S * 1.55,
      color: 'accent',
      color2: 'core',
      glow: 0.8,
      alpha: keys([0, 0], [0.08, 0.95], [0.45, 0.5], [1, 0]),
      p: { radius: 1, power: 2 },
    });
  }
  fx.light({
    name: 'flash',
    at: tBreak,
    dur: 0.34,
    pos: contact,
    color: 'core',
    intensity: keys([0, 0], [0.08, 2.2], [0.45, 0.8], [1, 0]),
    radius: S * 4,
  });

  // ---- 6. Shock ring expanding from the contact.
  const ringQuad = S * 1.7;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      at: tBreak,
      dur: 0.34,
      size: ringQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.16, 0.92, ease.outCubic),
        width: keys([0, 0], [0.12, 0.13 * Math.sqrt(chunk)], [0.55, 0.1 * Math.sqrt(chunk)], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      at: tBreak,
      dur: 0.34,
      size: ringQuad * 1.22,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 1], [0.2, 0.95], [0.62, 0.7], [1, 0]),
      p: {
        radius: ramp(0.16 / 1.22, 0.92 / 1.22, ease.outCubic),
        width: ramp(0.145 / 1.22, 0.035 / 1.22, ease.out),
        bloom: 1,
      },
    });
  }

  // ---- 7. Hot discharge sparks thrown from the contact under real gravity.
  const pScale = Math.sqrt(S) * (pix ? 0.85 : 1);
  fx.sprites({
    name: 'sparks',
    at: tBreak,
    sprite: 'spark',
    count: Math.max(1, Math.round(sparkCount * k)),
    emit: 0.04,
    life: [0.28, 0.54],
    from: { shape: 'disc', r: 0.11 * S, at: contact },
    dir: UP,
    spread: 2.7,
    speed: [sparkSpeed * 0.55, sparkSpeed * 1.3],
    gravity: 5.2,
    drag: 1.5,
    rot: 'velocity',
    size: [0.068 * pScale, 0.115 * pScale],
    aspect: pix ? [1.5, 2.6] : [2.6, 4.6],
    sizeOver: pix ? keys([0, 0.6], [0.18, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.55], [0.14, 1], [0.7, 0.78], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.32),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- 8. Ozone smoke puffs drifting up after the discharge.
  const smokeCount = Math.round(smoke * 12 * k);
  if (smokeCount > 0) {
    fx.sprites({
      name: 'smoke',
      at: tBreak + 0.04,
      sprite: 'puff',
      count: smokeCount,
      life: [0.5, 0.7],
      from: { shape: 'disc', r: 0.12 * S, at: contact },
      dir: UP,
      spread: 1.9,
      speed: [0.4 * S, 1.15 * S],
      gravity: -0.7,
      drag: 1.7,
      rot: [-0.5, 0.5],
      size: [0.13 * Math.sqrt(S), 0.22 * Math.sqrt(S)],
      sizeOver: keys([0, 0.35], [0.28, 1], [0.68, 1.2], [1, 0]),
      alphaOver: pix ? undefined : fade(0.14, 0.42),
      color: materialPaint('smoke'),
      glow: pix ? 0.1 : 0.3,
    });
  }

  // ---- Audio and camera feel.
  const ticks = Math.max(1, Math.round(rattleTime / 0.085));
  for (let i = 0; i < ticks; i += 1) {
    const tt = RATTLE_START + 0.03 + (i / ticks) * (rattleTime - 0.04);
    fx.sound('click', {
      at: tt,
      pitch: 1.18 + 0.12 * (i % 3),
      volume: Math.min(0.5, 0.16 + 0.22 * (i / ticks)),
    });
  }
  fx.sound('zap', { at: tBreak, pitch: 1.05, volume: 0.8 });
  fx.sound('pop', { at: tBreak, pitch: 0.82, volume: 0.55 });
  fx.sound('hiss', { at: tBreak + 0.1, pitch: 1.1, volume: 0.32 });
  fx.feel({ at: tBreak, shake: 0.16 + 0.08 * Math.min(1, rattleAmp / 0.3), zoom: 0.02 });
}

export default defineEffect({
  id: 'tech.jammed-switch-rattle-sparks',
  title: 'Jammed Switch Rattle Sparks',
  category: 'tech',
  kind: 'spray',
  objects: ['plate', 'lever'],
  use: 'Play at a stuck wall switch or breaker toggle that rattles in place while jammed, then breaks loose in a burst of contact arcs, sparks and ozone smoke.',
  find: {
    en: [
      'jammed switch', 'stuck switch', 'vibrating switch', 'switch sparks', 'rattle sparks',
      'broken toggle', 'sparking switch', 'electrical fault', 'toggle switch', 'stuck lever',
    ],
    zh: ['卡住的开关', '开关抖动', '开关火花', '短路开关', '开关卡死', '跳闸', '接触火花'],
  },
  events: ['charge.release', 'ui.error', 'attack.warning'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  extentMax: 3.85,
  elemental: true,
  params: {
    plateSize: {
      default: 1.2, min: 0.75, max: 1.5,
      about: 'Size scale of the switch plate, lever, quiver arcs and discharge in units.',
    },
    leverLength: {
      default: 0.78, min: 0.55, max: 0.95,
      about: 'Length of the stuck toggle lever from its pivot in plate units; a longer bat reaches further out.',
    },
    rattleAmp: {
      default: 0.24, min: 0.06, max: 0.5,
      about: 'How far the jammed lever shakes each side of its stuck point, in radians; 0.06 is a faint tremble, 0.5 a violent rattle.',
    },
    rattleTime: {
      default: 0.55, min: 0.3, max: 0.85,
      about: 'Seconds the jammed switch rattles before it breaks loose and throws the first spark.',
    },
    sparkCount: {
      default: 26, min: 8, max: 48,
      about: 'How many hot sparks fly off the contact when the switch breaks loose.',
    },
    sparkSpeed: {
      default: 4.2, min: 2.2, max: 7.2,
      about: 'Launch speed and reach of the discharge sparks, in units per second.',
    },
    arcCount: {
      default: 2, min: 1, max: 4,
      about: 'Number of jumping contact arcs at the moment the switch breaks free; rounded to a whole number.',
    },
    smoke: {
      default: 0.7, min: 0, max: 1,
      about: 'Amount of ozone smoke puffing up after the discharge; 0 for none.',
    },
  },
  variants: {
    overload: {
      about: 'A violent overload fault in hot red and amber: harder rattle, four arcs and a wide shower of sparks.',
      colors: ['#ff4d2e', '#5a1610', '#ffd84a'],
      params: { rattleAmp: 0.46, rattleTime: 0.82, sparkCount: 44, sparkSpeed: 6.4, arcCount: 4, smoke: 1, plateSize: 1.2, leverLength: 0.9 },
      speed: 1.1, shake: 1.6, zoom: 1.3, pitch: 0.9,
    },
    tinyBuzz: {
      about: 'A compact low-voltage buzzer switch: small plate, short lever, quick light sparks and no smoke.',
      colors: ['#7cf2c8', '#0f5c50', '#f4ffd0'],
      params: { plateSize: 0.75, leverLength: 0.56, rattleAmp: 0.16, rattleTime: 0.38, sparkCount: 12, sparkSpeed: 2.6, arcCount: 1, smoke: 0 },
      speed: 1.35, volume: 0.7, shake: 0.5,
    },
    stuckBreaker: {
      about: 'A heavy industrial breaker toggle in warm brass that rattles slowly and trips with a deep spark and thick smoke.',
      colors: ['#ffb347', '#3d2a14', '#fff0b8'],
      params: { plateSize: 1.48, leverLength: 0.92, rattleAmp: 0.34, rattleTime: 0.7, sparkCount: 30, sparkSpeed: 4.6, arcCount: 2, smoke: 0.9 },
      speed: 0.72, pitch: 0.78, shake: 1.2,
    },
    quietFix: {
      about: 'A calm maintenance snap in cool blue: a slight tremble, one clean arc and a small spark with no smoke.',
      colors: ['#8fd3ff', '#24466b', '#eaf7ff'],
      params: { rattleAmp: 0.08, rattleTime: 0.34, sparkCount: 10, sparkSpeed: 3, arcCount: 1, smoke: 0 },
      speed: 0.65, volume: 0.55, shake: 0.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
