import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { headlightBeam, headlightCreature, headlightEyes, headlightShadow } from '../../shapes/headlight-creature-dart.ts';

type Dial = 'dart' | 'leap' | 'size' | 'reach' | 'spread' | 'spacing' | 'crouch' | 'motes' | 'dust' | 'grit';
type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

const DUR = 2.6;
const LAMP_X = -1.7;
const X0 = 0;

export default defineEffect({
  id: 'ambient.headlight-creature-dart',
  title: 'Creature darting out of headlights',
  category: 'ambient',
  use: 'Play at the centre of a night road lit by twin headlights from the left; a creature held in the beam blinks, then bolts sideways out of the light.',
  find: {
    en: ['creature darting out of headlights', 'animal bolts out of headlights', 'eyes in the headlight beam', 'roadside creature dashes away', 'startled animal in car lights'],
    zh: ['车灯下窜出的生物', '动物冲进车灯', '车灯里的眼睛', '夜路野兽窜出', '车灯惊兽'],
  },
  events: ['spawn.enemy'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  extentMax: 3.3,
  center: [0.4, 0.35],
  kind: 'figure',
  objects: [],
  params: {
    dart: { default: 1.9, min: 1.5, max: 2.7, about: 'How far sideways the creature bolts out of the beam.' },
    leap: { default: 0.5, min: 0.3, max: 0.8, about: 'Height of the creature’s bounding hop.' },
    size: { default: 0.74, min: 0.55, max: 0.95, about: 'Height and length of the creature silhouette.' },
    reach: { default: 3, min: 2.4, max: 3.7, about: 'How far the headlight beams project from the lamps.' },
    spread: { default: 0.85, min: 0.58, max: 1.15, about: 'Half-width of the lit patch at the far end of the beams.' },
    spacing: { default: 0.62, min: 0.42, max: 0.9, about: 'Distance between the two headlamps across the road.' },
    crouch: { default: 0.55, min: 0.35, max: 0.85, about: 'Seconds the creature waits in the beam before it bolts.' },
    motes: { default: 60, min: 20, max: 110, about: 'Dust motes hanging in the headlight beams.' },
    dust: { default: 20, min: 8, max: 40, about: 'Dust grains thrown up by each bound.' },
    grit: { default: 9, min: 3, max: 18, about: 'Pebbles kicked up by each paw strike.' },
  },
  variants: {
    quick: {
      about: 'A startled creature bolts almost at once, low and far, with a thin dust wake.',
      params: { crouch: 0.35, dart: 2.55, leap: 0.42, dust: 12, motes: 36, grit: 6 },
    },
    heavy: {
      about: 'A big, heavy creature bounds out slowly beside a wide low spray of grit.',
      speed: 0.88,
      params: { size: 0.92, leap: 0.36, dart: 1.8, crouch: 0.74, dust: 34, grit: 16, motes: 74 },
    },
    cold: {
      about: 'Cold blue high beams light a pale, wide pool with sparse dust.',
      colors: ['#9fd8ff', '#3b5f96', '#dff4ff', '#ffffff'],
      params: { reach: 3.5, spread: 1.04, spacing: 0.82, motes: 40, dust: 16 },
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});

function scene(fx: Fx, calm: boolean) {
  const { dart, leap, size: sc, reach, spread, spacing, crouch, motes, dust, grit } = fx.p as Record<Dial, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const T = crouch;
  const DD = 0.72 + 0.16 * dart;
  const hopScale = calm ? 0.32 : 1;
  const gait0 = fx.rand.range(-0.35, 0.35);
  const beamPhase = fx.rand.range(0, 6.28);
  const jit1 = fx.rand.range(-0.022, 0.022);
  const jit2 = fx.rand.range(-0.022, 0.022);
  const B1 = T * 0.44 + jit1;
  const B2 = T * 0.76 + jit2;

  const du = (u: number) => clamp01((u * DUR - T) / DD);
  const xAt = (u: number) => X0 + dart * (1 - Math.pow(1 - du(u), 1.6));
  const hop = (u: number) => {
    const d0 = du(u);
    if (calm) return Math.sin(Math.PI * d0) ** 0.9;
    return Math.abs(Math.sin(Math.PI * d0 * 2)) ** 0.85 * (0.62 + 0.38 * (1 - d0));
  };
  const stretch = (u: number) => {
    const d0 = du(u);
    if (u * DUR < T) return 0.04 + 0.03 * Math.sin(u * DUR * 5.5);
    if (calm) return 0.2 + 0.35 * Math.sin(Math.PI * d0);
    return 0.08 + 0.92 * Math.pow(Math.abs(Math.sin(Math.PI * d0 * 2)), 0.8);
  };
  const phase = (u: number) => gait0 + du(u) * Math.PI * (calm ? 1.3 : 3.7);
  const tailPose = (u: number) => {
    if (u * DUR < T) return 0.12 + 0.08 * Math.sin(u * DUR * 4.4 + 0.8);
    const d0 = du(u);
    return 0.15 + 0.75 * Math.sin(Math.PI * Math.min(1, d0 * 1.2)) + 0.22 * Math.sin(d0 * 7);
  };
  const rotOf = (u: number) => 0.14 * hop(u) * hopScale;
  const bodyPos = (u: number): [number, number] => [xAt(u), 0.86 * sc + leap * hop(u) * hopScale];
  const breathing = (u: number) => 1 + 0.03 * Math.sin(u * DUR * 4);
  // The head sits in the silhouette at mix((0.54, 0.26), (0.63, 0.46), stretch); the eyes are just forward of it.
  const eyePos = (u: number): [number, number] => {
    const st = stretch(u);
    const uvx = 0.54 + 0.09 * st + 0.085;
    const uvy = 0.26 + 0.2 * st + 0.035;
    const r = rotOf(u);
    const c = Math.cos(r), s = Math.sin(r);
    const [bx, by] = bodyPos(u);
    const sz = sc * breathing(u);
    return [bx + sz * (c * uvx - s * uvy), by + sz * (s * uvx + c * uvy)];
  };
  const blink = (t: number, c: number) => {
    const q = Math.min(1, Math.abs(t - c) / 0.075);
    return 0.07 + 0.93 * q * q * (3 - 2 * q);
  };
  const beamPower = (u: number) => {
    const t = u * DUR;
    return ease.smooth(clamp01(t / 0.18)) * (1 - ease.smooth(clamp01((t - (DUR - 0.55)) / 0.5)));
  };
  const creatureAlpha = (u: number) => {
    const t = u * DUR;
    const inA = ease.smooth(clamp01(t / 0.22));
    return inA * (1 - ease.smooth(clamp01((du(u) - 0.4) / 0.34)));
  };
  const eyeAlpha = (u: number) => {
    const t = u * DUR;
    const inA = ease.smooth(clamp01((t - 0.06) / 0.16));
    return inA * (1 - ease.smooth(clamp01((du(u) - 0.82) / 0.16)));
  };
  const shadowAlpha = (u: number) => {
    const t = u * DUR;
    const inA = ease.smooth(clamp01(t / 0.2));
    return 0.8 * inA * (1 - ease.smooth(clamp01((du(u) - 0.36) / 0.28)));
  };

  // --- Headlights lying on the road: two cones from the lamps at the left, toeing in across the lit pool.
  for (const side of [-1, 1] as const) {
    const yLamp = side * spacing * 0.5;
    const yFar = side * spacing * 0.3;
    const dy = yFar - yLamp;
    const ang = Math.atan2(dy, reach);
    const lens = Math.hypot(reach, dy) / 2 + 0.05;
    fx.shape(headlightBeam, {
      name: 'beams', space: 'ground', dur: DUR,
      pos: [LAMP_X + reach / 2, (yLamp + yFar) / 2],
      rot: ang,
      size: [lens, spread / 0.95 + 0.05],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0.22 : 0.6,
      alpha: u => beamPower(u),
      p: { mouth: 0.085, phase: beamPhase + side * 0.7 },
    });
  }
  fx.light({ name: 'beams', dur: DUR, color: 'primary', radius: reach * 0.85, intensity: u => 0.85 * beamPower(u) });

  // --- The creature in the beam, crouched, then stretched out bounding to the right.
  fx.shape(headlightCreature, {
    name: 'creature', dur: DUR,
    pos: bodyPos,
    rot: rotOf,
    size: u => sc * breathing(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    alpha: creatureAlpha,
    p: { stretch, phase, tail: tailPose },
  });

  // --- Its eyes: lit in the dark, blinking twice before the dash, the last thing seen in the dark.
  fx.shape(headlightEyes, {
    name: 'eyes', dur: DUR,
    pos: eyePos,
    rot: rotOf,
    size: [u => 0.26 * sc * breathing(u), u => 0.32 * sc * breathing(u)],
    color: 'core', color2: 'accent',
    glow: 1,
    alpha: eyeAlpha,
    p: { open: u => blink(u * DUR, B1) * blink(u * DUR, B2) },
  });

  // --- The creature's dark cast shadow running on the road.
  const shadowStretch = (u: number) => 1 + 0.4 * stretch(u);
  fx.shape(headlightShadow, {
    name: 'shadow', space: 'ground', dur: DUR,
    pos: u => [xAt(u) + 0.12 * sc + 0.3 * sc * stretch(u), 0],
    size: [u => 0.94 * sc * shadowStretch(u), u => 0.36 * sc / Math.sqrt(shadowStretch(u))],
    color: 'dark', color2: 'secondary',
    glow: 0,
    alpha: shadowAlpha,
    p: { stretch },
  });

  // --- Dust hanging in the beams: a shallow 3D volume over the lit road, carried on in the air.
  fx.field({
    name: 'motes', space: 'ground', sprite: 'mote', dur: DUR,
    count: Math.max(3, Math.round(motes * fx.intensity)),
    emit: 0.22, life: [1.3, 1.95],
    from3d: { shape: 'box', at: [LAMP_X + reach * 0.5, 0, 0.36], w: reach * 0.8, h: 1.3, d: 0.62 },
    dir: 0.15, spread: 2.6, tilt: 0.05, speed: [0.02, 0.16], drag: 1.4, dragZ: 1.1, gravityZ: -0.02,
    flow: { strength: 0.12, scale: 0.35, scroll: 0.7, z: 0.1 },
    size: [0.024, 0.052],
    sizeOver: keys([0, 0], [0.15, 1], [0.8, 0.9], [1, 0]),
    alphaOver: fade(0.12, 0.35),
    color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // --- Road dust kicked up in 3D by the push-off and the first landing.
  const kickDust = (atT: number, bx: number, power: number) => {
    fx.field({
      name: 'dust', space: 'ground', sprite: 'mote', at: atT, dur: 1.05,
      count: Math.max(2, Math.round(dust * fx.intensity * power * (calm ? 0.5 : 1))),
      life: [0.6, 1], emit: 0.05,
      from3d: { shape: 'sphere', at: [bx, 0, 0.06 + 0.06 * sc], r: 0.07 * sc + 0.03 },
      dir: 0.1, spread: 2.2, tilt: 0.55, speed: [0.32 * power, 1.35 * power], drag: 2.3, dragZ: 1.9, gravityZ: -1.05,
      flow: { strength: 0.32, scale: 0.42, scroll: 1.1, z: 0.1 },
      size: [0.05, 0.11],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.7, 0.92], [1, 0]),
      alphaOver: fade(0.08, 0.42),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.6,
    });
  };
  // --- Grit: real 3D pebbles tumbling up out of the lit road and settling back.
  const kickGrit = (atT: number, bx: number, power: number) => {
    fx.mesh({
      name: 'grit', geometry: 'chunks', at: atT, dur: 0.72,
      count: Math.max(1, Math.round(grit * fx.intensity * power * (calm ? 0.5 : 1))),
      pos: [bx, 0.05, 0.05 + 0.04 * sc],
      radius: 0.14 * sc + 0.03,
      size: u => (0.05 + 0.05 * sc) * k * power * (1 - 0.5 * ease.smooth(clamp01((u - 0.62) / 0.38))),
      speed: 0.6 * power, lift: 2.3 * power * (calm ? 0.4 : 1), gravity: 5.6, drag: 0.8, spin: 7, variation: 0.55,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: flat ? 0.05 : 0.16,
      erode: keys([0, 0], [0.55, 0], [0.96, 1], [1, 1]),
      fallback: 'none',
    });
  };

  kickDust(T, X0 + 0.05, 1);
  kickGrit(T, X0 + 0.05, 1);
  const land = 0.36;
  kickDust(T + DD * land, xAt(land / DD), 0.72);
  kickGrit(T + DD * land, xAt(land / DD), 0.82);
  const push = 0.55;
  kickGrit(T + DD * push, xAt(push), 0.6);

  fx.sound('whoosh', { at: T, volume: 0.32, pitch: 1.25 });
  fx.sound('step', { at: T, volume: 0.22, pitch: 0.82 });
  fx.sound('step', { at: T + DD * land, volume: 0.16, pitch: 0.95 });
}
