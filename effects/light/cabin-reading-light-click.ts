import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { armrestPool, cabinLamp, spotBeam } from '../../shapes/light-cabin-reading-light-click.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'beamWidth'
  | 'lensWarmth'
  | 'beamLength'
  | 'tilt'
  | 'poolSize'
  | 'lampScale'
  | 'edgeSoftness'
  | 'motes';

const UP = Math.PI / 2;
// 5/3 s = exact whole frames in stepped themes (25 at 15 fps toon, 20 at 12 fps pixel).
const DUR = 5 / 3;
const ROOM = 1.22;

function make(fx: Fx<Params>, calm: boolean): void {
  const beamW = fx.p.beamWidth;
  const warmth = fx.p.lensWarmth;
  const beamLen = fx.p.beamLength;
  const tilt = fx.p.tilt;
  const poolR = fx.p.poolSize;
  const lampR = fx.p.lampScale;
  const edgeSoft = fx.p.edgeSoftness;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Overhead reading lamp sits above and slightly offset by `tilt`, casting the cone down onto (0, 0).
  const lampX = -tilt * beamLen;
  const lampY = beamLen;
  const lampPos: Vec2 = [lampX, lampY];
  const beamMid: Vec2 = [lampX * 0.5, lampY * 0.5];
  const beamDist = Math.hypot(lampX, lampY);
  // Angle from vertical (+y) toward the landing pool at (0, 0).
  const beamRot = Math.atan2(lampX, lampY);

  // Switch-on snap -> steady warm hold -> crisp switch-off before DUR (zero ghosts).
  const onDur = 1.50;
  const switchEnv = (u: number): number => {
    if (u < 0.07) return 0.35 + 0.65 * ease.outCubic(u / 0.07);
    if (u < 0.85) return 1;
    const c = 1 - ease.in(clamp01((u - 0.85) / 0.13));
    return flat && c < 0.22 ? 0 : c;
  };
  // Filament warmth climbs smoothly over the first 45% so the narrow beam visibly softens as the lamp warms.
  const warmClimb = (u: number): number => 0.06 + 0.94 * ease.outCubic(clamp01(u / 0.45));

  // ---- 1. Pale illuminated landing oval on the armrest (`space: 'ground'` at origin).
  const poolQuad = poolR * (0.85 + 0.42 * beamW) * k;
  if (soft) {
    fx.shape(glow, {
      name: 'pool',
      at: 0.04,
      dur: 1.44,
      space: 'ground',
      size: [(u) => poolQuad * (1.15 + 0.2 * edgeSoft) * switchEnv(u), (u) => poolQuad * (0.85 + 0.15 * edgeSoft) * switchEnv(u)],
      color: 'accent',
      color2: 'primary',
      glow: 0.78,
      alpha: (u) => (0.28 + 0.2 * warmth) * warmClimb(u) * fade(0.06, 0.18)(u),
      p: { power: 1.6 },
    });
  }
  fx.shape(armrestPool, {
    name: 'pool',
    at: 0.03,
    dur: onDur,
    space: 'ground',
    size: (u) => poolQuad * switchEnv(u),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.68,
    alpha: flat ? 1 : fade(0.05, 0.14),
    p: {
      warmup: warmClimb,
      warmth,
      soft: edgeSoft,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Narrow volumetric spotlight cone shooting cleanly downward from the overhead lens to the armrest oval.
  const coneHalfH = (beamDist / 1.52) * 1.02;
  const coneHalfW = Math.max(0.55, poolQuad * 1.08) * (0.82 + 0.22 * edgeSoft);
  const beamDrop = (u: number): number => (u < 0.08 ? 0.2 + 0.8 * ease.outCubic(u / 0.08) : 1);
  fx.shape(spotBeam, {
    name: 'beam',
    at: 0.03,
    dur: onDur,
    pos: (u) => {
      const r = beamDrop(u);
      return [lampX + (beamMid[0] - lampX) * r, lampY + (beamMid[1] - lampY) * r];
    },
    rot: -beamRot,
    size: [(u) => coneHalfW * switchEnv(u), (u) => coneHalfH * beamDrop(u) * (switchEnv(u) > 0 ? 1 : 0)],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.72,
    alpha: flat ? 1 : fade(0.05, 0.14),
    p: {
      width: clamp01(0.32 + 0.36 * beamW) + 0.25,
      warmup: warmClimb,
      soft: edgeSoft,
      warmth,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Overhead cabin reading-lamp bezel and warm glowing glass lens.
  const lampQuad = lampR * 1.32 * k;
  if (soft) {
    fx.shape(glow, {
      name: 'lamp',
      at: 0.02,
      dur: 1.48,
      pos: lampPos,
      size: (u) => lampQuad * (1.25 + 0.3 * warmth) * switchEnv(u),
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => (0.32 + 0.22 * warmth) * warmClimb(u) * fade(0.05, 0.16)(u),
      p: { power: 1.7 },
    });
  }
  fx.shape(cabinLamp, {
    name: 'lamp',
    at: 0,
    dur: 1.54,
    pos: lampPos,
    size: (u) => lampQuad * switchEnv(u),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.78,
    alpha: flat ? 1 : fade(0.04, 0.14),
    p: {
      warmup: warmClimb,
      warmth,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Tactile switch-click rings around the overhead lamp lens on click-ON and click-OFF.
  const clicks: readonly { at: number; dur: number; peak: number }[] = [
    { at: 0.02, dur: 0.30, peak: lampR * 1.85 * k },
    { at: 1.24, dur: 0.28, peak: lampR * 1.55 * k },
  ];
  for (const ck of clicks) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'clickRing',
        at: ck.at,
        dur: ck.dur,
        pos: lampPos,
        size: ck.peak,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.28, 0.92, ease.outCubic),
          width: keys([0, 0.095 * chunk], [0.28, 0.08 * chunk], [0.88, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'clickRing',
        at: ck.at,
        dur: ck.dur,
        pos: lampPos,
        size: ck.peak * ROOM,
        color: 'accent',
        color2: 'core',
        glow: 0.9,
        alpha: keys([0, 0], [0.18, 0.85], [1, 0]),
        p: {
          radius: ramp(0.28 / ROOM, 0.92 / ROOM, ease.outCubic),
          width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 5. Cabin dust motes drifting lazily through the illuminated beam (real negative buoyancy gravity).
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes',
      at: 0.08,
      sprite: 'mote',
      count: fx.p.motes * fx.intensity,
      emit: 0.85,
      life: [0.34, 0.56],
      from: { shape: 'line', from: [lampX * 0.78, lampY * 0.78], to: [0, 0.1] },
      dir: UP,
      spread: 1.4,
      speed: [0.18, 0.52],
      gravity: -0.95,
      drag: 1.9,
      size: [0.06, 0.105],
      sizeOver: pix
        ? keys([0, 0.35], [0.2, 1], [0.74, 0.72], [1, 0])
        : keys([0, 0.25], [0.2, 1], [0.76, 0.7], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.14, 0.34),
      wobble: calm ? undefined : { amp: 0.14, freq: 1.3 },
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Warm lens glints drifting softly down along the cone (real downward gravity).
  fx.sprites({
    name: 'sparks',
    at: 0.06,
    sprite: 'spark',
    count: (6 + 4.5 * warmth) * fx.intensity,
    emit: 0.92,
    life: [0.24, 0.44],
    from: { shape: 'disc', r: lampR * 0.5, at: lampPos },
    dir: -UP + beamRot,
    spread: 0.55,
    speed: [0.6, 1.5],
    gravity: 1.5,
    drag: 2.0,
    size: [0.05, 0.08],
    aspect: [1.8, 3.0],
    sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.65], [1, 0]) : fall(0.28),
    alphaOver: pix ? undefined : fade(0.1, 0.34),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 7. Warm reading spotlight illumination landing on the armrest.
  fx.light({
    name: 'light',
    at: 0.03,
    dur: 1.48,
    pos: [0, 0.25],
    color: 'primary',
    intensity: (u) => (0.65 + 0.55 * warmth) * warmClimb(u) * fall(0.82)(u),
    radius: poolR * 2.2 + beamLen * 0.8,
  });

  fx.feel({ at: 0.03, shake: 0.03, zoom: 0.015 });
  fx.sound('pop', { at: 0.03, volume: 0.48, pitch: 1.35 });
  fx.sound('sparkle', { at: 0.16, volume: 0.3, pitch: 1.05 });
  fx.sound('pop', { at: 1.30, volume: 0.4, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.cabin-reading-light-click',
  title: 'Cabin Reading Light Click',
  category: 'light',
  kind: 'lightcast',
  objects: ['lamp'],
  source: 'cabin-reading-light-click/tiny-spotlight-beam-seat-twelve',
  use: 'An overhead cabin reading lamp clicks on, casting a narrow spotlight beam that softens as it warms onto a pale armrest oval before clicking cleanly off. Play it at the illuminated spot.',
  find: {
    en: [
      'reading light',
      'cabin lamp',
      'spotlight beam',
      'overhead lamp',
      'seat light',
      'lamp click',
      'armrest oval',
      'light cone',
      'task spotlight',
    ],
    zh: ['阅读灯', '机舱射灯', '聚光灯束', '开关咔哒', '微光光斑', '顶灯'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.4,
  center: [0, 1.0],
  // At max params (beamLength 3.1, tilt ±0.55, poolSize 1.65, beamWidth 1.85, lampScale 0.78), the overhead lamp and click
  // ring reach ~4.55 above origin (~3.55 above center [0, 1.0]) and ~3.1 horizontally; pool reaches -2.7 below origin.
  extentMax: 4.3,
  elemental: true,
  params: {
    beamWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.85,
      about: 'Width of the narrow spotlight cone and its illuminated landing oval.',
    },
    lensWarmth: {
      default: 0.8,
      min: 0.2,
      max: 1.4,
      about: 'Warmth and brightness of the lamp lens, central beam ray and armrest hotspot.',
    },
    beamLength: {
      default: 2.1,
      min: 1.2,
      max: 3.1,
      about: 'Height of the overhead reading lamp above the armrest landing spot, in units.',
    },
    tilt: {
      default: 0.24,
      min: -0.55,
      max: 0.55,
      about: 'Horizontal slant of the overhead lamp; negative shines from the right, 0 points straight down.',
    },
    poolSize: {
      default: 0.95,
      min: 0.5,
      max: 1.65,
      about: 'Radius of the pale oval pool of light resting on the armrest, in units.',
    },
    lampScale: {
      default: 0.46,
      min: 0.28,
      max: 0.78,
      about: 'Size of the overhead reading-lamp bezel and glass lens, in units.',
    },
    edgeSoftness: {
      default: 0.75,
      min: 0.15,
      max: 1.4,
      about: 'How broadly the outer cone edge and oval penumbra soften as the lamp warms.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Cabin dust motes drifting lazily through the illuminated spotlight cone; 0 for none.',
    },
  },
  variants: {
    warmHalogen: {
      about: 'A cozy amber-gold reading lamp: wide soft cone, warm halogen glow, generous motes and slower hold.',
      colors: ['#ffd470', '#8c4e18', '#fff4cc'],
      speed: 0.8,
      params: { lensWarmth: 1.3, beamWidth: 1.25, edgeSoftness: 1.25, motes: 22 },
    },
    coolLed: {
      about: 'A crisp icy-blue LED aircraft spotlight: narrow vertical beam, sharp edges and compact armrest oval.',
      colors: ['#a8f2ff', '#1e4e8c', '#54d4ff'],
      params: { beamWidth: 0.65, tilt: 0, edgeSoftness: 0.3, lensWarmth: 0.9, poolSize: 0.7 },
    },
    nightRed: {
      about: 'A dim crimson-amber cockpit map light angled from the right with compact reach and no floating motes.',
      colors: ['#ff5a4f', '#6b1414', '#ffb86b'],
      params: { tilt: -0.45, beamLength: 1.65, motes: 0, lensWarmth: 1.1 },
    },
    poolOnly: {
      about: 'A violet-magenta angled spotlight beam and wide glowing oval with the overhead lamp housing switched off.',
      colors: ['#c47aff', '#481b85', '#ff70c8'],
      params: { beamWidth: 1.45, poolSize: 1.35, tilt: 0.38 },
      parts: { lamp: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
