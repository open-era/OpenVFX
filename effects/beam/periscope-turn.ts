import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Curve, Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { mirrorFlash, periscopeTube } from '../../shapes/periscope-turn.ts';

type Params = 'reach' | 'rise' | 'beamWidth' | 'glintSize' | 'travel' | 'linger' | 'motes' | 'sparks';

const D = 2;
const CH = 0.48; // periscope head half-height, units
const CW = 0.54; // periscope head half-width, units
const TRUNK = 0.34; // trunk half-width, units
const RATIO = TRUNK / CW;

const TRAVEL_START = 0.04;
const SHUT_END = 0.95;

/** Head of a glint or flare: quick rise, short hold, clean collapse to nothing. */
const pop = (up: number, hold: number): ((u: number) => number) => (u: number): number => {
  const t = clamp01(u);
  if (t <= up) return ease.outCubic(t / up);
  if (t <= hold) return 1;
  return 1 - ease.inCubic((t - hold) / (1 - hold));
};

/** Ring of a mirror bounce: swells outward, then collapses to nothing. */
const ringEnv = (u: number): number => {
  if (u <= 0.12) return 0.62 * ease.outCubic(u / 0.12);
  if (u <= 0.68) return 0.62 + 0.46 * ease.outCubic((u - 0.12) / 0.56);
  return 1.08 * (1 - ease.inCubic((u - 0.68) / 0.32));
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, rise, beamWidth, glintSize, travel, linger, motes, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const soft = fx.look.edge > 0.2;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string, fallback: 'core' | 'accent'): Role => (own(part) ? 'primary' : fallback);

  // Schedule over the play, in fractions of its duration.
  const travelEnd = Math.min(0.89, TRAVEL_START + travel);
  const holdEnd = Math.min(0.9, travelEnd + linger);

  // The Z path: in from the left, at the top mirror, down the trunk, at the bottom mirror, out to the right.
  const rc = Math.min(0.16, rise * 0.15);
  const arm = Math.max(0.2, reach - rc);
  const arc = (Math.PI / 2) * rc;
  const vert = Math.max(0.04, 2 * rise - 2 * rc);
  const total = 2 * arm + 2 * arc + vert;
  const pointAt = (s: number): Vec2 => {
    const d = clamp01(s) * total;
    if (d <= arm) return [-reach + d, rise];
    if (d <= arm + arc) {
      const a = Math.PI / 2 - ((d - arm) / arc) * (Math.PI / 2);
      return [-rc + rc * Math.cos(a), rise - rc + rc * Math.sin(a)];
    }
    if (d <= arm + arc + vert) {
      const t = (d - arm - arc) / vert;
      return [0, rise - rc - t * vert];
    }
    if (d <= arm + 2 * arc + vert) {
      const a = Math.PI + ((d - arm - arc - vert) / arc) * (Math.PI / 2);
      return [rc + rc * Math.cos(a), -rise + rc + rc * Math.sin(a)];
    }
    const t = (d - arm - 2 * arc - vert) / arm;
    return [rc + t * arm, -rise];
  };
  const s1 = (arm + arc * 0.5) / total;
  const s2 = (arm + arc + vert + arc * 0.5) / total;
  const uBend1 = TRAVEL_START + s1 * (travelEnd - TRAVEL_START);
  const uBend2 = TRAVEL_START + s2 * (travelEnd - TRAVEL_START);
  const tBend1 = uBend1 * dur;
  const tBend2 = uBend2 * dur;
  const tExit = travelEnd * dur;

  // Seed: a small width breath and a flicker phase so two plays differ.
  const phase = fx.rand.next() * TAU;
  const breathe = (u: number): number => (calm ? 1 : 1 + 0.06 * Math.sin(u * TAU * 3 + phase));

  // 1. Periscope tube (the prop). Holds the two parallel mirrors at y = +-rise and collapses at the end.
  const tubeShut = keys([0, 1], [0.84, 1], [SHUT_END, 0]);
  const tubeCurve = (u: number): number => {
    const v = tubeShut(u);
    return v <= 0 ? 0 : ease.in(v);
  };
  fx.shape(periscopeTube, {
    name: 'tube',
    pos: [0, 0],
    size: [(u) => CW * tubeCurve(u) * k, (u) => (rise + CH) * tubeCurve(u) * k],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    p: { cap: CH / (rise + CH), ratio: RATIO },
  });

  // 2. The bent light beam: a wide coloured halo ribbon with a hot core ribbon on the same path.
  const head: Curve = calm ? keys([0, 0], [0.08, 1]) : keys([TRAVEL_START, 0], [travelEnd, 1]);
  const tail: Curve = keys([0, 0], [holdEnd, 0], [SHUT_END, 1]);
  const outerW = beamWidth * 1.9 * k;
  const innerW = beamWidth * k;
  fx.ribbon({
    name: 'beam',
    path: (s) => pointAt(s),
    head,
    tail,
    width: (u) => outerW * breathe(u),
    taper: (s) => 0.78 + 0.22 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    alpha: 1,
    glow: 0.55,
    segments: 64,
  });
  fx.ribbon({
    name: 'beam',
    path: (s) => pointAt(s),
    head,
    tail,
    width: (u) => innerW * breathe(u),
    taper: (s) => 0.7 + 0.3 * Math.sin(Math.PI * s),
    color: own('beam') ? ['primary', 'primary', 'accent', 'primary', 'primary'] : ['primary', 'core', 'accent', 'core', 'primary'],
    alpha: 1,
    glow: 1,
    segments: 64,
  });

  // 3. Mirrors catching the beam: flare, star glint, ripple and a few sparks at each bend.
  const gR = glintSize * k;
  const glintDur = 0.38 * dur;
  const env = calm ? pop(0.2, 0.58) : pop(0.1, 0.38);
  const corners: readonly { pos: Vec2; at: number; dir: number }[] = [
    { pos: [0, rise], at: tBend1, dir: -Math.PI / 2 },
    { pos: [0, -rise], at: tBend2, dir: 0 },
  ];
  for (const c of corners) {
    fx.shape(glow, {
      name: 'bends',
      at: c.at,
      dur: glintDur,
      pos: c.pos,
      size: (u) => 0.54 * gR * env(u),
      color: 'accent',
      color2: hot('bends', 'core'),
      glow: 1,
      alpha: 1,
    });
    fx.shape(mirrorFlash, {
      name: 'bends',
      at: c.at,
      dur: glintDur,
      pos: c.pos,
      size: (u) => 0.74 * gR * env(u),
      color: hot('bends', 'core'),
      color2: 'accent',
      glow: 0.85,
      alpha: 1,
      p: { turn: Math.PI / 4, long: 0.95, short: 0.42 },
    });
    if (!calm) {
      fx.shape(ring, {
        name: 'bends',
        at: c.at,
        dur: glintDur,
        pos: c.pos,
        size: (u) => 0.86 * gR * ringEnv(u),
        color: 'primary',
        color2: 'accent',
        glow: 0.7,
        alpha: 1,
        p: { radius: ramp(0.28, 0.78, ease.outCubic), width: ramp(0.11, 0.035) },
      });
      fx.sprites({
        name: 'bends',
        sprite: 'spark',
        at: c.at,
        count: Math.round(sparks * fx.intensity),
        life: [0.18, 0.36],
        from: { shape: 'point', at: c.pos },
        dir: c.dir,
        spread: 1.05,
        speed: [1.1, 3.0],
        gravity: 4.5,
        drag: 2.6,
        size: [0.045, 0.09],
        aspect: [1.5, 2.6],
        rot: 'velocity',
        color: ['core', 'accent', 'secondary'],
        glow: 1,
      });
    }
    if (soft) {
      fx.light({
        name: 'bends',
        at: c.at,
        dur: glintDur * 0.8,
        pos: c.pos,
        color: hot('bends', 'core'),
        radius: 2.4 * gR,
        intensity: (u) => 1.6 * env(u / 0.8),
      });
    }
  }

  // 4. Exit flare: the beam bursts out of the far port.
  const exitR = gR * 1.05;
  const exitPos: Vec2 = [reach, -rise];
  const exitDur = 0.36 * dur;
  fx.shape(glow, {
    name: 'exitFlare',
    at: tExit,
    dur: exitDur,
    pos: exitPos,
    size: (u) => 0.72 * exitR * env(u),
    color: 'accent',
    color2: hot('exitFlare', 'core'),
    glow: 1,
    alpha: 1,
  });
  fx.shape(mirrorFlash, {
    name: 'exitFlare',
    at: tExit,
    dur: exitDur,
    pos: exitPos,
    size: (u) => 0.9 * exitR * env(u),
    color: hot('exitFlare', 'core'),
    color2: 'accent',
    glow: 0.9,
    alpha: 1,
    p: { turn: 0, long: 0.95, short: 0.38 },
  });
  if (!calm) {
    fx.shape(ring, {
      name: 'exitFlare',
      at: tExit,
      dur: exitDur,
      pos: exitPos,
      size: (u) => 1.0 * exitR * ringEnv(u),
      color: 'primary',
      color2: 'accent',
      glow: 0.7,
      alpha: 1,
      p: { radius: ramp(0.28, 0.78, ease.outCubic), width: ramp(0.11, 0.035) },
    });
    fx.sprites({
      name: 'exitFlare',
      sprite: 'spark',
      at: tExit,
      count: Math.round(sparks * 1.2 * fx.intensity),
      life: [0.18, 0.36],
      from: { shape: 'point', at: exitPos },
      dir: 0,
      spread: 0.72,
      speed: [1.4, 3.4],
      gravity: 4,
      drag: 2.8,
      size: [0.045, 0.085],
      aspect: [1.6, 2.8],
      rot: 'velocity',
      color: ['core', 'accent', 'secondary'],
      glow: 1,
    });
  }
  if (soft) {
    fx.light({
      name: 'exitFlare',
      at: tExit,
      dur: exitDur * 0.8,
      pos: exitPos,
      color: hot('exitFlare', 'core'),
      radius: 2.8 * exitR,
      intensity: (u) => 2 * env(u / 0.8),
    });
  }

  // 5. Dust motes drifting through the beam, picking up its light.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: Math.round(motes * fx.intensity),
    emit: 0.62 * dur,
    life: [0.3, 0.55],
    from: { shape: 'box', w: reach * 2, h: (rise + 0.25) * 2 },
    speed: [0.05, 0.35],
    drag: 0.8,
    size: [0.05, 0.11],
    sizeOver: fall(0.35),
    alphaOver: fade(0.18, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    wobble: { amp: 0.07, freq: 1.6 },
  });

  // Sounds: the beam launches, catches each mirror and pops out of the far port.
  fx.sound('sweep', { at: TRAVEL_START * dur, volume: 0.55 });
  fx.sound('sparkle', { at: tBend1, volume: 0.7, pitch: 1.05 });
  fx.sound('sparkle', { at: tBend2, volume: 0.75, pitch: 1.25 });
  fx.sound('pop', { at: tExit, volume: 0.6 });
}

export default defineEffect({
  id: 'beam.periscope-turn',
  title: 'Periscope turn',
  category: 'beam',
  use: 'Place the origin at the middle of a periscope when a light beam enters the top port, turns down at the first mirror, turns out at the second mirror and exits the other side.',
  find: {
    en: ['periscope light beam', 'beam bending through periscope', 'two mirror beam turn', 'light turning a corner in a tube'],
    zh: ['潜望镜光束转弯', '光束在潜望镜中拐弯', '光线经两面镜子反射', '潜望镜打光'],
  },
  events: ['ui.confirm', 'ui.ready', 'spawn'],
  timing: 'once',
  duration: D,
  extent: 3.5,
  extentMax: 4.4,
  kind: 'lightcast',
  objects: ['tube'],
  elemental: true,
  params: {
    reach: { default: 2.35, min: 1.4, max: 3.05, about: 'Length of the incoming and outgoing beam arms in units.' },
    rise: { default: 1.4, min: 1.0, max: 2.15, about: 'Half the height of the tube, from the centre to a mirror in units.' },
    beamWidth: { default: 0.19, min: 0.12, max: 0.28, about: 'Width of the hot beam core in units.' },
    glintSize: { default: 0.85, min: 0.5, max: 1.2, about: 'Size of the mirror glints and the exit flare.' },
    travel: { default: 0.46, min: 0.32, max: 0.58, about: 'Share of the play the pulse takes to run the whole path.' },
    linger: { default: 0.14, min: 0.05, max: 0.2, about: 'Share of the play the beam holds lit after leaving the tube.' },
    motes: { default: 22, min: 0, max: 40, about: 'Dust motes drifting in the beam; 0 for none.' },
    sparks: { default: 9, min: 0, max: 18, about: 'Sparks thrown at each mirror bounce; 0 for none.' },
  },
  variants: {
    signal: {
      about: 'A quick fine green pulse that snaps through the tube and dies away fast.',
      colors: ['#46ffb2', '#0a8f8c', '#eafff2'],
      params: { beamWidth: 0.13, glintSize: 0.62, travel: 0.32, linger: 0.05, motes: 10, sparks: 4 },
      speed: 1.15,
    },
    longShot: {
      about: 'A long tall gold periscope carrying a wide beam that lingers after it exits.',
      colors: ['#ffd166', '#e0661a', '#fff7cf'],
      params: { reach: 3.0, rise: 2.05, beamWidth: 0.24, glintSize: 1.05, travel: 0.56, linger: 0.2, motes: 30, sparks: 12 },
    },
    heavy: {
      about: 'A slow thick violet beam with big mirror flares and a crowd of flying sparks.',
      colors: ['#b98bff', '#5c2ecc', '#f3e9ff'],
      params: { beamWidth: 0.28, glintSize: 1.18, travel: 0.58, linger: 0.2, motes: 36, sparks: 18 },
      speed: 0.85,
    },
    clean: {
      about: 'A bare quick white-cyan line with the tube switched off and no dust or sparks.',
      colors: ['#9ff6ff', '#2a86c9', '#ffffff'],
      params: { beamWidth: 0.15, glintSize: 0.7, travel: 0.38, linger: 0.08, motes: 0, sparks: 0 },
      parts: { tube: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
