import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { dustBillowRing, tatamiMatWave } from '../../shapes/impact-takedown-dust-cloud.ts';

type Params =
  | 'waveWidth'
  | 'matGive'
  | 'fadeSpeed'
  | 'cloudRadius'
  | 'puffCount'
  | 'gritCount'
  | 'cloudLift'
  | 'arcWhip';

const UP = Math.PI / 2;
const DURATION = 1.15;

function make(fx: Fx<Params>, calm: boolean): void {
  const waveW = fx.p.waveWidth;
  const give = fx.p.matGive;
  const fadeSpd = fx.p.fadeSpeed;
  const R = fx.p.cloudRadius;
  const lift = fx.p.cloudLift;
  const whip = fx.p.arcWhip;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Higher fadeSpeed clears the mat wave and chalk haze noticeably sooner while keeping everything inside DURATION.
  const lifeScale = 1 / fadeSpd;
  const waveDur = Math.min(DURATION - 0.06, Math.max(0.42, 0.88 * lifeScale));
  const crownDur = Math.min(DURATION - 0.08, Math.max(0.38, 0.78 * lifeScale));
  const puffMaxLife = Math.min(DURATION - 0.14, Math.max(0.42, 0.86 * lifeScale));
  const gritMaxLife = Math.min(DURATION - 0.12, Math.max(0.4, 0.78 * lifeScale));

  // ---- 1. Padded Tatami Mat Dip & Traveling Rebound Wave (space: 'ground')
  const matQuad = R * 1.16;
  fx.shape(tatamiMatWave, {
    name: 'matWave',
    at: 0,
    dur: waveDur,
    space: 'ground',
    size: matQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.58,
    alpha: flat ? 1 : keys([0, 0.88], [0.1, 1], [0.68, 0.85], [1, 0]),
    p: {
      // Dip compresses immediately on landing, rebounds with a gentle damped bounce (calm holds a smooth recovery).
      dip: (u) => {
        const settle = 1 - ease.in(Math.min(1, u / 0.58));
        const bounce = calm ? 1 : 1 + 0.24 * Math.sin(u * Math.PI * 3.5) * Math.exp(-u * 3.0);
        return Math.max(0, give * 0.78 * settle * bounce);
      },
      dipR: (u) => (0.22 + 0.11 * Math.min(give, 1.8)) * (0.74 + 0.26 * ease.out(Math.min(1, u / 0.2))),
      waveR: ramp(0.18, 0.78, ease.outCubic),
      waveW: (u) => {
        const enter = 0.65 + 0.35 * ease.out(Math.min(1, u / 0.14));
        const dieOut = u > 0.42 ? 1 - ease.in(Math.min(1, (u - 0.42) / 0.48)) : 1;
        return Math.min(0.32, (waveW + 0.025 * (chunk - 1)) * enter * dieOut);
      },
      strength: (u) => (u < 0.08 ? 0.65 + 0.35 * ease.out(u / 0.08) : 1 - ease.in(Math.min(1, (u - 0.08) / 0.84))),
      weave: 6 + Math.round(give * 2),
    },
  });

  // ---- 2. Contact Thud Burst & Cushion Flash (0.00 -> 0.24 s)
  const burstCol = fx.recoloured('thudBurst', true) ? 'primary' : 'accent';
  if (soft) {
    fx.shape(glow, {
      name: 'thudBurst',
      at: 0,
      dur: Math.min(0.3, 0.26 * lifeScale),
      space: 'ground',
      size: R * (0.58 + 0.18 * give),
      color: burstCol,
      color2: 'core',
      glow: 0.95,
      alpha: keys([0, 0.9], [0.22, 0.75], [1, 0]),
      p: { power: 1.75 },
    });
  }
  fx.shape(burst, {
    name: 'thudBurst',
    at: 0,
    dur: 0.22,
    space: 'ground',
    size: (u) => R * (0.5 + 0.14 * give) * (u < 0.26 ? 0.48 + 0.52 * ease.outBack(u / 0.26) : 1 - ease.in((u - 0.26) / 0.74)),
    rot: calm ? 0.2 : ramp(0.15, 0.55, ease.out),
    color: burstCol,
    color2: 'core',
    glow: 0.85,
    alpha: flat ? 1 : fall(0.3, ease.out),
    p: {
      radius: 0.86,
      spikes: 9,
      sharp: 1.8,
      inner: 0.34,
      jitter: 0.32,
    },
  });

  // ---- 3. Sporting Throw Arc Whip (0.00 -> 0.28 s)
  // A dramatic curved over-the-hip throw semicircle snapping down into the mat dip.
  const arcSign = fx.rand.sign();
  const arcRadX = (0.68 + 0.44 * whip) * (0.78 + 0.22 * (R / 1.65));
  const arcRadY = (0.72 + 0.48 * whip) * (0.8 + 0.2 * lift);
  fx.ribbon({
    name: 'throwArc',
    at: 0,
    dur: 0.28,
    segments: 24,
    path: (s) => {
      // Sweeps in a crisp curved over-the-hip arc from upper-left/right over the crest straight down into (0, 0).
      const ang = (1 - s) * 2.25 - 0.15;
      const x = arcSign * (Math.cos(ang) * arcRadX - arcRadX * 0.32) * (1 - 0.65 * s * s);
      const y = Math.max(0, Math.sin(ang) * arcRadY * (1 - 0.12 * s));
      return [x, y];
    },
    head: (u) => ease.outExpo(Math.min(1, u / 0.35)),
    tail: (u) => (u < 0.18 ? 0 : ease.inOut((u - 0.18) / 0.82)),
    width: (u) => (0.2 + 0.16 * whip) * (u < 0.2 ? 0.6 + 0.4 * ease.out(u / 0.2) : 1 - ease.in((u - 0.2) / 0.8)),
    taper: (s) => Math.sin(s * Math.PI) ** 0.72,
    color: ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : fall(0.45, ease.out),
    glow: 0.85,
  });

  // ---- 4. Ground-Hugging Billowing Chalk Cloud Collar (space: 'ground', 0.02 -> ~0.80 s)
  // Lies on the mat surface and rolls outward as a plump scalloped dust torus right over the flexing foam.
  const crownSeed = fx.rand.next();
  fx.shape(dustBillowRing, {
    name: 'cloudCrown',
    at: 0.02,
    dur: crownDur,
    space: 'ground',
    pos: (u) => [0, 0.04 + 0.14 * lift * ease.outCubic(u)],
    size: R * 1.05,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.5,
    alpha: flat ? 1 : keys([0, 0.62], [0.14, 0.92], [0.62, 0.78], [1, 0]),
    p: {
      radius: ramp(0.22, 0.66, ease.outCubic),
      puff: (u) => {
        const swell = u < 0.2 ? 0.5 + 0.5 * ease.out(u / 0.2) : 1;
        const thin = u > 0.34 ? 1 - ease.in(Math.min(1, (u - 0.34) / 0.58)) : 1;
        return (0.28 + 0.08 * waveW + 0.04 * (chunk - 1)) * swell * thin;
      },
      lobes: 9,
      spin: calm ? 0 : ramp(0, 0.5, ease.out),
      seed: crownSeed,
    },
  });

  // ---- 5. Billowing Chalk Dust Puffs (sprites: 'puff')
  const puffCount = fx.p.puffCount * k;
  const softPuffBoost = 1 + 0.48 * fx.look.edge;
  const puffSizeCurve = pix
    ? keys([0, 0.5], [0.16, 1], [0.74, 0.88], [1, 0])
    : keys([0, 0.4], [0.18, 1], [0.7, 1.14], [1, 0.2]);
  const puffAlphaCurve = pix ? undefined : fade(0.06, 0.36);

  if (puffCount > 0) {
    // Rising dome of plump chalk puffs billowing upward from the takedown impact.
    fx.sprites({
      name: 'dustPuffs',
      sprite: 'puff',
      at: 0.01,
      count: puffCount,
      emit: 0.1,
      life: [puffMaxLife * 0.58, puffMaxLife],
      from: { shape: 'ring', r: R * 0.36, at: [0, 0.05] },
      dir: UP,
      spread: 2.35,
      speed: [R * 1.15 * (0.72 + 0.28 * lift), R * 2.05 * (0.72 + 0.28 * lift)],
      // Real gravity pulls the chalk billows back down toward the mat (gravity: 0 lets them rise much higher).
      gravity: 2.8 * (0.75 + 0.25 * fadeSpd),
      drag: 2.15,
      size: [(0.17 + 0.05 * (R / 1.65)) * softPuffBoost, (0.31 + 0.07 * (R / 1.65)) * softPuffBoost],
      sizeOver: puffSizeCurve,
      alpha: soft ? 0.88 : 1,
      alphaOver: puffAlphaCurve,
      rot: [-Math.PI, Math.PI],
      spin: calm ? [-0.35, 0.35] : [-1.8, 1.8],
      wobble: calm ? undefined : { amp: 0.06, freq: 1.4 },
      color: ['core', 'secondary', 'secondary'],
      glow: 0.48,
    });
  }

  // ---- 6. Kicked Chalk Clumps & Mat Grit (sprites: 'shard')
  const gritCount = fx.p.gritCount * k;
  if (gritCount > 0) {
    fx.sprites({
      name: 'chalkGrit',
      sprite: 'shard',
      at: 0,
      count: gritCount,
      emit: 0.08,
      life: [gritMaxLife * 0.55, gritMaxLife],
      from: { shape: 'ring', r: R * 0.3, at: [0, 0.03] },
      dir: UP,
      spread: 1.6,
      speed: [2.4 * lift + 0.5 * give, 4.3 * lift + 0.8 * give],
      gravity: 10.6,
      drag: 0.7,
      size: [0.068, 0.13],
      aspect: [1.1, 1.75],
      rot: [-Math.PI, Math.PI],
      spin: calm ? [-1.2, 1.2] : [-9, 9],
      sizeOver: pix ? keys([0, 0.6], [0.14, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.55], [0.14, 1], [0.78, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.05, 0.28),
      color: ['accent', 'secondary'],
      glow: 0.3,
    });
  }

  // ---- 7. Hall-Lamp Dust Bounce Light, Camera Feel, Signal & Timed Sounds
  fx.light({
    name: 'light',
    at: 0,
    dur: waveDur,
    pos: [0, 0.35],
    color: 'primary',
    intensity: keys([0, 1.5 * (0.7 + 0.3 * give)], [0.18, 0.95], [1, 0]),
    radius: R * 2.4,
  });

  fx.signal('impact', 0.02);
  fx.feel({ at: 0, shake: Math.min(0.65, 0.26 + 0.16 * give), hitstop: 36, zoom: 0.032 });

  fx.sound('heavy', { at: 0, pitch: Math.max(0.55, 0.94 - 0.14 * give), volume: 0.9 });
  fx.sound('whoosh', { at: 0.02, pitch: 0.82 + 0.12 * fadeSpd, volume: 0.6 });
}

export default defineEffect({
  id: 'impact.takedown-dust-cloud',
  title: 'Takedown Dust Cloud',
  category: 'impact',
  kind: 'deform',
  objects: [],
  source: 'takedown-dust-cloud/tatami-thud-wave',
  use: 'A heavy grappling takedown hits a padded mat: the foam dips and sends a soft rebound wave outward while chalk dust and grit billow up and settle.',
  find: {
    en: [
      'takedown dust cloud',
      'tatami thud',
      'mat wave',
      'grappling slam',
      'body slam dust',
      'chalk cloud',
      'landing dust',
      'foam mat rebound',
      'dojo impact',
    ],
    zh: ['摔投尘云', '榻榻米震波', '垫子冲击', '落地烟尘', '粉笔灰云', '重摔烟雾'],
  },
  events: ['land.heavy', 'hit.heavy', 'attack.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0.22],
  extentMax: 3.6,
  elemental: true,
  params: {
    waveWidth: {
      default: 0.16,
      min: 0.07,
      max: 0.28,
      about: 'Thickness of the soft foam wave crest traveling across the mat, as a share of the mat radius.',
    },
    matGive: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'How deeply the padded mat dips and rebounds under the takedown impact.',
    },
    fadeSpeed: {
      default: 1.0,
      min: 0.65,
      max: 1.65,
      about: 'How quickly the mat wave and chalk dust cloud thin out and settle: higher clears faster.',
    },
    cloudRadius: {
      default: 1.65,
      min: 0.95,
      max: 2.5,
      about: 'Reach of the mat rebound wave and billowing chalk dust ring, in units.',
    },
    puffCount: {
      default: 24,
      min: 0,
      max: 48,
      about: 'Billowing chalk dust puffs rising from the takedown rim; 0 for none.',
    },
    gritCount: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Chalk clumps and mat grit kicked up on impact before falling back down; 0 for none.',
    },
    cloudLift: {
      default: 1.0,
      min: 0.5,
      max: 1.65,
      about: 'How high the billowing dust puffs and kicked grit lift above the mat.',
    },
    arcWhip: {
      default: 1.0,
      min: 0.35,
      max: 1.5,
      about: 'Reach and boldness of the incoming sporting throw arc slapping into the mat.',
    },
  },
  variants: {
    heavySlam: {
      about: 'A heavy dojo slam with a deep mat dip, broad ochre foam wave and slow-settling chalk billows.',
      colors: ['#f2a649', '#b85b28', '#fff1cc'],
      speed: 0.82,
      params: { matGive: 1.75, waveWidth: 0.25, fadeSpeed: 0.72, cloudRadius: 2.25, puffCount: 40, gritCount: 34 },
    },
    chalkBurst: {
      about: 'A bright gymnasium talc cloud billowing high from a crisp mat ripple, with no throw arc ribbon.',
      colors: ['#8fd8ff', '#3a7bb8', '#ffffff'],
      params: { waveWidth: 0.09, cloudLift: 1.5, puffCount: 44, gritCount: 24, fadeSpeed: 0.8 },
      parts: { throwArc: { off: true } },
    },
    lightTrip: {
      about: 'A quick compact stumble onto the mat with a shallow dip, fast clearing fade and no flying grit.',
      speed: 1.35,
      params: { matGive: 0.55, cloudRadius: 1.05, fadeSpeed: 1.55, puffCount: 12, gritCount: 0 },
    },
    dojoGreen: {
      about: 'A woven emerald-and-gold tatami rebound with a wide mat swell and a bright golden throw whip.',
      colors: ['#32c87a', '#1b6e4a', '#ffe066'],
      params: { waveWidth: 0.24, matGive: 1.45, cloudRadius: 2.05, arcWhip: 1.4 },
      parts: { throwArc: { hue: 45 } },
    },
    screenwideRipple: {
      about: 'A pale blue cloud rolls across the screen in a low ripple and thins to a fine rim.',
      colors: ['#8ec5db', '#537ca1', '#dbf6ff'],
      scale: 1.24,
      speed: 0.8,
      glow: 0.38,
      params: { cloudRadius: 2.5, waveWidth: 0.09, matGive: 0.4, fadeSpeed: 0.85, cloudLift: 0.5, puffCount: 0, gritCount: 0 },
      parts: { throwArc: { off: true }, thudBurst: { off: true } },
    },
    clayRing: {
      about: 'A low earthy clay-arena slam throwing dense terracotta grit and puffs without the cartoon crown collar.',
      colors: ['#e0644a', '#7c2b26', '#ffd29e'],
      params: { cloudLift: 0.65, gritCount: 38, puffCount: 30, fadeSpeed: 1.15 },
      parts: { cloudCrown: { off: true } },
    },
    dartDent: {
      about: 'A small tight dent punched into the foam around a dart hit, with a narrow ripple and only a little kicked dust.',
      colors: ['#a8ecff', '#3d7f96', '#f6fdff'],
      speed: 1.1,
      params: { cloudRadius: 0.95, matGive: 0.85, waveWidth: 0.07, fadeSpeed: 1.45, cloudLift: 0.5, puffCount: 8, gritCount: 4, arcWhip: 0.35 },
      parts: { throwArc: { off: true }, cloudCrown: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
