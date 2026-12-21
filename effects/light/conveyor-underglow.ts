import { clamp01, defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { conveyor } from '../../shapes/conveyor-underglow.ts';
import { underglowFloor } from '../../shapes/light-conveyor-underglow-depth.ts';

function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Capsule side profile with raised tread cleats along its top edge: right, up, in local size units. */
function beltOutline(r: number, h: number): Vec2[] {
  const out: Vec2[] = [];
  const arc = 8;
  for (let i = 0; i <= arc; i++) {
    const a = Math.PI / 2 + Math.PI * i / arc;
    out.push([-h + Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i <= arc; i++) {
    const a = -Math.PI / 2 + Math.PI * i / arc;
    out.push([h + Math.cos(a) * r, Math.sin(a) * r]);
  }
  const n = 9, xt = h * 0.84, pitch = 2 * xt / n, tw = Math.min(pitch * 0.36, 0.075), th = 0.032;
  for (let k = n - 1; k >= 0; k--) {
    const cx = -xt + pitch * (k + 0.5), xr = cx + tw / 2, xl = cx - tw / 2;
    out.push([xr, r], [xr, r + th], [xl, r + th], [xl, r]);
  }
  return out;
}

/** Round roller outline in the right/up plane. */
function circleOutline(r: number, n: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Rounded lamp bar outline in the right/up plane: half spacing a between caps, cap radius r. */
function lampOutline(a: number, r: number): Vec2[] {
  const out: Vec2[] = [];
  const arc = 6;
  for (let i = 0; i <= arc; i++) {
    const t = -Math.PI / 2 + Math.PI * i / arc;
    out.push([a + Math.cos(t) * r, Math.sin(t) * r]);
  }
  for (let i = 0; i <= arc; i++) {
    const t = Math.PI / 2 + Math.PI * i / arc;
    out.push([-a + Math.cos(t) * r, Math.sin(t) * r]);
  }
  return out;
}

function belt(calm: boolean) {
  return function build(fx: Fx) {
    const { span, thickness, banks, speed, flicker, depth } = fx.p as Record<'span' | 'thickness' | 'banks' | 'speed' | 'flicker' | 'depth', number>;
    const size = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.next();
    const p = {
      phase, thickness, banks: Math.round(banks), drop: depth,
      // A pair of links advances each drum half a turn, back to the same spoke.
      travel: calm ? 0 : 2 * Math.round(speed),
      flicker: calm ? flicker * 0.12 : flicker,
      flat: fx.look.solid > 0 ? 1 : 0,
    };
    const close = { size: keys([0, 1], [0.22, 0.97], [0.76, 0]) };
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const count = Math.max(1, p.banks);
    const h = 0.91 - thickness;
    const axle = 0.56 * size;
    const beltWidth = 0.34;
    const lampY = axle - (thickness + 0.05) * size;

    // The shader flicker of bank i at layer time u, matched by the solid lamps.
    const powerAt = (u: number, i: number): number => {
      const a = TAU * (u + phase + i * 0.213);
      const sag = smooth(0.24, 0.96, Math.sin(2 * a + 0.65 * Math.sin(3 * a + i)));
      const cut = smooth(0.68, 0.98, Math.cos(5 * a + i));
      return clamp01(1 - p.flicker * Math.max(sag, cut * 0.72));
    };
    const powerAll = (u: number): number => {
      let s = 0;
      for (let i = 0; i < count; i++) s += powerAt(u, i);
      return s / count;
    };

    // ---- 1. The floor pools of light below the belt (contact mark on the ground). ----
    fx.shape(underglowFloor, {
      name: 'spill', space: 'ground',
      pos: [0, -0.12 * size, 0.012],
      size: [size, 0.82 * size],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.65,
      p: { banks: p.banks, drop: p.drop, flicker: p.flicker, phase: p.phase, power: 1, travel: p.travel, flat: p.flat },
      close: { ...close, p: { power: keys([0, 1], [0.44, 0]) } },
    });

    // ---- 2. The return belt standing above the floor: solid slab with cleats, edge-on in 2D and deep in 3D. ----
    fx.mesh({
      name: 'belt',
      geometry: { kind: 'extrude', outline: beltOutline(thickness, h), depth: beltWidth },
      size,
      pos: [0, 0, axle],
      color: 'secondary', color2: 'accent', color3: 'primary',
      rim: 0.42, emissive: soft ? 0.08 : 0.03,
      fallback: {
        shape: conveyor,
        spec: {
          name: 'belt', size: [size, size * 0.866], pos: [0, 0.866 * (0.56 - 0.185) * size],
          color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
          p: { ...p, layer: 0 }, close,
        },
      },
      close,
    });

    // ---- 3. Five driven drums across the belt width, protruding on both sides of the belt. ----
    const wheelR = 0.66 * thickness;
    const wheelDepth = beltWidth + 0.08;
    for (let k = 0; k < 5; k++) {
      const x = (-h + (h * k) / 2) * size;
      fx.mesh({
        name: 'belt',
        geometry: { kind: 'extrude', outline: circleOutline(wheelR, 14), depth: wheelDepth },
        size,
        pos: [x, 0, axle],
        color: 'accent', color2: 'primary', color3: 'secondary',
        rim: 0.55, emissive: soft ? 0.13 : 0.05,
        fallback: 'none', close,
      });
    }

    // ---- 4. The failing lamp banks under the underside: one glowing bar across the belt width each. ----
    const w = 1.6 / count;
    const lampHalf = 0.34 * w;
    const lampR = 0.026;
    for (let i = 0; i < count; i++) {
      const x = (-0.8 + w * (i + 0.5)) * size;
      fx.mesh({
        name: 'lamps',
        geometry: { kind: 'extrude', outline: lampOutline(lampHalf, lampR), depth: 0.10 },
        size: (u) => size * (flat ? 0.50 + 0.50 * powerAt(u, i) : 0.55 + 0.45 * powerAt(u, i)),
        pos: [x, 0, lampY],
        color: 'primary', color2: 'secondary', color3: 'core',
        rim: 0.45, emissive: soft ? 0.42 : 0.16,
        alpha: flat ? 1 : (u) => 0.32 + 0.68 * powerAt(u, i),
        fallback: 'none', close,
      });
    }

    // ---- 5. The light the failing lamps cast onto the floor below. ----
    fx.light({
      name: 'spill', color: 'primary',
      pos: [0, lampY], radius: size * 1.5,
      intensity: (u) => 0.25 + 1.05 * powerAll(u),
    });

    fx.sound('charge', { loop: true, pitch: 0.62, volume: 0.18 });
  };
}

export default defineEffect({
  id: 'light.conveyor-underglow',
  title: 'Flickering conveyor underglow',
  category: 'light',
  use: 'Place at the underside of a running conveyor to cast uneven pools of light below its moving treads.',
  find: {
    en: ['flickering underglow on moving conveyor', 'conveyor belt lights', 'failing strip lamps', 'factory roller belt', 'industrial platform underlighting'],
    zh: ['传送带底部闪烁灯光', '输送带底光', '流水线灯带', '滚筒传送带', '工业平台照明'],
  },
  events: ['slide'],
  timing: 'loop', duration: 3, release: 0.42,
  extent: 2.5, extentMax: 3.4,
  kind: 'glow', objects: ['belt'],
  params: {
    span: { default: 2.5, min: 1.65, max: 3.4, about: 'Half-size of the conveyor and its light field in world units.' },
    thickness: { default: 0.13, min: 0.095, max: 0.165, about: 'Radius of the drive assembly as a fraction of the half-size.' },
    banks: { default: 5, min: 3, max: 8, about: 'Number of independently flickering lamp banks along the underside.' },
    speed: { default: 3, min: 1, max: 6, about: 'Pairs of tread links passing a roller every three seconds.' },
    flicker: { default: 0.82, min: 0.16, max: 0.98, about: 'How far each failing lamp dips below full brightness.' },
    depth: { default: 0.52, min: 0.26, max: 0.81, about: 'Reach of the light below the belt as a fraction of its half-size.' },
  },
  variants: {
    freight: { about: 'Thick, slow rollers with three amber work lights for a heavy freight line.', colors: ['#ffac35', '#a54329', '#ffda79'], params: { speed: 1, banks: 3, thickness: 0.165, depth: 0.73 } },
    sorter: { about: 'A compact, fast parcel sorter with a tight row of cool lamps.', colors: ['#5ef8dc', '#295192', '#95c4ff'], params: { span: 1.85, banks: 8, speed: 6, depth: 0.3, flicker: 0.33 } },
    brownout: { about: 'Deep violet pools cut out in sequence beneath a failing production line.', colors: ['#e769fa', '#5c39bb', '#fa9cdb'], params: { depth: 0.8, banks: 4, flicker: 0.98, speed: 2 } },
  },
  build: belt(false),
  reduced: belt(true),
});
