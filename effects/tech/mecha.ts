import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Curve, Fx, Role, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import {
  mechaBed, mechaBody, mechaClampL, mechaClampR, mechaEye, mechaGun, mechaHatch, mechaHead,
} from '../../shapes/tech-cradle.ts';

type Params = 'lift' | 'clampCount' | 'dustSpread' | 'dust' | 'width' | 'sway' | 'sparks' | 'wake';

const D = 2;
/** The floor doors' quad. */
const HATCH: [number, number] = [2.2, 0.3];
/** The clamps start to let go at this share of the effect, a twentieth of it apart. */
const FREE = 0.5;
const STEP = 0.05;
/** The solid cradle appears and starts to rise at this share of the effect (0.16 s in). */
const RISE_AT = 0.08 * D;
const RISE_DUR = D - RISE_AT;
/** The solid lift eases out with this drag, settling at full `lift` when the lift ends at u = 0.5. */
const LIFT_DRAG = 3.2;
const LIFT_SETTLE = 0.5 * D - RISE_AT;
/** The plate's top above the solid's origin (the plate's middle), at the default 1.1 half-width. */
const PLATE_TOP = 0.11;

const unit = (x: number): number => Math.max(0, Math.min(1, x));

/** Both versions share one builder; `calm` is the reduced-motion one: the frame lifts dead level and the sparks hold back. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const lift = fx.p.lift;
  const W = fx.p.width;
  /** World scale of the solid cradle parts: built at half-width 1.1. */
  const s = W / 1.1;
  const n = Math.round(fx.p.clampCount);
  const sway = calm ? 0 : fx.p.sway;
  const sparks = calm ? fx.p.sparks * 0.5 : fx.p.sparks;

  /** 0 on the floor, 1 at the top of the lift. */
  const rise = (u: number): number => ease.inOut(unit((u - 0.1) / 0.4));
  /** The doors: open in the first moments. */
  const opening = (u: number): number => ease.out(unit(u / 0.12));
  /** How the whole bay leaves at the end: by fading in soft themes, by shrinking in flat ones. */
  const leave = (u: number): number => (u < 0.8 ? 1 : Math.max(0, 1 - (u - 0.8) / 0.15));
  const appear = (u: number): number => ease.out(unit((u - 0.08) / 0.08));
  const grown = (u: number): number => appear(u) * leave(u);
  const clampX = (i: number): number => (n > 1 ? -0.8 + (1.6 * i) / (n - 1) : 0) * W;

  /** The effect's own u for a solid layer's time u: the solids start at RISE_AT and run to the end. */
  const uAt = (u: number): number => (RISE_AT + u * RISE_DUR) / D;
  const solidSize = (u: number): number => s * (soft ? 1 : grown(uAt(u)));
  const solidAlpha = (u: number): number => (soft ? grown(uAt(u)) : 1);
  /** The frame's gentle tilt as it climbs, settling dead level. */
  const tiltSway = (u: number): number => {
    const t = uAt(u);
    const p = unit((t - 0.1) / 0.45);
    return sway * 0.07 * Math.sin(Math.PI * 4 * p) * (1 - p) * appear(t);
  };
  /** Upward speed that settles the solid at exactly `lift` when the lift ends at u = 0.5. */
  const liftV = (lift * LIFT_DRAG) / (1 - Math.exp(-LIFT_DRAG * LIFT_SETTLE));
  /** The machine's eye: dim until it wakes after the cradle is up. */
  const wake = (u: number): number => fx.p.wake * unit((uAt(u) - 0.62) / 0.2);

  // ---- the floor doors, sliding apart over a dark slot, lying on the floor of the bay
  const hatchSize: [Curve, Curve] = soft
    ? [() => HATCH[0], () => HATCH[1]]
    : [(u) => HATCH[0] * leave(u), (u) => HATCH[1] * leave(u)];
  fx.shape(mechaHatch, {
    name: 'doors', space: 'ground', size: hatchSize, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.4,
    alpha: soft ? leave : 1, p: { open: opening, dark: 0.75, bloom: 1 },
  });

  // ---- light welling up out of the slot while the cradle rises
  if (soft) {
    fx.shape(glow, {
      name: 'glow', pos: (u) => [0, 0.5 * lift * rise(u) + 0.2], size: [() => 1.2 * (W / 1.1), (u) => 0.6 + 0.5 * lift * rise(u)], color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.1, 0.35], [0.6, 0.3], [0.85, 0]), p: { power: 1.6 },
    });
  }

  // ---- the solid cradle with the machine on it: a steel bed, a machine body, its head, back gun and eye.
  // They lift out of the slot, tilt a little and settle level, all as real solids with depth.
  const cradleMesh = (geometry: typeof mechaBed, pos: Vec3, color: Role, color2: Role, color3: Role, rim: number, emissive: number, tilt: Curve, alpha: Curve = solidAlpha): void => {
    fx.mesh({
      name: 'cradle', geometry, at: RISE_AT, dur: RISE_DUR, pos,
      size: solidSize, alpha, lift: liftV, drag: LIFT_DRAG, tilt, variation: 0,
      color, color2, color3, rim, emissive, fallback: 'none',
    });
  };
  cradleMesh(mechaBed, [0, 0, 0], 'primary', 'secondary', 'accent', 0.22, 0.08, tiltSway);
  cradleMesh(mechaBody, [0, 0, 0], 'secondary', 'primary', 'primary', 0.5, 0.1, tiltSway);
  cradleMesh(mechaHead, [0, 0, 0], 'secondary', 'primary', 'primary', 0.5, 0.1, tiltSway);
  cradleMesh(mechaGun, [0, 0, 0], 'secondary', 'primary', 'primary', 0.5, 0.1, tiltSway);
  const eyeAlpha = (u: number): number => (soft ? solidAlpha(u) * (0.4 + 0.6 * wake(u)) : 1);
  cradleMesh(mechaEye, [0, 0, 0], 'accent', 'core', 'core', 0.5, 0.85, tiltSway, eyeAlpha);

  // ---- the clamps: solid brackets standing on the plate top, each swinging outward when its turn comes
  for (let i = 0; i < n; i += 1) {
    const cx = clampX(i);
    const left = cx < 0;
    const side = left ? 1 : -1;
    const swing = (u: number): number => {
      const rel = Math.min(n, Math.max(0, (uAt(u) - FREE) / STEP));
      const t = unit(rel - i);
      return -side * 1.25 * t * t * (3 - 2 * t);
    };
    cradleMesh(left ? mechaClampL : mechaClampR, [cx, 0, PLATE_TOP * s], 'accent', 'primary', 'primary', 0.35, 0.15,
      (u) => tiltSway(u) + swing(u));
  }

  // ---- sparks where each clamp lets go, thrown into the air with depth
  for (let i = 0; i < n; i += 1) {
    const x = clampX(i);
    const out = x < 0 ? Math.PI * 0.72 : Math.PI * 0.28;
    fx.sprites({
      name: 'sparks', at: D * (FREE + STEP * (i + 0.3)), sprite: 'spark', count: sparks * k, emit: 0.04, life: [0.15, 0.34],
      from: { shape: 'point', at: [x, lift + 0.3] }, dir: out, spread: 0.9, speed: [2, 5], gravity: 4, drag: 3,
      size: [0.035, 0.07], aspect: [2, 4], sizeOver: ramp(1, 0.2), color: ['core', 'accent'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
    });
  }

  // ---- dust: shaken off the two ends of the cradle once it is up, and swept out along the floor by the doors
  const spread = fx.p.dustSpread;
  const dustSize: [number, number] = [0.12 * chunk * 0.8, 0.22 * chunk * 0.8];
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'dust', at: D * 0.45, sprite: 'puff', count: fx.p.dust * 0.55 * k, emit: 0.3, life: [0.4, 0.62],
      from: { shape: 'line', from: [side * (W - 0.35), lift + 0.05], to: [side * W, lift + 0.05] },
      dir: side > 0 ? -0.35 : Math.PI + 0.35, spread: 0.7, speed: [0.9 * spread, 2.2 * spread], gravity: 1.5, drag: 1.5,
      size: dustSize, sizeOver: soft ? ramp(0.6, 1.8) : keys([0, 0.6], [0.4, 1.2], [1, 0]), alphaOver: soft ? fade(0.1, 0.8) : undefined,
      alpha: soft ? 0.65 : 1, color: ['core', 'accent'], glow: 0.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u,
    });
    fx.sprites({
      name: 'dust', at: D * 0.05, sprite: 'puff', count: fx.p.dust * 0.25 * k, emit: 0.3, life: [0.5, 0.8],
      from: { shape: 'line', from: [side * 1.0, 0.04], to: [side * 1.4, 0.04] },
      dir: side > 0 ? 0 : Math.PI, spread: 0.4, speed: [0.5 * spread, 1.8 * spread], gravity: 0, drag: 2.2,
      size: dustSize, sizeOver: soft ? ramp(0.6, 1.6) : keys([0, 0.6], [0.4, 1.1], [1, 0]), alphaOver: soft ? fade(0.1, 0.8) : undefined,
      alpha: soft ? 0.55 : 1, color: ['core', 'accent'], glow: 0.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.6 * p.u,
    });
  }

  fx.light({
    name: 'glow', pos: [0, lift], color: 'accent', radius: 3.2,
    intensity: (u) => 0.9 * bump(0.45)(u) * (0.4 + 0.6 * rise(u)),
  });

  fx.sound('rise', { volume: 0.6 });
  for (let i = 0; i < n; i += 1) fx.sound('pop', { at: D * (FREE + STEP * (i + 0.3)), volume: 0.35, pitch: 0.6 });
  fx.sound('heavy', { at: D * 0.45, volume: 0.5, pitch: 0.7 });
  if (!calm) {
    fx.feel({ at: D * 0.12, shake: 0.08 });
    fx.feel({ at: D * 0.5, shake: 0.14, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'tech.mecha',
  title: 'Cradle rise',
  category: 'tech',
  kind: 'jolt',
  objects: ['cradle', 'doors'],
  use: 'A machine is brought up out of its bay: floor doors slide apart, a steel cradle lifts it, the clamps let go one by one and dust spills off. Play it at the floor under the machine, as a side view.',
  find: {
    en: ['cradle rise', 'mecha launch', 'robot lift', 'hangar lift', 'bay doors', 'mech bay', 'clamps release', 'machine reveal', 'launch cradle', 'platform lift'],
    zh: ['机甲升起', '机库升降台', '舱门开启', '机甲出击', '夹具释放', '升降平台', '机甲登场'],
  },
  events: ['spawn', 'respawn'],
  timing: 'once',
  duration: D,
  extent: 2.2,
  extentMax: 3.3,
  center: [0, 1.0],
  params: {
    lift: { default: 1.2, min: 0.6, max: 2.2, about: 'How high the cradle carries the machine above the floor, in units.' },
    clampCount: { default: 4, min: 2, max: 8, about: 'Clamps holding the machine, let go one after another. Rounded to a whole number.' },
    dustSpread: { default: 1, min: 0.5, max: 2, about: 'How far the dust spills out sideways from the cradle and the floor doors.' },
    dust: { default: 18, min: 0, max: 40, about: 'Puffs of dust shaken off the cradle and swept from the doors; 0 for none.' },
    width: { default: 1.1, min: 0.8, max: 1.6, about: 'Half the width of the cradle, in units: 0.8 a narrow lift, 1.6 a broad bay platform.' },
    sway: { default: 0.6, min: 0, max: 1.5, about: 'How much the frame tilts as it climbs before it settles level; 0 lifts it dead level.' },
    sparks: { default: 5, min: 0, max: 10, about: 'Sparks thrown off each clamp as it lets go; 0 for none.' },
    wake: { default: 1, min: 0, max: 1, about: 'How brightly the machine\'s eye lights once the cradle is up; 0 leaves it dim.' },
  },
  variants: {
    heavy: {
      about: 'A broad, slow platform with a short lift and a thick cloud of dust, for a giant machine.',
      params: { width: 1.6, lift: 0.8, dust: 34, dustSpread: 1.5, sway: 0.2 }, speed: 0.8, shake: 1.6, pitch: 0.8,
    },
    hangar: {
      about: 'A tall lift with eight clamps freed in a long run, for a hangar launch.',
      params: { lift: 2.1, clampCount: 8, sparks: 3, sway: 0.3 },
    },
    rust: {
      about: 'A worn, rust-brown bay with a lot of dust and a barely lit eye, for a salvaged machine.',
      colors: ['#c8743a', '#4a2a1a', '#ffd9a0'], params: { dust: 30, wake: 0.2, sparks: 2 },
    },
    arctic: {
      about: 'A cold blue bay with wide-spilling pale dust, for a polar base.',
      colors: ['#7fd8ff', '#1d4a6e', '#e8fbff'], params: { dustSpread: 1.8, dust: 26 }, speed: 1.2,
    },
    quiet: {
      about: 'Only the doors, the cradle and the machine: no dust, no sparks, no glow of light.',
      params: { dust: 0, sparks: 0, sway: 0 }, parts: { dust: { off: true }, sparks: { off: true }, glow: { off: true } }, shake: 0, volume: 0.6,
    },
  },
  source: 'mecha/cradle-rise',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
