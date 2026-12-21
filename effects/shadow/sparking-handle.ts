import { clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { handleBar, handleCast } from '../../shapes/sparking-handle.ts';

type Params = 'arm' | 'pivot' | 'swing' | 'reach' | 'sweep' | 'boss' | 'sparks' | 'sparkSpeed' | 'fan' | 'embers';

/** One play in seconds. */
const DUR = 1.3;
/** The hinge breaks loose, then the grip slams into the floor. */
const T_BREAK = 0.1;
const T_STEP = 0.46;
/** Lever-handle proportions in units of the arm length, matching shapes/sparking-handle.ts. */
const QUAD = 0.66;
const ELBOW_UV = 0.36;
const GRIP_UV = -0.62;
const BAR_UV = 0.16;
const GRIP_R_UV = 0.21;
const KNOB_UV = 0.32;
const BASE_AT = 0.82 * QUAD;
const ELBOW_AT = 1.18 * QUAD;
const GRIP_LEN = -GRIP_UV * QUAD;
const BAR_R = BAR_UV * QUAD;
const GRIP_R = GRIP_R_UV * QUAD;
const KNOB_R = KNOB_UV * QUAD;

function play(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const L = p.arm * k;
  const H = p.pivot * k;
  const px = -0.55 * k;
  const plateR = 0.44 * p.boss * k;
  const bossBlob = plateR * 0.86;
  const barR = BAR_R * L;
  const gripR = GRIP_R * L;
  const knobR = KNOB_R * L;
  const knobShadow = knobR * 1.05;
  const lean = fx.rand.range(-0.06, 0.06);

  // The lever stands cocked above the hinge, then swings down until its ball grip meets the floor.
  const t0 = 0.85 - 0.35 * p.swing + lean;
  const reachR = Math.hypot(ELBOW_AT, GRIP_LEN) * L;
  const cCap = Math.min(0.94, Math.max(-0.9, (0.06 * k - H) / reachR));
  const floorCap = Math.acos(cCap) - Math.atan2(GRIP_LEN, ELBOW_AT);
  const t1 = Math.min(t0 + p.swing, floorCap);
  const endTilt = t0 + (t1 - t0) * (calm ? 0.72 : 1);
  const settle = calm ? 0 : 0.14 * (endTilt - t0);

  const open = (u: number): number => ease.outCubic(clamp01(u / 0.05)) * (1 - ease.inOut(clamp01((u - 0.88) / 0.075)));
  const tiltAt = (u: number): number => {
    const t = u * DUR;
    const pull = ease.outCubic(clamp01((t - 0.08) / (calm ? 0.55 : 0.36)));
    let th = t0 + (endTilt - t0) * pull;
    const after = t - T_STEP;
    if (after > 0 && settle > 0) th += settle * Math.sin(after * 21) * Math.exp(-after * 6.5);
    return th;
  };
  const lightD = (u: number): [number, number] => {
    const sw = ease.inOut(clamp01((u - 0.03) / 0.82)) * (calm ? 0.55 : 1);
    return [
      p.reach * (0.62 + p.sweep * (0.75 - 1.5 * sw)),
      -p.reach * (0.2 + 0.42 * p.sweep * (sw * 2 - 1)),
    ];
  };
  const cast = (xr: number, zh: number, u: number): [number, number] => {
    const [dx, dy] = lightD(u);
    return [xr + zh * dx, zh * dy];
  };
  const joint = (u: number): [number, number] => cast(px, H, u);
  const elbow = (u: number): [number, number] => {
    const t = tiltAt(u);
    return cast(px + ELBOW_AT * L * Math.sin(t), H + ELBOW_AT * L * Math.cos(t), u);
  };
  const gripEnd = (u: number): [number, number] => {
    const t = tiltAt(u);
    return cast(
      px + ELBOW_AT * L * Math.sin(t) + GRIP_LEN * L * Math.cos(t),
      H + ELBOW_AT * L * Math.cos(t) - GRIP_LEN * L * Math.sin(t),
      u,
    );
  };

  // Fit the cast shadow's quad around everything the silhouette sweeps through.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const include = (x: number, y: number, r: number): void => {
    minX = Math.min(minX, x - r);
    maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r);
    maxY = Math.max(maxY, y + r);
  };
  include(px, 0, bossBlob);
  for (let i = 0; i <= 16; i += 1) {
    const u = i / 16;
    const [jx, jy] = joint(u);
    include(jx, jy, barR);
    const [ex, ey] = elbow(u);
    include(ex, ey, gripR);
    const [nx, ny] = gripEnd(u);
    include(nx, ny, Math.max(knobShadow, gripR));
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const halfW = (maxX - minX) / 2;
  const halfH = (maxY - minY) / 2;
  const R = Math.max(halfW, halfH) * 1.05 + 0.06 * k;
  const poolX = Math.max(halfW * 1.28, 0.9 * k);
  const poolY = Math.max(halfH * 1.95, halfW * 0.6);

  // 1. The lamp's pool on the floor, so the cast shadow has a lit surface to stand against.
  fx.shape(disc, {
    name: 'floorLight', space: 'ground', dur: DUR,
    pos: (u: number) => [cx * open(u), cy * open(u)] as const,
    size: [(u: number) => (poolX / 0.92) * open(u), (u: number) => (poolY / 0.92) * open(u)] as const,
    color: 'secondary', color2: 'primary', alpha: 0.78, glow: 0.3,
    p: { radius: 0.92, hole: -0.25, bloom: 0.45 },
  });

  // 2. The handle's cast shadow, projected onto the floor from its height and the moving light.
  fx.shape(handleCast, {
    name: 'shadow', space: 'ground', dur: DUR,
    pos: (u: number) => [cx * open(u), cy * open(u)] as const,
    size: (u: number) => R * open(u),
    color: fx.recoloured('shadow') ? 'primary' : 'dark',
    alpha: 0.93, glow: 0,
    p: {
      footX: () => (px - cx) / R,
      footY: () => (0 - cy) / R,
      jointX: (u: number) => (joint(u)[0] - cx) / R,
      jointY: (u: number) => (joint(u)[1] - cy) / R,
      elbowX: (u: number) => (elbow(u)[0] - cx) / R,
      elbowY: (u: number) => (elbow(u)[1] - cy) / R,
      endX: (u: number) => (gripEnd(u)[0] - cx) / R,
      endY: (u: number) => (gripEnd(u)[1] - cy) / R,
      boss: bossBlob / R,
      gauge: barR / R,
      gripGauge: gripR / R,
      knob: knobShadow / R,
      soft: 0.022,
    },
  });

  // 3. The metal handle: a floor plinth, a hinge post and its dome, all true meshes in space.
  fx.mesh({
    name: 'handle', geometry: 'ring3', dur: DUR,
    pos: [px, 0, 0.03 * k], size: (u: number) => plateR * open(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.05,
    fallback: { shape: ring, spec: {
      pos: (u: number) => [px * open(u), 0.05 * k * open(u)] as const,
      size: [(u: number) => plateR * 1.05 * open(u), (u: number) => plateR * 0.56 * open(u)] as const,
      color: 'primary', color2: 'secondary', glow: 0.12,
      p: { radius: 0.84, width: 0.2, bloom: 0.3 },
    } },
  });
  fx.mesh({
    name: 'handle', geometry: 'column', dur: DUR,
    pos: [px, 0, 0], size: (u: number) => H * open(u),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.04,
    fallback: { shape: handleBar, spec: {
      pos: (u: number) => [px * open(u), 0.433 * H * open(u)] as const,
      rot: Math.PI / 2,
      size: [(u: number) => 0.46 * H * open(u), (u: number) => 0.4 * H * open(u)] as const,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
      p: { bar: 0.5, grip: 0.5, knob: 0.001, elbowX: 1.5, gripLen: 0.001, shine: 0.5 },
    } },
  });
  fx.mesh({
    name: 'handle', geometry: 'dome', dur: DUR,
    pos: [px, 0, H * 0.94], size: (u: number) => 0.2 * p.boss * k * open(u),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.75, emissive: 0.06,
    fallback: { shape: disc, spec: {
      pos: (u: number) => [px * open(u), H * open(u)] as const,
      size: (u: number) => 0.2 * p.boss * k * open(u),
      color: 'primary', color2: 'secondary', glow: 0.2,
      p: { radius: 0.82, hole: -0.2, bloom: 0.4 },
    } },
  });

  // 4. The lever bar and its hanging ball grip, pivoting about the hinge in the vertical plane.
  const S0 = QUAD * L;
  fx.shape(handleBar, {
    name: 'handle', dur: DUR,
    pos: (u: number) => {
      const t = tiltAt(u);
      const o = open(u);
      return [(px + BASE_AT * L * Math.sin(t)) * o, (H + BASE_AT * L * Math.cos(t)) * o] as const;
    },
    rot: (u: number) => Math.PI / 2 - tiltAt(u),
    size: (u: number) => S0 * open(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
    p: { bar: BAR_UV, grip: GRIP_R_UV, knob: KNOB_UV, elbowX: ELBOW_UV, gripLen: -GRIP_UV, shine: 1 },
  });

  // 5. Sparks thrown from the hinge when it breaks loose.
  const speed = p.sparkSpeed * (calm ? 0.62 : 1) * k;
  const endT = tiltAt(T_STEP / DUR);
  const stopAt: readonly [number, number] = [
    px + ELBOW_AT * L * Math.sin(endT) + GRIP_LEN * L * Math.cos(endT),
    Math.max(0.05 * k, H + ELBOW_AT * L * Math.cos(endT) - GRIP_LEN * L * Math.sin(endT)),
  ];
  fx.field({
    name: 'sparks', sprite: 'spark', at: T_BREAK, count: Math.round(p.sparks * 0.6 * fx.intensity),
    life: [0.24, 0.52], from3d: { shape: 'sphere', r: 0.09 * k, at: [px, H, 0] },
    dir: 0.62, spread: p.fan, tilt: 0.36,
    speed: [speed * 0.42, speed], gravity: 6.5, drag: 1.5, gravityZ: 0.5,
    size: [0.05 * k, 0.09 * k], aspect: [2.4, 4.6], rot: 'velocity',
    sizeOver: fall(0.4), color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
  });

  // 6. A second, smaller shower where the ball grip slams into the floor.
  fx.field({
    name: 'sparks', sprite: 'spark', at: T_STEP, count: Math.round(p.sparks * 0.4 * fx.intensity),
    life: [0.22, 0.46], from3d: { shape: 'sphere', r: 0.08 * k, at: [stopAt[0], stopAt[1] + 0.03 * k, 0] },
    dir: 0.35, spread: p.fan * 0.95, tilt: 0.3,
    speed: [speed * 0.36, speed * 0.86], gravity: 7, drag: 1.6, gravityZ: 0.5,
    size: [0.045 * k, 0.085 * k], aspect: [2.4, 4.6], rot: 'velocity',
    sizeOver: fall(0.4), color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
  });

  // 7. The hot flash at the hinge, the floor contact ring and flash where the grip lands, and their lights.
  const turn = fx.rand.angle();
  fx.shape(burst, {
    name: 'flash', at: T_BREAK, dur: 0.18,
    pos: [px + 0.02 * k, H + 0.02 * k], rot: turn,
    size: ramp(0.22 * k, 0.64 * k, ease.outExpo), color: 'accent', color2: 'core',
    alpha: fall(0.3, ease.out), glow: 0.9,
    p: { spikes: 7, sharp: 2.1, inner: 0.24, jitter: 0.5 },
  });
  fx.shape(ring, {
    name: 'flash', space: 'ground', at: T_STEP, dur: 0.26,
    pos: [stopAt[0], 0.02 * k], size: ramp(0.18 * k, 0.72 * k, ease.outCubic),
    color: 'accent', color2: 'core', alpha: fall(0.12, ease.out), glow: 0.8,
    p: { radius: ramp(0.34, 0.9, ease.out), width: ramp(0.2, 0.03, ease.out), bloom: 0.8 },
  });
  fx.shape(burst, {
    name: 'flash', at: T_STEP, dur: 0.16,
    pos: [stopAt[0], stopAt[1]], rot: turn + 1.1,
    size: ramp(0.15 * k, 0.46 * k, ease.outExpo), color: 'accent', color2: 'core',
    alpha: fall(0.3, ease.out), glow: 0.85,
    p: { spikes: 6, sharp: 2.2, inner: 0.26, jitter: 0.45 },
  });
  fx.light({ name: 'flash', at: T_BREAK, dur: 0.24, color: 'accent', intensity: fall(0), radius: 2.8 * k, pos: [px, H] });
  fx.light({ name: 'flash', at: T_STEP, dur: 0.2, color: 'accent', intensity: (u: number) => 0.7 * (1 - u), radius: 2.1 * k, pos: [stopAt[0], stopAt[1]] });

  // 8. Slow embers that linger and cool.
  fx.field({
    name: 'embers', sprite: 'mote', at: T_BREAK, count: Math.round(p.embers * fx.intensity),
    life: [0.5, 0.95], from3d: { shape: 'sphere', r: 0.1 * k, at: [px, H + 0.04 * k, 0] },
    dir: 1.15, spread: 2.6, tilt: 0.4,
    speed: [0.5 * k, 1.8 * k], gravity: 1.2, drag: 2.4,
    size: [0.035 * k, 0.062 * k], sizeOver: (u: number) => (u < 0.25 ? ease.out(u / 0.25) : 1 - ease.in((u - 0.25) / 0.75)),
    color: ['accent', 'primary', 'secondary'], glow: 0.85,
  });

  fx.feel({ shake: 0.12 });
  fx.sound('click', { at: 0.03, volume: 0.42, pitch: 0.9 });
  fx.sound('hit', { at: T_BREAK, volume: 0.52, pitch: 1.35 });
  fx.sound('sparkle', { at: T_BREAK + 0.03, volume: 0.28, pitch: 1.15 });
  fx.sound('hit', { at: T_STEP, volume: 0.4, pitch: 0.82 });
}

export default defineEffect({
  id: 'shadow.sparking-handle',
  title: 'Sparking metal handle shadow',
  category: 'shadow',
  use: 'Place at the foot of a floor-mounted lever handle when it is wrenched down: sparks fly from its hinge while its long cast shadow sweeps across the floor.',
  find: {
    en: ['sparking metal handle shadow', 'sparking lever handle', 'metal handle cast shadow', 'door handle sparks and shadow', 'hinge sparks on the floor'],
    zh: ['金属把手火花投影', '拉杆把手阴影', '冒火花的铁把手影子', '门把手火花与影子'],
  },
  events: ['chest.open'],
  timing: 'once',
  duration: DUR,
  extent: 2.05,
  extentMax: 3.2,
  center: [0.45, 0.45],
  kind: 'shadow',
  objects: ['handle'],
  params: {
    arm: { default: 1.55, min: 1.0, max: 1.9, about: 'Length of the metal lever bar in units.' },
    pivot: { default: 0.42, min: 0.28, max: 0.58, about: 'Height of the hinge boss above the floor.' },
    swing: { default: 1.0, min: 0.45, max: 1.35, about: 'Radians the handle swings down through before its grip meets the floor.' },
    reach: { default: 0.62, min: 0.3, max: 0.8, about: 'How far the light throws the shadow per unit of height.' },
    sweep: { default: 0.5, min: 0.15, max: 0.85, about: 'How far the moving light sweeps the shadow across the floor.' },
    boss: { default: 1, min: 0.7, max: 1.35, about: 'Scale of the round floor plate and hinge boss.' },
    sparks: { default: 56, min: 16, max: 96, about: 'Number of hot sparks thrown from the hinge and the floor contact together.' },
    sparkSpeed: { default: 5.2, min: 3, max: 7.6, about: 'Top launch speed of the sparks in units per second.' },
    fan: { default: 1.6, min: 0.5, max: 3.2, about: 'Width of the spark fan in radians.' },
    embers: { default: 8, min: 0, max: 18, about: 'Slow glowing embers that linger and cool; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A massive iron lever slammed down with a thick, slow shadow and a dense shower of orange sparks.',
      colors: ['#ffb05a', '#8a3a24', '#ffe6a8', '#fff8e0'],
      params: { arm: 1.85, pivot: 0.52, swing: 1.28, reach: 0.76, sweep: 0.75, boss: 1.28, sparks: 88, sparkSpeed: 5.6, fan: 1.9, embers: 16 },
      speed: 0.86,
    },
    quickFlick: {
      about: 'A small latch handle flicked quickly: a short shadow and one fast, tight burst of bright sparks.',
      scale: 0.9,
      params: { arm: 1.15, pivot: 0.32, swing: 0.62, reach: 0.42, sweep: 0.28, boss: 0.78, sparks: 34, sparkSpeed: 6.9, fan: 1.1, embers: 4 },
      speed: 1.35,
    },
    coldSteel: {
      about: 'Cold blue-white sparks fly off a polished steel handle while its long shadow sweeps across a cool floor.',
      colors: ['#9fd8ff', '#35557c', '#d9fbff', '#ffffff'],
      params: { reach: 0.78, sweep: 0.82, sparks: 44, sparkSpeed: 4.4, arm: 1.65, fan: 1.3 },
    },
    smoulder: {
      about: 'A tired slow pull that throws only a few sparks and leaves hot embers smouldering on the floor.',
      params: { sparks: 20, embers: 18, sparkSpeed: 3.2, swing: 0.8, arm: 1.4 },
      speed: 0.78,
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
