import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { plasmaBasin, plasmaFoam, plasmaSheet, spillway } from '../../shapes/plasma-runoff.ts';

const LIFT = 1.6;

function rectOutline(hw: number, hh: number, c: number): readonly (readonly [number, number])[] {
  const r = Math.min(c, hw * 0.2, hh * 0.2);
  return [
    [-hw + r, -hh], [hw - r, -hh], [hw, -hh + r], [hw, hh - r],
    [hw - r, hh], [-hw + r, hh], [-hw, hh - r], [-hw, -hh + r],
  ];
}

/** Flat organic 3D plasma puddle lying on z = 0 and extending forward (-away) from the wall base. */
function buildPoolSolid(halfW: number, depthFront: number, depthBack: number, h: number, segs = 14) {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    const id = positions.length / 3;
    positions.push(x, y, z);
    return id;
  };
  const yMid = (depthBack - depthFront) * 0.5;
  const ry = (depthBack + depthFront) * 0.5;
  const bc = add(0, yMid, 0);
  const tc = add(0, yMid, h);
  const bot: number[] = [];
  const top: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ruff = 1 + 0.08 * Math.sin(a * 5);
    const x = Math.cos(a) * halfW * ruff;
    const y = yMid + Math.sin(a) * ry * ruff;
    bot.push(add(x, y, 0));
    top.push(add(x, y, h));
  }
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    indices.push(bc, bot[k]!, bot[i]!);
    indices.push(tc, top[i]!, top[k]!);
    indices.push(bot[i]!, bot[k]!, top[k]!);
    indices.push(bot[i]!, top[k]!, top[i]!);
  }
  return { kind: 'custom' as const, positions, indices };
}

function cascade(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { width, height, thickness, bend, reach, pool, spray, pace } = fx.p as Record<'width' | 'height' | 'thickness' | 'bend' | 'reach' | 'pool' | 'spray' | 'pace', number>;
    const size = Math.max(height + 0.56, width * pool + 0.5, width + 0.92);
    const span = width / size;
    const rise = height / size;
    const radiance = fx.look.solid > 0 ? 0 : 0.6;
    const phase = (u: number) => calm ? 0.08 * Math.sin(2 * Math.PI * u) : u * Math.round(pace);
    const close = { size: keys([0, 1], [0.23, 0.86], [0.54, 0.36], [0.72, 0]) };
    const wallSeed = fx.rand.range(0, Math.PI * 2);

    // Lift so the wall stands solidly on y = 0 and the plasma puddle rests directly on the floor plane.
    const cy = height + 0.15;
    const back = cy * (2 - Math.sqrt(3));
    const wallDepth = 0.66;
    const frontFaceZ = -back + wallDepth * 0.5 + 0.02;
    const wallSolid = {
      kind: 'extrude' as const,
      depth: wallDepth,
      bevel: 0.032,
      outline: rectOutline((width + 0.57) * 0.94, height * 0.94, 0.08),
    };
    const poolSolid = buildPoolSolid(width * pool * 0.72, 0.46, 0.12, 0.022, 16);
    const meshBase = { variation: 0, spin: 0, speed: 0, lift: 0, drag: 0, gravity: 0, fallback: 'none' as const, close };

    // Solid 3D bevelled reactor spillway wall behind its tiled panel shader face.
    fx.mesh({
      ...meshBase, name: 'wall', pos: [0, back, cy], geometry: wallSolid, size: 1,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.24, emissive: 0.02,
    });
    fx.shape(spillway, {
      name: 'wall', facing: 'upright', pos: [0, cy, frontFaceZ], size,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { span: (width + 0.57) / size, height: rise }, close,
    });

    // Low 3D glowing floor pool spreading forward from the wall base, tucked cleanly inside the basin shader in 2D.
    fx.mesh({
      ...meshBase, name: 'pool', pos: [0, -frontFaceZ, 0.09], geometry: poolSolid, size: 1,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.15, emissive: 0.06,
      close: { size: keys([0, 1], [0.06, 0]) },
    });
    fx.shape(plasmaBasin, {
      name: 'pool', facing: 'upright', pos: [0, cy, frontFaceZ + 0.04], size,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.42,
      p: { span: span * pool, height: rise, phase, radiance }, close,
    });

    // 5 luminous 3D plasma ribbons arching forward off the top spillway lip down into the floor pool.
    for (let i = 0; i < 5; i++) {
      const inner = Math.abs(i - 2) < 1.6 ? 1 : 0;
      const a = wallSeed + i * 2.4;
      const baseX = (i - 2) * width * 0.46;
      const strandR = thickness * (0.52 + 0.2 * inner);
      fx.ribbon({
        name: 'plasma', segments: 14, close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.18, 0]) },
        path: (s, u): Vec3 => {
          const turn = Math.PI * 2 * phase(u);
          const depth = inner ? 1 : reach * (0.72 + 0.19 * Math.sin(a + turn));
          const run = s * depth;
          const flow = 13 * run - 2 * turn + a;
          const x = baseX + bend * (Math.sin(run * 9 + a) + 0.45 * Math.sin(flow));
          const y = cy + height - 2 * height * run;
          const archZ = 0.08 + 0.18 * Math.sin(Math.PI * s) + 0.14 * run * run;
          return [x, y, frontFaceZ + archZ];
        },
        width: strandR * 1.15,
        taper: s => 0.72 + 0.4 * Math.exp(-s * 6) + 0.18 * Math.sin(Math.PI * s),
        color: i % 2 ? ['accent', 'primary'] : ['primary', 'accent'],
        alpha: 0.62, glow: 0.24,
      });
    }

    fx.shape(plasmaSheet, {
      name: 'plasma', facing: 'upright', pos: [0, cy, frontFaceZ + 0.07], size,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.36,
      p: { span, height: rise, gauge: thickness / size, twist: bend / size, reach, phase, radiance }, close,
    });
    fx.shape(plasmaFoam, {
      name: 'spatter', facing: 'upright', pos: [0, cy, frontFaceZ + 0.14], size,
      color: 'primary', color2: 'accent', glow: 0.82,
      p: { span, height: rise, phase, spray: spray / size * (calm ? 0.5 : 1) }, close,
    });

    // 3D splashing plasma droplets bouncing off the pool impact line under gravity and wind.
    fx.sprites({
      name: 'spatter', sprite: 'drop', rate: (calm ? 4 : 10) * fx.intensity, life: [0.28, 0.52],
      from: { shape: 'line', from: [-width * 0.7, 0.16], to: [width * 0.7, 0.16] },
      depthOffset: (p) => frontFaceZ + 0.22 + (p.r[3] - 0.35) * 0.65 * p.u,
      flight: { from3d: { shape: 'sphere', r: 0.18, at: [0, 0.16, frontFaceZ + 0.26] }, tilt: 0.22, flowZ: 0.12 },
      dir: Math.PI / 2, spread: 1.05, speed: [0.85, 1.85], gravity: 6.2, drag: 0.8,
      size: [0.045, 0.09], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.65,
      alphaOver: calm ? undefined : keys([0, 0], [0.15, 0.9], [0.8, 0.6], [1, 0]),
      close: { size: keys([0, 1], [0.2, 0]) },
    });
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
  };
}

export default defineEffect({
  id: 'light.plasma-runoff',
  title: 'Glowing plasma pouring down a wall',
  category: 'light',
  use: 'Place at the centre of a leaking wall to send ribbons of hot plasma over the panels into a rippling pool.',
  find: {
    en: ['glowing plasma pouring down wall', 'luminous energy spill', 'reactor wall leak', 'liquid plasma cascade', 'neon runoff'],
    zh: ['发光等离子体沿墙流下', '反应堆泄漏', '流淌的能量瀑布', '霓虹液体溢出'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 2, release: 0.6, elemental: true,
  extent: 2.1, extentMax: 2.7, center: [0, LIFT], kind: 'liquid', objects: ['wall'],
  params: {
    width: { default: 0.91, min: 0.62, max: 1.2, about: 'Half the length of the seam feeding the streams.' },
    height: { default: 1.45, min: 1, max: 1.97, about: 'Half the height between the leaking seam and the pool.' },
    thickness: { default: 0.18, min: 0.105, max: 0.26, about: 'Radius of the flowing strands before they merge.' },
    bend: { default: 0.068, min: 0.018, max: 0.13, about: 'How far the plasma snakes sideways across a plate.' },
    reach: { default: 0.68, min: 0.35, max: 0.92, about: 'How far the two outer tongues hang down the wall.' },
    pool: { default: 1.37, min: 1.05, max: 1.66, about: 'Spread of the glowing puddle relative to the inlet.' },
    spray: { default: 0.37, min: 0.14, max: 0.61, about: 'Height of the splash crests where the streams meet the pool.' },
    pace: { default: 2, min: 1, max: 3, about: 'Whole pulses of liquid through the seam in each cycle.' },
  },
  variants: {
    meltdown: { about: 'A wide, fast curtain of molten fuel for a breached reactor.', colors: ['#ff661d', '#8c2844', '#ffbf28'], params: { width: 1.18, thickness: 0.255, reach: 0.9, pace: 3, spray: 0.56 } },
    trickle: { about: 'A slow narrow leak leaving short luminous fingers on the wall.', params: { width: 0.66, thickness: 0.11, reach: 0.38, spray: 0.19, pace: 1 }, speed: 0.7 },
    coolant: { about: 'A cold turquoise spill pooling across the base of a low conduit.', colors: ['#10dbcf', '#30369e', '#72ffab'], params: { height: 1.03, pool: 1.65, bend: 0.12, width: 1.08 } },
  },
  build: cascade(false),
  reduced: cascade(true),
});
