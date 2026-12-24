import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { paperLantern } from '../../shapes/light-lantern-choir-harmony.ts';

type Params =
  | 'pairGap'
  | 'glowSwell'
  | 'answerDelay'
  | 'lanternSize'
  | 'swayArc'
  | 'ropeSag'
  | 'motes'
  | 'chimeSparks';

const UP = Math.PI / 2;
// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) for a stutter-free seamless loop.
const PERIOD = 2;
// Opening duration; standing looping layers take over seamlessly at OPEN.
const OPEN = 0.35;
// Release duration after stop(): final warm unison glow, then clean retraction with zero ghosts.
const RELEASE = 0.6;
const ROOM = 1.25;

/** Closing scale over release: gentle unison swell, then swift collapse to 0 well before the release ends. */
function lanternCloseSize(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.06 * ease.out(e / 0.12);
    if (e >= 0.58) return 0;
    const s = 1.06 * (1 - ease.in((e - 0.12) / 0.46));
    return flat && s < 0.28 ? 0 : s;
  };
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const gap = fx.p.pairGap;
  const swellAmt = fx.p.glowSwell;
  const delay = fx.p.answerDelay;
  const lanternR = fx.p.lanternSize;
  const sway = calm ? 0 : fx.p.swayArc;
  const sag = fx.p.ropeSag;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const softBoost = soft ? 1.4 : 1;

  const phase = fx.rand.next();
  const halfGap = gap * 0.5;
  const ropeSpan = halfGap + lanternR * 1.35;
  const ropeTopY = 0.66 + lanternR * 0.48;
  const ropeYAt = (x: number): number => {
    const t = Math.min(1, Math.abs(x) / Math.max(ropeSpan, 0.1));
    return ropeTopY - sag * (1 - t * t);
  };
  // Each lantern hangs cleanly from its top bail loop just below the draped festoon rope.
  const hookDrop = lanternR * 1.24;
  const leadAnchorY = ropeYAt(-halfGap) - hookDrop;
  const answerAnchorY = ropeYAt(halfGap) - hookDrop;

  // Live reactive chord strength driven by the game via handle.set('chord', value), defaulting to 1.
  const chordInput = (): number => Math.max(0.25, Math.min(2, fx.input('chord', 1)));

  // Seamless periodic call-and-answer swell envelopes (0..1.6): lead lantern swells first, answer lantern follows by `delay`.
  const leadPulse = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * u);
  const answerPulse = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * (u - delay));
  const leadSwell = (u: number): number => (0.22 + 0.85 * leadPulse(u)) * swellAmt * chordInput();
  const answerSwell = (u: number): number => (0.22 + 0.85 * answerPulse(u)) * swellAmt * chordInput();

  // Gentle wind pendulum motion (exact 1 cycle per PERIOD = 2 s so the loop closes seamlessly).
  const leadPos = (u: number): Vec2 => [
    -halfGap + sway * Math.sin(TAU * (u + phase)),
    leadAnchorY + 0.04 * sway * Math.cos(TAU * (u + phase)),
  ];
  const answerPos = (u: number): Vec2 => [
    halfGap + sway * Math.sin(TAU * (u + phase - 0.18)),
    answerAnchorY + 0.04 * sway * Math.cos(TAU * (u + phase - 0.18)),
  ];
  const leadRot = (u: number): number => -sway * 0.55 * Math.sin(TAU * (u + phase));
  const answerRot = (u: number): number => -sway * 0.55 * Math.sin(TAU * (u + phase - 0.18));

  const lanternQuad = lanternR / 0.48;
  const closeSize = lanternCloseSize(flat);
  const ropeCloseSize = (e: number): number => (e >= 0.44 ? 0 : closeSize(e));
  const closeRibbonAlpha = flat ? keys([0, 1], [0.4, 1], [0.44, 0]) : keys([0, 1], [0.42, 1], [0.5, 0]);
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const ropeWidth = 0.085 * Math.sqrt(chunk);

  // ---- Opening (0 .. OPEN): festoon rope drapes across the square and both paper lanterns rise into view.
  const introScale = (u: number): number => 0.4 + 0.6 * ease.outCubic(u);
  fx.ribbon({
    name: 'rope',
    loop: false,
    dur: OPEN,
    path: (s) => {
      const x = (s * 2 - 1) * ropeSpan;
      return [x, ropeYAt(x)];
    },
    head: ramp(0.75, 1, ease.outCubic),
    tail: ramp(0.25, 0, ease.outCubic),
    width: ropeWidth,
    taper: (s) => 0.7 + 0.3 * Math.sin(s * Math.PI),
    color: ['accent', 'secondary', 'accent'],
    glow: soft ? 0.48 : 0,
    segments: 20,
  });
  fx.shape(paperLantern, {
    name: 'leadLantern',
    loop: false,
    dur: OPEN,
    pos: leadPos(0),
    rot: leadRot(0),
    size: (u) => lanternQuad * introScale(u),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { rx: 0.48, ry: 0.52, swell: ramp(0.2, leadSwell(0), ease.out), solid: flat ? 1 : 0 },
  });
  fx.shape(paperLantern, {
    name: 'answerLantern',
    loop: false,
    dur: OPEN,
    pos: answerPos(0),
    rot: answerRot(0),
    size: (u) => lanternQuad * introScale(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { rx: 0.48, ry: 0.52, swell: ramp(0.2, answerSwell(0), ease.out), solid: flat ? 1 : 0 },
  });

  // ---- Standing hold (at: OPEN, seamless PERIOD loop): festoon rope, harmonic tether, twin answering lanterns.
  fx.ribbon({
    name: 'rope',
    at: OPEN,
    path: (s, u) => {
      const x = (s * 2 - 1) * ropeSpan;
      const breeze = sway * 0.14 * Math.sin(TAU * (u + phase)) * Math.sin(s * Math.PI);
      return [x, ropeYAt(x) + breeze];
    },
    width: ropeWidth,
    taper: (s) => 0.7 + 0.3 * Math.sin(s * Math.PI),
    color: ['accent', 'secondary', 'accent'],
    glow: soft ? 0.48 : 0,
    segments: 20,
    close: { size: ropeCloseSize, alpha: closeRibbonAlpha },
  });

  // Delicate luminous harmony tether arching softly between the two lanterns as they trade chords.
  fx.ribbon({
    name: 'chimeRings',
    at: OPEN,
    path: (s, u) => {
      const a = leadPos(u);
      const b = answerPos(u);
      const x = a[0] + (b[0] - a[0]) * s;
      const arch = (0.18 + 0.12 * Math.sin(TAU * (u - delay * 0.5))) * Math.sin(s * Math.PI);
      const y = a[1] + (b[1] - a[1]) * s + arch;
      return [x, y];
    },
    width: (u) => {
      const harmony = Math.min(leadPulse(u), answerPulse(u));
      const w = (0.04 + 0.075 * harmony * swellAmt) * Math.sqrt(chunk);
      return flat && w < 0.035 ? 0 : w;
    },
    taper: (s) => Math.sin(s * Math.PI) ** 0.7,
    color: ['primary', 'accent', 'secondary'],
    alpha: flat ? 1 : (u) => 0.4 + 0.52 * Math.min(leadPulse(u), answerPulse(u)),
    glow: soft ? 0.95 : 0,
    segments: 18,
    close: { size: ropeCloseSize, alpha: closeRibbonAlpha },
  });

  // Twin staggered chime halo rings expanding from the lead lantern and answering lantern in turn.
  const chimeWave = (u: number, offset: number): number => {
    const w = (u - offset + 1) % 1;
    return w;
  };
  if (flat) {
    fx.shape(solidRing, {
      name: 'chimeRings',
      at: OPEN,
      pos: leadPos,
      size: lanternR * 1.95,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: (u) => 0.32 + 0.62 * ease.out(Math.min(1, chimeWave(u, 0) / 0.55)),
        width: (u) => {
          const w = chimeWave(u, 0);
          if (w > 0.55) return 0;
          return 0.09 * chunk * (1 - w / 0.55);
        },
      },
      close: { size: closeSize },
    });
    fx.shape(solidRing, {
      name: 'chimeRings',
      at: OPEN,
      pos: answerPos,
      size: lanternR * 1.95,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: (u) => 0.32 + 0.62 * ease.out(Math.min(1, chimeWave(u, delay) / 0.55)),
        width: (u) => {
          const w = chimeWave(u, delay);
          if (w > 0.55) return 0;
          return 0.09 * chunk * (1 - w / 0.55);
        },
      },
      close: { size: closeSize },
    });
  } else {
    fx.shape(ring, {
      name: 'chimeRings',
      at: OPEN,
      pos: leadPos,
      size: lanternR * 1.9 * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: (u) => {
        const w = chimeWave(u, 0);
        if (w > 0.62) return 0;
        return 0.8 * bump(0.22)(w / 0.62);
      },
      p: {
        radius: (u) => (0.3 + 0.62 * ease.out(Math.min(1, chimeWave(u, 0) / 0.62))) / ROOM,
        width: 0.08 / ROOM,
        bloom: 0.78,
      },
      close: { size: closeSize },
    });
    fx.shape(ring, {
      name: 'chimeRings',
      at: OPEN,
      pos: answerPos,
      size: lanternR * 1.9 * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: (u) => {
        const w = chimeWave(u, delay);
        if (w > 0.62) return 0;
        return 0.8 * bump(0.22)(w / 0.62);
      },
      p: {
        radius: (u) => (0.3 + 0.62 * ease.out(Math.min(1, chimeWave(u, delay) / 0.62))) / ROOM,
        width: 0.08 / ROOM,
        bloom: 0.78,
      },
      close: { size: closeSize },
    });
  }

  // Twin hanging paper lanterns brightening in call-and-answer harmony.
  fx.shape(paperLantern, {
    name: 'leadLantern',
    at: OPEN,
    pos: leadPos,
    rot: leadRot,
    size: (u) => lanternQuad * (0.97 + 0.05 * leadPulse(u)),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { rx: 0.48, ry: 0.52, swell: leadSwell, solid: flat ? 1 : 0 },
    close: { size: closeSize, p: { swell: keys([0, 1], [0.16, 1.5], [0.64, 0]) } },
  });
  fx.shape(paperLantern, {
    name: 'answerLantern',
    at: OPEN,
    pos: answerPos,
    rot: answerRot,
    size: (u) => lanternQuad * (0.97 + 0.05 * answerPulse(u)),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { rx: 0.48, ry: 0.52, swell: answerSwell, solid: flat ? 1 : 0 },
    close: { size: closeSize, p: { swell: keys([0, 1], [0.16, 1.5], [0.64, 0]) } },
  });

  // Warm buoyant lantern motes rising visibly upward above both hanging lanterns (negative gravity = buoyancy).
  if (fx.p.motes > 0) {
    const liftMult = calm ? 0.45 : 1;
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: fx.p.motes * n,
      life: [0.55, 1],
      from: { shape: 'line', from: [-halfGap, leadAnchorY + lanternR * 0.4], to: [halfGap, answerAnchorY + lanternR * 0.4] },
      dir: UP,
      spread: 0.6,
      speed: [0.38 * liftMult, 0.9 * liftMult],
      gravity: -2.05 * liftMult,
      drag: 0.7,
      size: [0.075 * softBoost, 0.13 * softBoost],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.3], [0.22, 1], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      wobble: calm ? undefined : { amp: 0.1, freq: 2.2 },
      color: ['accent', 'primary', 'secondary'],
      glow: 0.95,
      close: shrinkOut,
    });
  }

  // Chime twinkle flares and falling harmonic chord-dust specks (positive gravity).
  if (fx.p.chimeSparks > 0) {
    fx.sprites({
      name: 'sparks',
      sprite: 'flare',
      rate: fx.p.chimeSparks * 0.55 * n,
      life: [0.26, 0.5],
      from: { shape: 'box', w: gap + lanternR * 1.1, h: lanternR * 1.2, at: [0, (leadAnchorY + answerAnchorY) * 0.5] },
      speed: [0.08, 0.26],
      drag: 3,
      size: [0.095 * softBoost, 0.165 * softBoost],
      sizeOver: bump(0.3),
      alphaOver: pix ? undefined : bump(0.3),
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['accent', 'core', 'accent'],
      glow: 1,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: fx.p.chimeSparks * 0.5 * n,
      life: [0.28, 0.5],
      from: { shape: 'line', from: [-halfGap, leadAnchorY - lanternR * 0.6], to: [halfGap, answerAnchorY - lanternR * 0.6] },
      dir: -UP,
      spread: 1.1,
      speed: [calm ? 0.18 : 0.35, calm ? 0.42 : 0.85],
      gravity: 1.9,
      drag: 1.3,
      size: [0.055 * softBoost, 0.088 * softBoost],
      aspect: [1.5, 2.5],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: ['accent', 'secondary', 'primary'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // Warm alternating harbour lantern point lights following the live call-and-answer chord swell.
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [-halfGap, leadAnchorY],
    color: 'primary',
    intensity: (u) => (0.35 + 0.55 * leadPulse(u)) * swellAmt * chordInput(),
    radius: (gap + lanternR) * 1.8,
    close: { alpha: keys([0, 1], [0.16, 1.3], [0.68, 0]) },
  });
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [halfGap, answerAnchorY],
    color: 'secondary',
    intensity: (u) => (0.35 + 0.55 * answerPulse(u)) * swellAmt * chordInput(),
    radius: (gap + lanternR) * 1.8,
    close: { alpha: keys([0, 1], [0.16, 1.3], [0.68, 0]) },
  });

  // ---- Ending (when: 'stop'): warm unison chime shimmer centered between the twin lanterns, then clean quiet dark.
  const midY = (leadAnchorY + answerAnchorY) * 0.5;
  if (flat) {
    fx.shape(solidRing, {
      name: 'chimeRings',
      when: 'stop',
      dur: 0.28,
      pos: [0, midY],
      size: halfGap + lanternR * 1.1,
      color: 'core',
      color2: 'accent',
      glow: 0,
      p: { radius: ramp(0.28, 0.94, ease.outCubic), width: ramp(0.11 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'chimeRings',
      when: 'stop',
      dur: 0.32,
      pos: [0, midY],
      size: (halfGap + lanternR) * ROOM,
      color: 'core',
      color2: 'accent',
      glow: 1,
      alpha: keys([0, 0.2], [0.22, 0.92], [1, 0]),
      p: { radius: ramp(0.25 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.1 / ROOM, 0.025 / ROOM, ease.out) },
    });
    fx.shape(glow, {
      name: 'chimeRings',
      when: 'stop',
      at: 0.03,
      dur: 0.28,
      pos: [0, midY],
      size: (halfGap + lanternR) * 0.95,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.58 * bump(0.28)(u),
      p: { power: 1.5 },
    });
  }

  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(5, fx.p.motes * 0.45) * k,
      emit: 0.08,
      life: [0.18, 0.3],
      from: { shape: 'line', from: [-halfGap, leadAnchorY], to: [halfGap, answerAnchorY] },
      dir: UP,
      spread: 0.7,
      speed: [0.6, 1.4],
      gravity: -2.0,
      drag: 1.0,
      size: [0.062 * softBoost, 0.105 * softBoost],
      sizeOver: keys([0, 1], [0.6, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
    });
  }

  // Gentle harmonic chime & warm choir tone.
  fx.sound('sparkle', { volume: 0.45, pitch: 1.05 });
  fx.sound('heal', { loop: true, volume: 0.26, pitch: 1.15 });
  fx.sound('coin', { when: 'stop', volume: 0.48, pitch: 1.25 });
  fx.sound('sparkle', { when: 'stop', at: 0.05, volume: 0.38, pitch: 1.4 });
}

export default defineEffect({
  id: 'light.lantern-choir-harmony',
  title: 'Lantern Choir Harmony',
  category: 'light',
  kind: 'glow',
  objects: ['rope', 'leadLantern', 'answerLantern'],
  source: 'lantern-choir-harmony/morrowmere-twin-lantern-chime',
  use: 'Twin ribbed paper lanterns hang side by side on a festoon rope, brightening in warm call-and-answer swells with harmonic chime rings as a live chord is held.',
  find: {
    en: [
      'lantern choir harmony',
      'paper lanterns',
      'twin lantern chime',
      'festival lanterns',
      'harmonic glow',
      'hanging lanterns',
      'chord swell',
      'lantern rope',
      'call and answer light',
    ],
    zh: ['灯笼合唱和声', '双灯笼鸣响', '纸灯笼暖光', '节庆悬灯', '和声光晕呼应', '灯串摇曳'],
  },
  events: ['ambient.fireflies', 'buff.luck'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.6,
  center: [0, 0.2],
  extentMax: 4.0,
  elemental: true,
  params: {
    pairGap: {
      default: 1.62,
      min: 1.0,
      max: 2.3,
      about: 'Horizontal distance between the twin hanging paper lanterns on the rope, in units.',
    },
    glowSwell: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Depth of the warm candle brightness swell as each lantern answers the chord.',
    },
    answerDelay: {
      default: 0.35,
      min: 0.1,
      max: 0.5,
      about: 'Phase lag between the first lantern brightening and the second answering, as a share of the 2 s cycle.',
    },
    lanternSize: {
      default: 0.58,
      min: 0.38,
      max: 0.88,
      about: 'Radius of each ribbed festival paper lantern hanging from the festoon rope, in units.',
    },
    swayArc: {
      default: 0.14,
      min: 0,
      max: 0.32,
      about: 'Gentle wind-driven pendulum sway amplitude of the twin lanterns; 0 holds them still.',
    },
    ropeSag: {
      default: 0.32,
      min: 0.12,
      max: 0.62,
      about: 'How deeply the festoon rope drapes between the two hanging lanterns, in units.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Warm buoyant candle motes lifting upward from the twin lanterns per second; 0 for none.',
    },
    chimeSparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Chime twinkle flares and falling harmonic dust sparks per second; 0 for none.',
    },
  },
  variants: {
    harbourAmber: {
      about: 'Warm honey-gold and sunset-amber festival lanterns answering across a wide harbour rope with drifting motes.',
      colors: ['#ffd25a', '#ff7b3b', '#e6a863'],
      params: { pairGap: 1.95, glowSwell: 1.5, motes: 26, chimeSparks: 18 },
    },
    twilightThird: {
      about: 'Cool cyan-and-violet evening harmony lanterns swaying slowly with deep rope sag and indigo chime glints.',
      colors: ['#6ee7ff', '#c97dff', '#5c8aff'],
      params: { ropeSag: 0.52, swayArc: 0.26, answerDelay: 0.5, glowSwell: 1.35 },
      speed: 0.75,
    },
    unisonBell: {
      about: 'Close-hung ivory and rose lanterns pulsing nearly together in bright unison with crystal-blue chime stars.',
      colors: ['#fff0b8', '#ff6ea8', '#7ce8ff'],
      params: { pairGap: 1.15, answerDelay: 0.12, lanternSize: 0.76, chimeSparks: 26 },
    },
    stillVigil: {
      about: 'Compact, motionless paper lanterns holding a quiet warm glow with no rising motes or chime rings.',
      params: { lanternSize: 0.48, swayArc: 0, glowSwell: 0.5, motes: 0, chimeSparks: 4 },
      parts: { motes: { off: true }, chimeRings: { off: true } },
      volume: 0.5,
    },
    curtainLampPulse: {
      about: 'Single warm amber-and-cream hanging lamp swaying in a draught with a rhythmic breathing glow along a taut cord.',
      colors: ['#ffbe5c', '#e88b48', '#fff0c2'],
      params: { pairGap: 1.0, glowSwell: 1.85, lanternSize: 0.62, swayArc: 0.32, ropeSag: 0.14, motes: 6, chimeSparks: 0 },
      parts: {
        answerLantern: { off: true },
        chimeRings: { off: true },
        sparks: { off: true },
        leadLantern: { offset: [0.5, -0.06], stretch: [0.85, 1.05] },
        rope: { colors: ['#c8a67d', '#8c6a4a'] },
      },
      speed: 0.85,
      glow: 0.95,
    },
    ropeMarkers: {
      about: 'Taut guide rope fitted with compact high-visibility orange and cyan markers that brighten cleanly in sequence.',
      colors: ['#ff5a36', '#38e8ff', '#ffe95c'],
      params: { pairGap: 2.15, glowSwell: 1.85, answerDelay: 0.45, lanternSize: 0.38, swayArc: 0.04, ropeSag: 0.12, motes: 0, chimeSparks: 0 },
      parts: {
        chimeRings: { off: true },
        motes: { off: true },
        sparks: { off: true },
        rope: { size: 1.45, colors: ['#dce8f5', '#8fb3d9'] },
        leadLantern: { size: 0.62, offset: [0, 0.4] },
        answerLantern: { size: 0.62, offset: [0, 0.4] },
      },
      speed: 1.25,
      glow: 1.2,
    },
    drumBeatFlash: {
      about: 'Fiery crimson-and-gold lanterns flashing bright together in a fast steady drum-beat rhythm with snappy chime rings.',
      colors: ['#ff3b30', '#ffc145', '#ffe6b0'],
      params: { glowSwell: 1.85, answerDelay: 0.1, lanternSize: 0.64, swayArc: 0.05, motes: 6, chimeSparks: 8, pairGap: 1.55 },
      speed: 2.8,
      glow: 1.15,
    },
    rattleBeat: {
      about: 'Tightly strung amber-and-rose string lights shaking hard on every rapid beat, rattling wide on a taut cord with bright scattered sparks.',
      colors: ['#ffe08a', '#ff4d6d', '#a8f0ff'],
      params: { pairGap: 2.0, glowSwell: 1.85, answerDelay: 0.18, lanternSize: 0.56, swayArc: 0.32, ropeSag: 0.18, motes: 8, chimeSparks: 26 },
      parts: {
        rope: { colors: ['#c8a67d', '#8c6a4a'] },
        answerLantern: { offset: [0.02, 0.03], stretch: [0.94, 1.06] },
        leadLantern: { offset: [-0.02, 0.03], stretch: [0.94, 1.06] },
      },
      speed: 3.3,
      glow: 1.05,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
