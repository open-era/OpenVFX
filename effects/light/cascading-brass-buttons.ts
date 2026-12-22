import { defineEffect, fall, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { brassButton, brassGlints, brassSheen } from '../../shapes/cascading-brass-buttons.ts';

type Params = 'buttons' | 'spacing' | 'radius' | 'reach' | 'breadth' | 'stagger' | 'linger' | 'sparks';

/** Total run in seconds; the cascade finishes just before it at every parameter end. */
const DURATION = 1.36;
/** Downward acceleration of the shed sparkle motes in units per second squared, tuned to the cascade's fall. */
const FALL_GRAVITY = 3.8;
const BUTTON_SEGMENTS = 20;

/**
 * Cross-section of a turned brass button, from the back centre out round the rolled rim and back in to a
 * gently domed boss. Each point is [radius, height toward the viewer].
 */
const BUTTON_PROFILE: readonly (readonly [number, number])[] = [
  [0, -0.34],
  [0.97, -0.34],
  [1, -0.1],
  [1, 0.2],
  [0.9, 0.34],
  [0.78, 0.24],
  [0.32, 0.22],
  [0, 0.28],
];

interface TurnedSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
  readonly normals: readonly number[];
}

/** Revolves a profile around the viewer axis into a closed solid lying in the effect's x-y plane (thickness along z). */
function turnedSolid(profile: readonly (readonly [number, number])[], segments: number): TurnedSolid {
  const last = profile.length - 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const rings: number[][] = [];
  const ringNormals: [number, number][] = profile.map((cur, j) => {
    const prev = profile[Math.max(0, j - 1)] ?? cur;
    const next = profile[Math.min(last, j + 1)] ?? cur;
    const dr = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dr, dz) || 1;
    // The outward normal of a surface of revolution along profile tangent (dr, dz) is (dz, -dr) in (radial, axial).
    return [dz / len, -dr / len];
  });
  for (let j = 0; j <= last; j += 1) {
    const [r, z] = profile[j]!;
    const [nr, nz] = ringNormals[j]!;
    if (r === 0) {
      positions.push(0, 0, z);
      normals.push(0, 0, nz >= 0 ? 1 : -1);
      rings.push([positions.length / 3 - 1]);
    } else {
      const row: number[] = [];
      for (let i = 0; i < segments; i += 1) {
        const a = (i / segments) * TAU;
        const c = Math.cos(a);
        const s = Math.sin(a);
        positions.push(r * c, r * s, z);
        normals.push(nr * c, nr * s, nz);
        row.push(positions.length / 3 - 1);
      }
      rings.push(row);
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < last; j += 1) {
    const r0 = profile[j]![0];
    const r1 = profile[j + 1]![0];
    const a = rings[j]!;
    const b = rings[j + 1]!;
    for (let i = 0; i < segments; i += 1) {
      const i1 = (i + 1) % segments;
      if (r0 === 0) {
        // Fan from the back or front pole.
        indices.push(a[0]!, b[i1]!, b[i]!);
      } else if (r1 === 0) {
        indices.push(a[i]!, a[i1]!, b[0]!);
      } else {
        indices.push(a[i]!, a[i1]!, b[i1]!);
        indices.push(a[i]!, b[i1]!, b[i]!);
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

const BUTTON_SOLID = turnedSolid(BUTTON_PROFILE, BUTTON_SEGMENTS);
/** Height of the highest point of the rim toward the viewer, as a share of the button radius. */
const FRONT = 0.34;

/** Shared builder for the normal and reduced-motion plays. In reduced motion (`calm`) all buttons rise together in one quiet sheen with smaller glints and only a few drifting motes. */
function cascade(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(6, Math.round(p.buttons)));
  const spacing = p.spacing;
  const radius = p.radius * k;
  const reach = (calm ? p.reach * 0.55 : p.reach) * k;
  const breadth = (calm ? p.breadth * 0.85 : p.breadth) * k;
  const stagger = calm ? 0 : p.stagger;
  const linger = calm ? DURATION * 0.86 : p.linger;
  const topRel = ((n - 1) / 2) * spacing;
  const halfH = topRel + reach + radius * 0.25 + 0.08;
  const halfW = Math.max(reach, radius * 1.3) + 0.1;
  // The glint sheets stand just in front of the buttons' raised rims.
  const quadZ = radius * FRONT + 0.02;
  const soft = fx.look.edge > 0.2;
  // The buttons fade out just after the last glint, so the run ends with the cascade rather than showing bare buttons.
  const cascadeEnd = (n - 1) * stagger + linger;
  const fadeA = Math.min(0.94, (cascadeEnd + 0.04) / DURATION);
  const fadeB = Math.min(1, (cascadeEnd + 0.3) / DURATION);
  const open = keys([0, 0], [0.055, 1], [fadeA, 1], [fadeB, 0]);
  const fadeOut = keys([0, 1], [fadeA, 1], [fadeB, 0]);

  // ---- 1. Buttons: a column of solid turned brass buttons standing upright in the world and facing the viewer.
  // Each is turned a little by hand and set at its own small depth so the row has real thickness when the camera turns.
  for (let i = 0; i < n; i += 1) {
    const y = topRel - i * spacing;
    const jx = fx.rand.range(-0.007, 0.007);
    const jz = fx.rand.range(-0.004, 0.004);
    const yaw = fx.rand.range(-0.07, 0.07);
    fx.mesh({
      name: 'buttons',
      space: 'view',
      geometry: BUTTON_SOLID,
      size: radius,
      pos: [jx, y, jz],
      tilt: yaw,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.72,
      emissive: 0.16,
      alpha: open,
      fallback: {
        shape: brassButton,
        spec: {
          pos: [jx, y, jz],
          size: radius,
          color: 'primary',
          color2: 'accent',
          color3: 'secondary',
          glow: 0,
          alpha: open,
          p: { rim: 0.2, boss: 0.3 },
        },
      },
    });
  }

  // ---- 2. Sheen: the warm pool of light and bright rim crescent that blooms on each button as its glint arrives.
  fx.shape(brassSheen, {
    name: 'sheen',
    dur: DURATION,
    facing: 'upright',
    pos: [0, 0, quadZ],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.1,
    alpha: fadeOut,
    p: { count: n, spacing, step: stagger, linger, radius, bloom: 1 },
  });

  // ---- 3. Glints: four-point stars that ignite one button after another, cascading top to bottom.
  fx.shape(brassGlints, {
    name: 'glints',
    dur: DURATION,
    facing: 'upright',
    pos: [0, 0, quadZ + 0.004],
    size: [halfW, halfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.2,
    alpha: fadeOut,
    p: { count: n, spacing, reach, breadth, step: stagger, linger },
  });

  // ---- 4. Sparks: sparkle motes let go around the top button that tumble down the row under gravity, born in a
  // small sphere around the button and spread in depth.
  const sparkCount = Math.round(p.sparks * k);
  if (sparkCount > 0) {
    const count = calm ? Math.max(1, Math.round(sparkCount * 0.4)) : Math.max(1, sparkCount);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0,
      count,
      emit: calm ? 0.5 : 0.32,
      life: calm ? [0.42, 0.78] : [0.32, 0.68],
      from: { shape: 'disc', r: radius * 0.7, at: [0, topRel] },
      flight: { from3d: { shape: 'sphere', at: [0, topRel, quadZ], r: radius * 0.62 } },
      dir: -Math.PI / 2,
      spread: calm ? 0.9 : 1.15,
      speed: calm ? [0.02, 0.1] : [0.05 * k, 0.3 * k],
      gravity: calm ? 0.5 : FALL_GRAVITY,
      drag: 0.18,
      wobble: { amp: radius * 0.22 * (calm ? 0 : 1), freq: 5.5 },
      size: [0.022 * k, 0.052 * k],
      aspect: [1.3, 2.2],
      sizeOver: fall(0.35),
      alphaOver: fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.8 : 0.15,
    });
  }

  // ---- Sound: a soft sparkle as the first button catches, a chime as the cascade reaches the last.
  fx.sound('sparkle', { at: 0.02, pitch: 1.28, volume: 0.3 });
  fx.sound('chime', { at: Math.max(0.02, (n - 1) * p.stagger + p.linger * 0.55), pitch: 1.08, volume: 0.18 });
}

export default defineEffect<Params>({
  id: 'light.cascading-brass-buttons',
  title: 'Glint cascading down brass buttons',
  category: 'light',
  use: 'Play over the front of a brass-buttoned coat or uniform when the wearer buttons up or a glamour passes, so its buttons catch the light one after another from top to bottom.',
  find: {
    en: [
      'glint cascading down brass buttons',
      'brass buttons catching light in sequence',
      'buttons flash down a coat',
      'shiny button row sparkle',
      'uniform button shimmer cascade',
      'gold buttons glint down the front',
    ],
    zh: ['金光沿黄铜纽扣流下', '纽扣依次闪光', '黄铜纽扣流光', '制服纽扣闪亮', '一排纽扣亮光'],
  },
  events: ['ui.ready', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.42,
  extentMax: 2.0,
  kind: 'glints',
  objects: ['buttons'],
  params: {
    buttons: { default: 5, min: 3, max: 6, about: 'Number of brass buttons in the column; rounded to a whole number.' },
    spacing: { default: 0.42, min: 0.36, max: 0.48, about: 'Vertical gap between neighbouring buttons.' },
    radius: { default: 0.15, min: 0.12, max: 0.17, about: 'Radius of each turned brass button.' },
    reach: { default: 0.44, min: 0.3, max: 0.6, about: 'Length of the longest ray of each four-point glint.' },
    breadth: { default: 0.18, min: 0.11, max: 0.26, about: 'Thickness at the root of the glint rays.' },
    stagger: { default: 0.14, min: 0.08, max: 0.18, about: 'Seconds between one button lighting and the next down the row.' },
    linger: { default: 0.32, min: 0.22, max: 0.38, about: 'Seconds each button holds its glint before it fades.' },
    sparks: { default: 12, min: 0, max: 24, about: 'Sparkle motes shed from the top as the glint falls, 0 for none.' },
  },
  variants: {
    silver: {
      about: 'Cool silver buttons catch crisp white glints with only a light scatter of sparks.',
      colors: ['#dfeaf5', '#7c8ea1', '#b9e4ff', '#ffffff'],
      params: { radius: 0.16, reach: 0.52, breadth: 0.15, sparks: 8 },
    },
    broad: {
      about: 'A stately broad column of larger brass buttons with long-held wide glints.',
      params: { buttons: 6, spacing: 0.46, radius: 0.17, reach: 0.58, breadth: 0.24, stagger: 0.12, linger: 0.38, sparks: 16 },
    },
    quickFlash: {
      about: 'A quick tight run of crisp small glints with a burst of extra sparks.',
      speed: 1.35,
      params: { spacing: 0.38, radius: 0.14, reach: 0.5, breadth: 0.21, stagger: 0.08, linger: 0.24, sparks: 22 },
    },
    slowRoll: {
      about: 'A slow rich golden cascade with long glints and a broad warm glow.',
      speed: 0.72,
      params: { buttons: 6, spacing: 0.44, radius: 0.16, reach: 0.56, breadth: 0.25, stagger: 0.16, linger: 0.36, sparks: 10 },
    },
  },
  build(fx) {
    cascade(fx, false);
  },
  reduced(fx) {
    cascade(fx, true);
  },
});
