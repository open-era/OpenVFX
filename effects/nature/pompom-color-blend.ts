import { defineEffect, keys, TAU, type Role } from '../../core/index.ts';

type Controls = 'radius' | 'fibres' | 'overlap' | 'length' | 'fuzz' | 'sway' | 'depth' | 'blendGlow';

/** One loose fibre rooted inside a pompom: a radial direction, a curl direction and its own sway. */
interface Fibre {
  ux: number; uy: number; uz: number;
  kx: number; ky: number; kz: number;
  root: number;
  len: number;
  w: number;
  kink: number;
  wig: number;
  ph: number;
}

/** A downy under-tuft that gives a pompom its soft body without painting a flat disc. */
interface Tuft {
  x: number; y: number; z: number;
  size: number;
}

interface BlendTuft extends Tuft {
  role: Role;
}

const DURATION = 4;

export default defineEffect({
  id: 'nature.pompom-color-blend',
  title: 'Overlapping pompoms blend colors',
  category: 'nature',
  use: 'Place two fluffy pompoms touching so their loose fibres drift, overlap and take on a blended colour where the two balls cross.',
  find: {
    en: [
      'overlapping pompoms blend colors',
      'two fluffy pompoms color blend',
      'fibre balls overlapping colour mixing',
      'fuzzy pom poms cross colours',
      'tufted balls blending where they meet',
    ],
    zh: ['重叠的绒球混合颜色', '两个毛球重叠变色', '绒球重叠混色', '毛绒球融合颜色', '蓬松纤维球叠色'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  kind: 'motes',
  objects: [],
  extent: 1.85,
  extentMax: 2.75,
  params: {
    radius: { default: 0.6, min: 0.44, max: 0.72, about: 'Half-size of one pompom body before its loose fibres reach out.' },
    fibres: { default: 200, min: 120, max: 320, about: 'Number of fibres fuzzing each pompom.' },
    overlap: { default: 0.46, min: 0.2, max: 0.62, about: "How much of a pompom's width presses into the other." },
    length: { default: 0.42, min: 0.26, max: 0.6, about: 'How far the loose fibres reach past the body, relative to the radius.' },
    fuzz: { default: 0.5, min: 0.15, max: 0.9, about: 'Curl and wiggle of the individual fibres.' },
    sway: { default: 0.12, min: 0.02, max: 0.24, about: 'How far the two pompoms bob and breathe apart, in units.' },
    depth: { default: 0.54, min: 0.16, max: 1, about: 'Distance between the two pompom centres in depth, in units.' },
    blendGlow: { default: 0.55, min: 0.15, max: 1, about: 'Size and strength of the soft light and thick blend fibres where the pompoms overlap.' },
  },
  variants: {
    sunset: {
      about: 'Big coral and gold pompoms squash deeply together with a hot orange blend.',
      colors: ['#ff5c5c', '#ffd447', '#ff9a2e', '#fff6c9'],
      params: { overlap: 0.58, radius: 0.66, fibres: 270, blendGlow: 0.85 },
    },
    berry: {
      about: 'Two fuzzy magenta and blue tufts barely meet with short, tight fibres and a violet blend.',
      colors: ['#ff4f9a', '#4f7dff', '#b967ff', '#f4eaff'],
      params: { overlap: 0.28, radius: 0.56, length: 0.34, fibres: 190, depth: 0.4, sway: 0.08 },
    },
    orchard: {
      about: 'Small close-pressed teal and lime pompoms hover in deep overlap with a bright green blend.',
      colors: ['#2ec4b6', '#c7f464', '#7bf07a', '#f6ffe0'],
      params: { overlap: 0.62, radius: 0.48, depth: 0.32, fibres: 250, blendGlow: 0.9 },
      speed: 0.8,
    },
  },
  build(fx) {
    const { radius, fibres, overlap, length, fuzz, sway, depth, blendGlow } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const outer = R * (1 + length);
    const sep = outer * (2 - overlap);
    const dz = Math.min(depth * k, sep * 0.86);
    const dx = Math.sqrt(Math.max(0.012, sep * sep - dz * dz));
    const calm = fx.reduced ? 0.25 : 1;
    const soft = fx.look.solid === 0;
    const phA = fx.rand.next() * TAU;
    const phB = fx.rand.next() * TAU;
    const rollA = fx.rand.next() * TAU;
    const rollB = fx.rand.next() * TAU;
    const bob = sway * calm * k;
    const fuzzy = outer;
    const deep = fuzzy * 0.55;

    // Sample one pompom's fibres uniformly over the sphere, so any prefix still wraps the whole ball.
    const makeFibres = (): Fibre[] => Array.from({ length: Math.round(fibres) }, () => {
      const z = fx.rand.range(-1, 1);
      const a = fx.rand.angle();
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      const ux = r * Math.cos(a);
      const uy = r * Math.sin(a);
      // A curl direction perpendicular to the fibre's growth.
      let qx = fx.rand.range(-1, 1);
      let qy = fx.rand.range(-1, 1);
      let qz = fx.rand.range(-1, 1);
      const dot = qx * ux + qy * uy + qz * z;
      qx -= dot * ux;
      qy -= dot * uy;
      qz -= dot * z;
      const ql = Math.hypot(qx, qy, qz) || 1;
      return {
        ux, uy, uz: z,
        kx: qx / ql, ky: qy / ql, kz: qz / ql,
        root: fx.rand.range(0.5, 1),
        len: length * fx.rand.range(0.45, 1.0) * (fx.rand.next() > 0.88 ? 1.35 : 1),
        w: fx.rand.range(0.05, 0.095),
        kink: fx.rand.range(-1, 1),
        wig: fx.rand.range(0.4, 1),
        ph: fx.rand.next() * TAU,
      };
    });
    const pileA = makeFibres();
    const pileB = makeFibres();

    const makeTufts = (): Tuft[] => Array.from({ length: 44 }, () => {
      const z = fx.rand.range(-1, 1);
      const a = fx.rand.angle();
      const r = 0.72 * Math.sqrt(fx.rand.next());
      return { x: r * Math.sqrt(Math.max(0, 1 - z * z)) * Math.cos(a), y: r * Math.sqrt(Math.max(0, 1 - z * z)) * Math.sin(a), z: r * z, size: fx.rand.range(0.26, 0.44) };
    });
    const downA = makeTufts();
    const downB = makeTufts();
    const blendTufts: BlendTuft[] = Array.from({ length: 12 }, (_, i) => {
      const z = fx.rand.range(-1, 1);
      const a = fx.rand.angle();
      const r = 0.86 * Math.sqrt(fx.rand.next());
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      return {
        x: r * rr * Math.cos(a), y: r * rr * Math.sin(a), z: r * z,
        size: fx.rand.range(0.22, 0.36), role: i < 9 ? 'accent' : 'core',
      };
    });

    // Where the two pompoms sit and how their fibres are turned at effect time t (seconds).
    const frame = (t: number) => {
      const u = t / DURATION;
      const breathe = 1 + 0.05 * calm * Math.sin(TAU * u + phA);
      const hx = dx * 0.5 * breathe;
      const hz = dz * 0.5 * breathe;
      const a: [number, number, number] = [-hx, -0.1 * R + bob * 0.8 * Math.sin(TAU * 2 * u + phA), -hz];
      const b: [number, number, number] = [hx, 0.1 * R + bob * 0.8 * Math.sin(TAU * 2 * u + phB), hz];
      return {
        u, a, b,
        spinA: rollA + calm * (0.6 * Math.sin(TAU * u + phB) + 0.22 * Math.sin(TAU * 2 * u + phA)),
        spinB: rollB + calm * (0.6 * Math.sin(TAU * u + phA) + 0.22 * Math.sin(TAU * 2 * u + phB)),
      };
    };

    // Root and tip of one fibre in world space, curled and gently wiggling over the loop.
    const strand = (f: Fibre, c: [number, number, number], spin: number, u: number) => {
      const co = Math.cos(spin);
      const si = Math.sin(spin);
      const rx = f.ux * co - f.uz * si;
      const ry = f.uy;
      const rz = f.ux * si + f.uz * co;
      const kx = f.kx * co - f.kz * si;
      const ky = f.ky;
      const kz = f.kx * si + f.kz * co;
      const w0 = fuzz * (0.18 * f.kink + 0.14 * calm * Math.sin(TAU * 2 * u + f.ph));
      const w1 = fuzz * (0.55 * f.kink + 0.4 * calm * Math.sin(TAU * 2 * u + f.ph + 0.9) * f.wig);
      const root = [c[0] + R * (f.root * rx + w0 * kx), c[1] + R * (f.root * ry + w0 * ky), c[2] + R * (f.root * rz + w0 * kz)];
      const tip = [c[0] + R * ((f.root + f.len) * rx + w1 * kx), c[1] + R * ((f.root + f.len) * ry + w1 * ky), c[2] + R * ((f.root + f.len) * rz + w1 * kz)];
      return { root, tip };
    };

    // One fibre drawn as a stretched streak along its projected root-to-tip chord.
    const paintFibre = (
      pen: Parameters<Parameters<typeof fx.sim<object>>[0]['draw']>[1],
      f: Fibre, c: [number, number, number], spin: number, u: number, role: Role, widthMul: number, glow: number, floorY: number,
    ) => {
      const { root, tip } = strand(f, c, spin, u);
      const ddx = tip[0]! - root[0]!;
      const ddy = tip[1]! - root[1]!;
      const proj = Math.hypot(ddx, ddy);
      const mx = (root[0]! + tip[0]!) * 0.5;
      const my = (root[1]! + tip[1]!) * 0.5;
      const mz = (root[2]! + tip[2]!) * 0.5;
      if (my < floorY) return;
      const halfW = R * f.w * widthMul;
      if (proj < R * 0.05) {
        pen.mark({ x: mx, y: my, z: mz, size: halfW * 1.7, sprite: 'disc', color: role, alpha: 1, glow });
        return;
      }
      const aspect = Math.min(24, Math.max(1.2, proj * 0.5 / halfW));
      pen.mark({
        x: mx, y: my, z: mz, size: halfW, aspect, rot: Math.atan2(ddy, ddx),
        sprite: 'streak', color: role, alpha: 1, glow,
      });
    };

    // 1. pompoms: both fluffy balls in space, each fibre a short streak at its own depth. Their fibres keep
    // their own ball colour underneath; the blended pass draws the fibres that reach into the other ball.
    fx.sim({
      name: 'pompoms',
      init: () => ({}),
      step: () => {},
      draw(_s, pen, t, io) {
        const fr = frame(t);
        const scale = Math.sqrt(io.intensity) * io.density;
        const floorY = io.floor ? io.floor.y : -Infinity;
        const down = Math.max(0, Math.min(44, Math.round(44 * scale)));
        for (const [c, list, role] of [[fr.a, downA, 'primary'], [fr.b, downB, 'secondary']] as const) {
          if (soft && c[1] >= floorY) pen.mark({ x: c[0], y: c[1], z: c[2], size: R * 0.8, sprite: 'puff', color: role, alpha: 0.62, glow: 0.4 });
          for (let i = 0; i < down; i++) {
            const p = list[i]!;
            const y = c[1] + R * p.y;
            if (y >= floorY) {
              const orb = soft && i < 14;
              pen.mark({
                x: c[0] + R * p.x, y, z: c[2] + R * p.z,
                size: R * p.size, sprite: soft ? (orb ? 'mote' : 'puff') : 'disc', color: role,
                alpha: soft ? (orb ? 0.62 : 0.72) : 1, glow: orb ? 0.75 : 0.3,
              });
            }
          }
        }
        const balls = [
          [pileA, fr.a, fr.spinA, 'primary'],
          [pileB, fr.b, fr.spinB, 'secondary'],
        ] as const;
        for (const [pile, c, spin, role] of balls) {
          const n = Math.max(1, Math.min(pile.length, Math.round(pile.length * scale)));
          for (let i = 0; i < n; i++) paintFibre(pen, pile[i]!, c, spin, fr.u, role, 1, soft ? 0.5 : 0.15, floorY);
        }
      },
    });

    // 2. blend: every fibre that reaches inside the other pompom is repainted in the blended colour, turning
    // hot in the deep lens, and a soft luminous bloom gathers where the two balls overlap.
    fx.sim({
      name: 'blend',
      init: () => ({}),
      step: () => {},
      draw(_s, pen, t, io) {
        const fr = frame(t);
        const scale = Math.sqrt(io.intensity) * io.density;
        const widthMul = 1.4 + 0.7 * blendGlow;
        const floorY = io.floor ? io.floor.y : -Infinity;
        const mx = (fr.a[0] + fr.b[0]) * 0.5;
        const my = (fr.a[1] + fr.b[1]) * 0.5;
        const mz = (fr.a[2] + fr.b[2]) * 0.5;
        const apart = Math.hypot(fr.b[0] - fr.a[0], fr.b[1] - fr.a[1]);
        const lensR = Math.max(0.05 * R, fuzzy - apart * 0.5);
        if (soft && my >= floorY) {
          const grow = 0.72 + 0.56 * blendGlow;
          const strength = (0.5 + 0.5 * blendGlow) * (0.7 + 0.5 * blendGlow);
          for (const [mul, role, a] of [[2.2, 'accent', 0.09], [1.5, 'accent', 0.12], [0.85, 'core', 0.13]] as const) {
            pen.mark({
              x: mx, y: my, z: mz - 0.02 * R, size: lensR * mul * grow,
              sprite: 'glow', color: role, alpha: a * strength, glow: 0.9,
            });
          }
        }
        // The downy fluff that both balls press together takes the blended colour too.
        const blendN = Math.max(1, Math.min(12, Math.round(12 * scale)));
        const reach = Math.min(1, lensR / (0.35 * R));
        for (let i = 0; i < blendN; i++) {
          const b = blendTufts[i]!;
          const y = my + b.y * lensR * (soft ? 1.2 : 1.4);
          if (y >= floorY) {
            pen.mark({
              x: mx + b.x * lensR * (soft ? 1 : 0.78), y, z: mz + b.z * lensR,
              size: R * b.size * (soft ? 0.6 + 0.4 * reach : 0.45 + 0.3 * reach),
              sprite: soft ? 'puff' : 'disc', color: b.role,
              alpha: soft ? 0.66 : 1, glow: 0.45,
            });
          }
        }
        const pairs = [
          [pileA, fr.a, fr.b, fr.spinA],
          [pileB, fr.b, fr.a, fr.spinB],
        ] as const;
        for (const [pile, c, other, spin] of pairs) {
          const n = Math.max(1, Math.min(pile.length, Math.round(pile.length * scale)));
          for (let i = 0; i < n; i++) {
            const f = pile[i]!;
            const { root, tip } = strand(f, c, spin, fr.u);
            const mx = (root[0]! + tip[0]!) * 0.5;
            const my = (root[1]! + tip[1]!) * 0.5;
            const mz = (root[2]! + tip[2]!) * 0.5;
            const d = Math.hypot(mx - other[0]!, my - other[1]!, mz - other[2]!);
            if (d < fuzzy) {
              const role: Role = d < deep ? 'core' : 'accent';
              paintFibre(pen, f, c, spin, fr.u, role, widthMul, soft ? 0.72 : 0.3, floorY);
            }
          }
        }
      },
    });

    // 3. wisps: loose fibres shaken free of each pompom drift in every direction through the depth of the scene.
    const origins: [number, number, number][] = [
      [-dx * 0.5, -0.1 * R, -dz * 0.5],
      [dx * 0.5, 0.1 * R, dz * 0.5],
    ];
    const tints: readonly (readonly [Role, Role])[] = [['primary', 'accent'], ['secondary', 'accent']];
    for (let j = 0; j < 2; j++) {
      const c = origins[j]!;
      fx.field({
        name: 'wisps', sprite: 'mote',
        rate: 13 * k * (fx.reduced ? 0.7 : 1),
        life: [1, 2],
        from3d: { shape: 'sphere', at: [c[0], c[1], c[2]], r: outer * 0.62 },
        speed: [0.05 * k, 0.24 * k],
        gravity: -0.07 * k, drag: 0.45, dragZ: 0.35,
        size: [0.016 * k, 0.036 * k],
        sizeOver: keys([0, 0.2], [0.25, 1], [0.72, 0.84], [1, 0]),
        alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
        flow: { strength: 0.16 * k, scale: 0.5, scroll: 0.55, z: 0.08 },
        color: tints[j]!,
        glow: soft ? 0.5 : 0.25,
        close: { size: keys([0, 1], [0.34, 0]) },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.1, pitch: 0.78 });
  },
});
