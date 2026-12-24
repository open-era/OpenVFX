import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { alarmBeam, alarmDome, alarmPad } from '../../shapes/alarm-lamp.ts';
import { ring, screenTint } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'sweepSpeed' | 'reach' | 'beamWidth' | 'beams' | 'lampSize' | 'floorPulse' | 'edgeTint' | 'sparks';

// 4/3 s (~1.33 s): exact whole frames in both stepped themes (20 at 15 fps in toon, 16 at 12 fps in pixel).
const PERIOD = 4 / 3;
// Seconds the lamp takes to wind down and go dark after stop().
const RELEASE = 0.75;
// Share of the release over which the rotor decelerates and retracts to zero.
const WIND_DOWN = 0.82;

function make(fx: Fx<Params>, calm: boolean): void {
  const reach = fx.p.reach;
  const lampR = fx.p.lampSize;
  const k = Math.sqrt(fx.intensity);
  const spin = calm ? 0 : Math.round(fx.p.sweepSpeed);
  const passes = Math.max(1, Math.abs(spin));
  const passDur = PERIOD / passes;
  const beams = Math.round(fx.p.beams);
  const omega = (TAU * spin) / PERIOD;
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // Unrecoloured, an alarm light glows in the warning `bad` role so every theme shows unmistakable danger red instead
  // of clashing cyan/violet accents. When the game recolours the play (or a part), `secondary` and `accent` take over
  // the floor pulse, beam trailing wash, lamp bezel, hazard floor brackets and particles so a 3-colour list shows all 3.
  // `ring`, `solidRing` and `alarmPad` ignore `c2` (`color3`), so naming `secondary` and `accent` there lets `slotsOf`
  // discover all three roles without tinting the unrecoloured alarm.
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'bad');
  // Over a light backdrop, soft neon's default `core` is deep navy; keep unrecoloured soft-light pure warning red,
  // while flat themes (toon/pixel) keep their warm golden-yellow `core` for crisp inner reflector contrast.
  const hot: Role = fx.look.backdrop === 'light' && !flat && !fx.recoloured() ? 'bad' : 'core';

  // Smooth rotational wind-down on stop(): at e = 0 velocity matches `spin`, decelerating linearly to 0 at e = 1.
  const windDownTurn = (e: number): number => 1 - spin * (RELEASE / PERIOD) * 0.5 * e * e;
  // Beam and lamp close curves: on flat themes they stay 100% solid and retract cleanly to 0 before turning into 1px specks.
  const closeBeamSize = flat
    ? (e: number): number => {
        const s = 1 - ease.in(Math.min(1, e / 0.7));
        return s < 0.24 ? 0 : s;
      }
    : (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / WIND_DOWN)));
  const closeLampSize = flat
    ? (e: number): number => {
        const s = 1 - ease.in(Math.min(1, e / 0.72));
        return s < 0.3 ? 0 : s;
      }
    : (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / 0.84)));
  const closeSoftAlpha = (e: number): number => Math.max(0, 1 - ease.out(Math.min(1, e / WIND_DOWN)));

  const throb = pulse(passes);

  // ---- 1. Expanding floor pulse synced to each beam pass (ground plane).
  if (fx.p.floorPulse > 0) {
    const fp = fx.p.floorPulse;
    const fpColor = own('floorPulse', 'secondary');
    if (flat) {
      fx.shape(solidRing, {
        name: 'floorPulse',
        space: 'ground',
        dur: passDur,
        size: reach * 0.96,
        color: fpColor,
        color2: hot,
        color3: 'secondary',
        glow: 0,
        p: {
          radius: calm ? 0.64 : ramp(0.24, 0.88, ease.outCubic),
          width: calm
            ? 0.052 * chunk * Math.min(1.4, fp)
            : keys([0, 0], [0.1, 0.072 * chunk * Math.min(1.4, fp)], [0.76, 0]),
        },
        close: { size: (e) => (e > 0.42 ? 0 : 1 - ease.in(e / 0.42)) },
      });
    } else {
      fx.shape(ring, {
        name: 'floorPulse',
        space: 'ground',
        dur: passDur,
        size: reach * 1.04,
        color: fpColor,
        color2: hot,
        color3: 'secondary',
        glow: 0.75,
        alpha: calm
          ? Math.min(0.4, 0.3 * fp)
          : (u) => Math.min(0.74, 0.44 * fp) * keys([0, 0], [0.14, 1], [0.88, 0])(u),
        p: {
          radius: calm ? 0.64 : ramp(0.2, 0.8, ease.outCubic),
          width: calm ? 0.048 * Math.min(1.4, fp) : ramp(0.076 * Math.min(1.4, fp), 0.024, ease.out),
          bloom: 0.72,
        },
        close: { alpha: closeSoftAlpha, size: (e) => Math.max(0, 1 - 0.3 * e) },
      });
    }
  }

  // ---- 2. Segmented industrial hazard brackets on the floor around the lamp (brighten as the beam sweeps past).
  const padColor = own('floorRing', 'accent');
  fx.shape(alarmPad, {
    name: 'floorRing',
    space: 'ground',
    size: reach * 0.68,
    color: padColor,
    color2: hot,
    color3: 'accent',
    glow: flat ? 0 : 0.7,
    alpha: flat ? 1 : calm ? 0.58 : 0.76,
    p: {
      radius: 0.74,
      width: flat ? 0.095 * Math.sqrt(chunk) : 0.078,
      segments: 4,
      spin,
      turn: 1,
      phase,
      beams,
    },
    close: flat
      ? { size: closeLampSize, p: { turn: windDownTurn } }
      : { size: closeLampSize, alpha: closeSoftAlpha, p: { turn: windDownTurn } },
  });

  // ---- 3. Sweeping rotating light beam(s) washing over the surroundings.
  const innerShare = Math.min(0.35, (lampR * 0.56) / Math.max(reach, 0.5));
  fx.shape(alarmBeam, {
    name: 'beam',
    size: reach,
    color: 'bad',
    color2: hot,
    color3: own('beam', 'secondary'),
    glow: flat ? 0 : 0.96,
    alpha: flat ? 1 : 0.96,
    p: {
      beams,
      spread: fx.p.beamWidth,
      spin,
      turn: 1,
      phase,
      inner: innerShare,
      reach: flat ? 0.92 : 0.94,
      trail: calm ? 0.1 : 0.74,
    },
    close: flat
      ? { size: closeBeamSize, p: { turn: windDownTurn } }
      : { size: closeBeamSize, alpha: closeSoftAlpha, p: { turn: windDownTurn } },
  });

  // ---- 4. Central mounted alarm lamp dome with internal rotating reflector and protective cage.
  const domeQuad = lampR * (flat ? 1.44 : 1.56);
  fx.shape(alarmDome, {
    name: 'lamp',
    size: domeQuad,
    color: 'bad',
    color2: hot,
    color3: own('lamp', 'accent'),
    glow: flat ? 0 : 0.9,
    alpha: 1,
    p: {
      radius: flat ? 0.7 : 0.65,
      cage: 4,
      spin,
      turn: 1,
      phase,
      level: calm ? 0.85 : (u) => 0.72 + 0.28 * throb(u),
    },
    close: flat
      ? { size: closeLampSize, p: { turn: windDownTurn } }
      : { size: closeLampSize, alpha: closeSoftAlpha, p: { turn: windDownTurn, level: closeSoftAlpha } },
  });

  // ---- 5. Ambient dust motes illuminated around the lamp (buoyant negative gravity).
  const motePaint: Role | readonly Role[] = hot === 'bad' ? own('motes', 'secondary') : [hot, own('motes', 'secondary')];
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: (calm ? 5 : 9) * fx.intensity,
    life: [0.35, PERIOD / 2],
    from: { shape: 'ring', r: reach * 0.54 },
    dir: Math.PI / 2,
    spread: 1.5,
    speed: [0.22, 0.55],
    gravity: -0.45,
    drag: 0.65,
    orbit: calm ? 0 : [omega * 0.12, omega * 0.28],
    size: [0.055, 0.095],
    sizeOver: flat ? keys([0, 0.5], [0.15, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.78, 0.72], [1, 0.15]),
    alphaOver: flat ? undefined : fade(0.15, 0.35),
    color: motePaint,
    glow: flat ? 0 : 0.9,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- 6. Hot electrical warning sparks flicking off the lamp housing (real downward gravity + floor bounce).
  if (fx.p.sparks > 0) {
    const sparkPaint: Role | readonly Role[] = hot === 'bad' ? own('sparks', 'accent') : [hot, own('sparks', 'accent')];
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: fx.p.sparks * (calm ? 0.45 : 1) * fx.intensity,
      life: [0.22, PERIOD / 3],
      from: { shape: 'ring', r: lampR * 0.85 },
      speed: [1.0, 2.0],
      gravity: 2.6,
      drag: 1.3,
      rot: 'velocity',
      size: [0.042, 0.072],
      aspect: [2.0, 3.2],
      sizeOver: flat ? keys([0, 0.6], [0.15, 1], [0.75, 0.72], [1, 0]) : fall(0.35),
      alphaOver: flat ? undefined : fade(0.08, 0.35),
      color: sparkPaint,
      glow: flat ? 0 : 1,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 7. Faint warning tint pulsing at the screen edges, well below 20% and the flash limit.
  if (fx.p.edgeTint > 0) {
    const tintPeak = fx.p.edgeTint;
    fx.post(screenTint, {
      name: 'edgeTint',
      color: 'bad',
      p: { radial: 1 },
      alpha: calm ? tintPeak * 0.32 : (u) => tintPeak * (0.25 + 0.75 * throb(u)),
      close: { alpha: closeSoftAlpha },
    });
  }

  // ---- 8. Dynamic light pulsing with each sweep pass.
  fx.light({
    name: 'light',
    color: 'bad',
    radius: reach * 2.2,
    intensity: calm ? 0.85 : (u) => 0.65 + 0.65 * throb(u),
    close: { alpha: closeSoftAlpha },
  });

  // ---- Sound and subtle initial camera feel.
  fx.feel({ shake: 0.05 * k });
  fx.sound('charge', { volume: 0.32, pitch: 1.1 });
  fx.sound('sweep', { loop: true, volume: 0.45, pitch: 1.0 });
  fx.sound('whoosh', { when: 'stop', volume: 0.4, pitch: 0.65 });
}

export default defineEffect({
  id: 'tech.alarm-light',
  title: 'Alarm light',
  category: 'tech',
  kind: 'sweep',
  objects: ['lamp'],
  use: 'A base, ship corridor or security room enters alert: place at the lamp fixture and stop it when the alarm clears.',
  find: {
    en: ['alarm light', 'siren light', 'warning lamp', 'klaxon', 'red alert', 'spinning beacon', 'security alarm', 'emergency light'],
    zh: ['警报灯', '旋转警示灯', '红色警报', '报警灯', '警示灯', '应急灯'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.04,
  extent: 2.2,
  // At max reach 3.4, soft floorPulse quad reaches 3.4 x 1.04 = 3.536 units; sparks stay well inside.
  extentMax: 3.7,
  params: {
    sweepSpeed: {
      default: 1,
      min: -2,
      max: 3,
      about: 'Full beam sweeps per 1.33 s loop; negative turns the other way, 0 holds the beam still. Rounded to a whole number so the loop has no jump.',
    },
    reach: {
      default: 2.1,
      min: 1.3,
      max: 3.4,
      about: 'How far the sweeping light beam and floor pulse reach from the lamp, in units.',
    },
    beamWidth: {
      default: 0.48,
      min: 0.2,
      max: 0.78,
      about: 'Half-angle of each light cone in radians: 0.2 is a narrow searchlight, 0.78 a wide flood.',
    },
    beams: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of light beams sweeping from the lamp; rounded to a whole number.',
    },
    lampSize: {
      default: 0.42,
      min: 0.26,
      max: 0.56,
      about: 'Radius of the central alarm lamp dome and protective collar, in units.',
    },
    floorPulse: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength and thickness of the warning pulse spreading along the floor on each pass; 0 for none.',
    },
    edgeTint: {
      default: 0.13,
      min: 0,
      max: 0.19,
      about: 'Peak opacity of the faint warning tint pulsing at the screen edges; 0 for none, kept under 0.2.',
    },
    sparks: {
      default: 8,
      min: 0,
      max: 24,
      about: 'Tiny warning sparks flicking off the spinning lamp housing per second; 0 for none.',
    },
  },
  variants: {
    breach: {
      about: 'A hull-breach red alert: fast twin crimson-orange beams sweeping wide with a strong floor pulse and urgent screen-edge tint.',
      colors: ['#ff2233', '#ff7b00', '#ffd24a'],
      params: { beams: 2, sweepSpeed: 2, reach: 2.8, floorPulse: 1.5, edgeTint: 0.17 },
    },
    amber: {
      about: 'An industrial caution beacon: a slow, broad golden-amber warning beam with no housing sparks.',
      colors: ['#ffb300', '#ff6d00', '#fff07c'],
      speed: 0.75,
      params: { beamWidth: 0.66, sparks: 0, edgeTint: 0.1 },
    },
    lockdown: {
      about: 'A security sector lockdown: razor-tight blue and violet twin scanner beams with no screen-edge tint.',
      colors: ['#2979ff', '#7c4dff', '#40f0ff'],
      params: { beams: 2, beamWidth: 0.24, edgeTint: 0, floorPulse: 0.8 },
    },
    reactor: {
      about: 'A core hazard warning: three toxic green beams turning in reverse with heavy floor pulses and a shower of sparks.',
      colors: ['#4cff38', '#00bfa5', '#eaff5c'],
      params: { beams: 3, sweepSpeed: -1, floorPulse: 1.6, sparks: 20 },
    },
    compact: {
      about: 'A small wall-mounted corridor lamp: tight reach, compact housing and no screen-edge tint for narrow rooms.',
      params: { reach: 1.35, lampSize: 0.28, floorPulse: 0.65, edgeTint: 0, sparks: 4 },
    },
  },
  source: 'cold-war/corridor-alarm-pulse',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
