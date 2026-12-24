import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { bootGlints, bootLeather, bootSole, eyeletRings, firePool } from '../../shapes/firelight-boot-eyelets.ts';

type Params = 'rows' | 'spacing' | 'eyeletSize' | 'glintReach' | 'stagger' | 'linger' | 'sparks' | 'firelight';

/** Whole play, in seconds. */
const DURATION = 1.7;
/** Centre x of the boot shaft front, where the two eyelet columns sit. */
const XC = -0.135;
/** Half the distance between the left and right eyelet columns. */
const GAP_X = 0.105;
/** Height of the bottom eyelet row, in effect units. */
const Y0 = 0.68;
/** Depth of the boot upper and of the sole slab; the upper's front face is at FRONT_Z toward the viewer. */
const BOOT_DEPTH = 0.36;
const SOLE_DEPTH = 0.42;
const FRONT_Z = BOOT_DEPTH / 2;
/** The flat boot artwork's quad: centre and half-size in effect units. */
const BOOT_CX = 0.17;
const BOOT_CY = 0.82;
const BOOT_HW = 0.75;
const BOOT_HH = 0.86;
const SOLE_CX = 0.17;
const SOLE_CY = 0.085;
const SOLE_HW = 0.73;
const SOLE_HH = 0.11;

/** Side profile of the leather upper, [right, up] in effect units. It stands on the sole at y = 0.12. */
const BOOT_OUTLINE: readonly Vec2[] = [
  [-0.46, 0.12], [-0.51, 0.20], [-0.51, 0.34], [-0.44, 0.48], [-0.385, 0.62],
  [-0.385, 0.96], [-0.385, 1.44], [-0.35, 1.58], [-0.26, 1.63], [0.02, 1.63],
  [0.08, 1.58], [0.115, 1.44], [0.115, 0.98], [0.115, 0.70], [0.16, 0.55],
  [0.30, 0.48], [0.48, 0.42], [0.64, 0.37], [0.77, 0.31], [0.84, 0.22], [0.78, 0.12],
];

/** Side profile of the thick sole slab, [right, up] in effect units. */
const SOLE_OUTLINE: readonly Vec2[] = [
  [-0.50, 0.00], [0.70, 0.00], [0.82, 0.04], [0.88, 0.10], [0.85, 0.16],
  [0.68, 0.13], [-0.48, 0.14], [-0.56, 0.09], [-0.54, 0.03],
];

/** The solid leather upper and sole as extruded side profiles standing upright in the world. */
const BOOT_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: BOOT_OUTLINE, depth: BOOT_DEPTH, bevel: 0.02 };
const SOLE_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: SOLE_OUTLINE, depth: SOLE_DEPTH, bevel: 0.012 };

/**
 * All the brass eyelet rings as one batch of ring solids in the boot's own space: local x right, y away from the
 * viewer, z up. Each ring stands in the plane of the boot's front face, its tube protruding toward the viewer.
 */
function eyeletsSolid(rows: number, spacing: number, radius: number): MeshSpec['geometry'] {
  const positions: number[] = [];
  const indices: number[] = [];
  const major = 12;
  const minor = 4;
  const tube = radius * 0.32;
  const ringR = radius * 0.68;
  const yAway = -(FRONT_Z + 0.012 + tube * 0.6);
  for (let row = 0; row < rows; row += 1) {
    const cy = Y0 + row * spacing;
    for (const side of [-1, 1]) {
      const cx = XC + side * GAP_X;
      const base = positions.length / 3;
      for (let i = 0; i < major; i += 1) {
        const a = (i / major) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        for (let j = 0; j < minor; j += 1) {
          const b = (j / minor) * TAU;
          const rr = ringR + tube * Math.cos(b);
          positions.push(cx + rr * ca, yAway + tube * Math.sin(b), cy + rr * sa);
        }
      }
      for (let i = 0; i < major; i += 1) {
        const i1 = (i + 1) % major;
        for (let j = 0; j < minor; j += 1) {
          const j1 = (j + 1) % minor;
          const a = base + i * minor + j;
          const b = base + i * minor + j1;
          const c = base + i1 * minor + j1;
          const d = base + i1 * minor + j;
          indices.push(a, b, c, a, c, d);
        }
      }
    }
  }
  return { kind: 'custom', positions, indices };
}

/** Shared builder for the full play and the calm reduced-motion one (`calm`), so both carry the same parts and sounds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const rows = Math.max(3, Math.min(5, Math.round(p.rows)));
  const spacing = p.spacing;
  const eyeletR = p.eyeletSize;
  const reach = p.glintReach;
  const stagger = calm ? 0 : p.stagger;
  const linger = calm ? DURATION * 0.86 : p.linger;
  const fire = p.firelight;
  const midY = Y0 + ((rows - 1) * spacing) / 2;
  const lastIgn = (rows * 2 - 1) * stagger;
  // The boot stands until the end and sinks back to its ground point, in every theme, with nothing left behind.
  const close = (u: number): number => 1 - ease.in(clamp01((u - 0.835) / 0.115));
  const ph1 = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  // Warm firelight flicker: two uneven waves of light from an unseen hearth.
  const flick = (u: number): number => {
    const t = u * DURATION;
    const wave = 0.55 * Math.sin(TAU * 5.3 * t + ph1) + 0.45 * Math.sin(TAU * 9.1 * t + ph2);
    return 0.68 + 0.32 * wave * (0.45 + 0.55 * fire);
  };
  const poolOpen = (u: number): number => ease.outCubic(clamp01((u - 0.04) / 0.24));
  const gridMidY = midY;
  const ehw = GAP_X + eyeletR + 0.09;
  const ehh = ((rows - 1) * spacing) / 2 + eyeletR + 0.09;

  // ---- 1. Firelight pool on the floor around the boot: the warm contact mark the hearth throws onto the ground.
  // Flat styles get crisp solid bands instead of a see-through falloff, so no grey ghost is ever painted.
  fx.shape(firePool, {
    name: 'firelight',
    space: 'ground',
    pos: [0.12, 0.0],
    size: [
      (u) => (soft ? 0.95 : 0.62) * fire * k * flick(u) * poolOpen(u) * close(u),
      (u) => (soft ? 0.54 : 0.31) * fire * k * flick(u) * poolOpen(u) * close(u),
    ],
    color: 'primary',
    color2: 'core',
    alpha: soft ? 0.82 : 1,
    glow: soft ? 0.35 : 0.1,
    p: { power: 1.5 },
  });

  // ---- 2. The boot itself: a solid extruded leather upper and thick sole standing upright in the world.
  fx.mesh({
    name: 'boot',
    geometry: BOOT_SOLID,
    size: (u) => close(u),
    pos: [0, 0, 0],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.52,
    emissive: 0.06,
    fallback: {
      shape: bootLeather,
      spec: {
        pos: (u) => [BOOT_CX * close(u), BOOT_CY * close(u), 0],
        size: [(u) => BOOT_HW * close(u), (u) => BOOT_HH * close(u)],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: 0,
      },
    },
  });
  fx.mesh({
    name: 'boot',
    geometry: SOLE_SOLID,
    size: (u) => close(u),
    pos: [0, 0, 0],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.4,
    emissive: 0.04,
    fallback: {
      shape: bootSole,
      spec: {
        pos: (u) => [SOLE_CX * close(u), SOLE_CY * close(u), 0],
        size: [(u) => SOLE_HW * close(u), (u) => SOLE_HH * close(u)],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: 0,
      },
    },
  });

  // ---- 3. Firelight washing warmly over the boot front around the eyelets, just proud of the leather face.
  // Soft styles only: flat styles have no see-through paint for a soft wash, and their leather carries the rim.
  if (soft) {
    fx.shape(firePool, {
      name: 'firelight',
      facing: 'upright',
      pos: [XC + 0.02, gridMidY + 0.02, FRONT_Z + 0.004],
      size: [
        (u) => (ehw + 0.14) * fire * k * flick(u) * close(u) * (0.55 + 0.45 * poolOpen(u)),
        (u) => (ehh + 0.16) * fire * k * flick(u) * close(u) * (0.55 + 0.45 * poolOpen(u)),
      ],
      color: 'primary',
      color2: 'core',
      alpha: 0.42,
      glow: 0.4,
      p: { power: 1.7 },
    });
  }

  // ---- 4. Eyelets: two columns of brass ring solids mounted on the boot's front face.
  fx.mesh({
    name: 'eyelets',
    geometry: eyeletsSolid(rows, spacing, eyeletR),
    size: (u) => close(u),
    pos: [0, 0, 0],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    rim: 0.9,
    emissive: 0.28,
    fallback: {
      shape: eyeletRings,
      spec: {
        pos: (u) => [XC * close(u), gridMidY * close(u), 0],
        size: [(u) => ehw * close(u), (u) => ehh * close(u)],
        color: 'accent',
        color2: 'primary',
        color3: 'core',
        glow: soft ? 0.3 : 0.1,
        p: { rows, spacing, gapX: GAP_X, radius: eyeletR },
      },
    },
  });

  // ---- 5. Laces: two leather cords weaving up through the eyelets in front of the tongue, in real space.
  const zLace = FRONT_Z + 0.05;
  const laceWidth = 0.055 * k;
  const lacePath = (strand: number) => (s: number, u: number): [number, number, number] => {
    const f = s * (rows - 1);
    const seg = Math.min(rows - 2, Math.floor(f));
    const t = f - seg;
    const point = (r: number): Vec2 => {
      const col = (r + strand) % 2 === 0 ? -1 : 1;
      return [XC + col * GAP_X, Y0 + r * spacing];
    };
    const a = point(seg);
    const b = point(seg + 1);
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const z = zLace + (strand === 0 ? 0.014 : 0) + 0.024 * Math.sin(Math.PI * t);
    const g = close(u);
    return [x * g, y * g, z * g];
  };
  for (const strand of [0, 1]) {
    fx.ribbon({
      name: 'laces',
      segments: 20,
      path: lacePath(strand),
      width: (u) => laceWidth * close(u),
      alpha: keys([0, 1], [0.835, 1], [0.948, 0]),
      taper: () => 1,
      color: ['accent', 'core'],
      glow: soft ? 0.22 : 0.05,
    });
  }

  // ---- 6. Glints: warm four-point star sparkles that catch the eyelets one after another from the top down.
  const gHalfW = GAP_X + reach + 0.08;
  const gHalfH = ((rows - 1) * spacing) / 2 + reach + 0.08;
  fx.shape(bootGlints, {
    name: 'glints',
    dur: DURATION,
    facing: 'upright',
    pos: [XC, gridMidY, FRONT_Z + 0.08],
    size: [gHalfW, gHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: keys([0, 1], [0.86, 1], [0.95, 0]),
    glow: soft ? 0.85 : 0.2,
    p: {
      rows, spacing, gapX: GAP_X,
      step: Math.max(0.012, stagger),
      linger, reach, breadth: reach * 0.42,
      calm: calm ? 1 : 0,
    },
  });

  // ---- 7. Sparks: embers of the firelight shed around the eyelets as they catch, falling under real gravity.
  const sparkCount = Math.round(p.sparks * fx.intensity * (calm ? 0.35 : 1));
  if (sparkCount > 0) {
    const sparkAt = 0.05;
    const sparkEmit = calm ? 0.3 : Math.min(1.09, lastIgn + 0.02);
    fx.field({
      name: 'sparks',
      sprite: 'spark',
      at: sparkAt,
      count: sparkCount,
      emit: sparkEmit,
      life: calm ? [0.4, 0.65] : [0.26, 0.48],
      from3d: { shape: 'box', at: [XC, gridMidY, FRONT_Z + 0.1], w: GAP_X * 2 + 0.16, h: (rows - 1) * spacing + 0.24, d: 0.16 },
      from: { shape: 'box', at: [XC, gridMidY], w: GAP_X * 2 + 0.16, h: (rows - 1) * spacing + 0.24 },
      dir: -Math.PI / 2,
      spread: 1.25,
      tilt: 0.38,
      speed: calm ? [0.02, 0.12] : [0.08, 0.5],
      gravity: calm ? 0.5 : 2.2,
      gravityZ: 0.25,
      drag: 0.6,
      dragZ: 0.9,
      size: [0.036 * k, 0.075 * k],
      aspect: [1.3, 2.4],
      rot: [0, TAU],
      spin: [-3, 3],
      sizeOver: keys([0, 0.5], [0.12, 1], [0.6, 0.85], [1, 0]),
      alphaOver: keys([0, 0.1], [0.12, 1], [0.55, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.15,
    });
  }

  // ---- 8. Firelight motes: a few warm embers drifting up out of the firelight around the boot.
  const emberCount = Math.round((calm ? 6 : 12) * fx.intensity * (0.5 + 0.5 * fire));
  fx.field({
    name: 'firelight',
    sprite: 'mote',
    at: 0.0,
    count: emberCount,
    emit: calm ? 0.3 : 0.55,
    life: calm ? [0.55, 0.85] : [0.55, 1.0],
    from3d: { shape: 'box', at: [0.12, 0.42, 0.24], w: 1.15, h: 0.72, d: 0.5 },
    from: { shape: 'box', at: [0.12, 0.42], w: 1.15, h: 0.72 },
    dir: Math.PI / 2,
    spread: 1.7,
    tilt: 0.45,
    speed: [0.04, 0.22],
    gravity: -0.32,
    gravityZ: 0.18,
    drag: 0.45,
    dragZ: 0.7,
    size: [0.03 * k, 0.06 * k],
    rot: [0, TAU],
    spin: [-1.2, 1.2],
    sizeOver: keys([0, 0.45], [0.15, 1], [0.7, 0.78], [1, 0]),
    alphaOver: keys([0, 0.12], [0.14, 1], [0.66, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.88 : 0.12,
    flow: { strength: 0.1, scale: 0.4, scroll: 0.5, z: 0.08 },
  });

  // ---- 9. A point light for hosts that light the scene, flickering with the firelight.
  fx.light({
    name: 'firelight',
    color: 'primary',
    radius: 2.4 * k,
    pos: [0.18, gridMidY * 0.62, 0.34],
    intensity: (u) => 0.95 * fire * flick(u) * (0.35 + 0.65 * poolOpen(u)) * close(u),
  });

  // ---- Sound: a warm sparkle as the first eyelets catch, a chime as the run reaches the ankle.
  fx.sound('sparkle', { at: 0.06, pitch: 1.18, volume: 0.42 });
  fx.sound('chime', { at: 0.1 + lastIgn * 0.55, pitch: 1.12, volume: 0.22 });
}

export default defineEffect<Params>({
  id: 'light.firelight-boot-eyelets',
  title: 'Firelight sparkles down boot eyelets',
  category: 'light',
  use: 'Play over a laced leather boot by a hearth so warm firelight flickers on it and sparkles run down its brass eyelets from top to bottom.',
  find: {
    en: [
      'firelight sparkles down boot eyelets',
      'sparkles running down boot eyelets',
      'warm glints on boot lace eyelets',
      'firelight catching brass boot eyelets',
      'laced boot eyelet sparkle cascade',
      'hearth glints down a leather boot',
    ],
    zh: ['火光沿靴子鞋眼流下', '皮靴鞋带孔闪光', '火光映亮靴子铁环', '靴子金属孔火花', '壁炉光照亮靴子鞋眼'],
  },
  events: ['item.drop', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.28,
  extentMax: 1.5,
  center: [0.12, 0.6],
  kind: 'glints',
  objects: ['boot', 'eyelets', 'laces'],
  elemental: true,
  params: {
    rows: { default: 4, min: 3, max: 5, about: 'Number of eyelet rows down the boot front; each row has a left and right eyelet.' },
    spacing: { default: 0.19, min: 0.15, max: 0.195, about: 'Vertical gap between neighbouring eyelet rows.' },
    eyeletSize: { default: 0.078, min: 0.06, max: 0.09, about: 'Radius of each brass eyelet ring.' },
    glintReach: { default: 0.27, min: 0.17, max: 0.38, about: 'Length of the star glint rays at each lit eyelet.' },
    stagger: { default: 0.115, min: 0.08, max: 0.12, about: 'Seconds between one eyelet catching the sparkle and the next.' },
    linger: { default: 0.32, min: 0.22, max: 0.36, about: 'Seconds each glint burns before it fades.' },
    sparks: { default: 18, min: 0, max: 36, about: 'Sparkles shed from the eyelets as they light; 0 for none.' },
    firelight: { default: 0.85, min: 0.35, max: 1.25, about: 'Strength of the flickering firelight on the boot and the floor.' },
  },
  variants: {
    hearth: {
      about: 'A warm hearth fire lights the eyelets in amber and gold with a fuller glow and more shed sparks.',
      colors: ['#ffb347', '#8c3a14', '#ffd36b', '#fff4d8'],
      params: { firelight: 1.15, glintReach: 0.33, stagger: 0.12, linger: 0.34, sparks: 26 },
    },
    spirit: {
      about: 'A cool blue spirit-fire glimmer with smaller glints, a low quiet glow and only a few drifting embers.',
      colors: ['#8fd4ff', '#27406e', '#d6f2ff', '#ffffff'],
      params: { firelight: 0.45, glintReach: 0.2, stagger: 0.09, sparks: 8, eyeletSize: 0.08 },
    },
    rushed: {
      about: 'A quick bright run of big glints whipping down the eyelets in a single beat.',
      speed: 1.28,
      params: { stagger: 0.08, linger: 0.22, glintReach: 0.34, sparks: 24 },
    },
    tallBoot: {
      about: 'A tall boot with five pairs of broad eyelets and a long rich cascade of glints and sparks.',
      params: { rows: 5, spacing: 0.195, eyeletSize: 0.09, glintReach: 0.32, stagger: 0.11, linger: 0.34, sparks: 32, firelight: 1.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
