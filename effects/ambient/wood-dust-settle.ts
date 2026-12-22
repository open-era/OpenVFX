import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { buildBoardsSolid, sawnBoards } from '../../shapes/sawn-boards.ts';

type Control = 'count' | 'size' | 'span' | 'depth' | 'figure' | 'height' | 'speed' | 'drift';
const LIFT = 0.85;

export default defineEffect({
  id: 'ambient.wood-dust-settle',
  title: 'Fine dust settling on wood',
  category: 'ambient',
  use: 'Place at the centre of a wooden worktop or floor as the last dust from a disturbance settles into the grain.',
  find: {
    en: ['fine dust settling on wood', 'dust motes landing on floorboards', 'powder settling on a wooden table', 'sawdust coating timber planks', 'dusty workbench'],
    zh: ['细尘落在木头上', '浮尘飘落木地板', '木桌积灰', '木板上的尘埃', '木屑落在工作台上'],
  },
  events: ['footstep'],
  kind: 'motes', objects: ['boards'],
  timing: 'once', duration: 5, center: [0, 1.16 + LIFT], extent: 2.23, extentMax: 2.94,
  params: {
    count: { default: 138, min: 58, max: 210, about: 'Number of suspended grains, including the slower specks.' },
    size: { default: 0.054, min: 0.037, max: 0.076, about: 'Typical radius of a mote before it settles flat.' },
    span: { default: 2.15, min: 1.55, max: 2.76, about: 'Half span of the timber and the cloud above it.' },
    depth: { default: 0.83, min: 0.55, max: 1.04, about: 'Projected half depth of both boards together.' },
    figure: { default: 1, min: 0.55, max: 1.62, about: 'Tightness of the growth lines flowing around the knots.' },
    height: { default: 2.76, min: 1.46, max: 3.33, about: 'Height of the upper edge of the dust cloud.' },
    speed: { default: 0.95, min: 0.72, max: 1.52, about: 'Settling speed in still air, in units per second.' },
    drift: { default: 0.27, min: 0.04, max: 0.53, about: 'Sideways speed of air currents above the boards.' },
  },
  variants: {
    sawdust: { about: 'Fresh sawdust falls in a short dense shower onto a honey-coloured bench.',
      params: { count: 205, height: 1.55, speed: 1.48, size: 0.066, drift: 0.08 }, colors: ['#bf763b', '#512612', '#ffbe63', '#ffefbd'] },
    oldOak: { about: 'A sparse drift of pale dust hangs over dark, wide oak boards.',
      params: { span: 2.64, count: 69, speed: 0.74, drift: 0.46, figure: 0.68 }, colors: ['#95513a', '#311d25', '#da9e69', '#fff7db'] },
    shelf: { about: 'Fine powder settles in a narrow strip along a high shelf.',
      params: { depth: 0.55, span: 1.73, height: 3.22, size: 0.044, figure: 1.54, speed: 1.17 } },
    stoppedBelt: { about: 'Pale dust drifts down and comes to rest along a dark steel-grey conveyor belt that has stopped.',
      params: { count: 205, size: 0.055, span: 2.76, depth: 0.55, figure: 0.55, height: 1.78, speed: 1.48, drift: 0.07 },
      colors: ['#525a62', '#1b1f24', '#8b959e', '#f4eee0'] },
  },
  build(fx) {
    const { count, size, span, depth, figure, height, speed, drift } = fx.p as Record<Control, number>;
    const cut = fx.rand.next();
    const eddy = fx.rand.angle();
    const show = (u: number) => ease.smooth(clamp01(u * 14)) * ease.smooth(clamp01((0.977 - u) * 7));
    const cy = LIFT;
    const back = cy * (2 - Math.sqrt(3));
    const faceZ = -back + 0.02;
    const boardsSolid = buildBoardsSolid(span, depth, 0.34);
    fx.mesh({
      name: 'boards', pos: [0, back, cy], geometry: boardsSolid, size: show,
      variation: 0, spin: 0, speed: 0, lift: 0, drag: 0, gravity: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.18, emissive: 0, fallback: 'none',
    });
    fx.shape(sawnBoards, {
      name: 'boards', facing: 'upright', pos: [0, cy, faceZ], size: [u => span * show(u), u => depth * show(u)], glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { cut, figure },
    });

    // The two populations share the same sloping contact plane. Light grains follow
    // the eddy for longer; the coarser ones skid to a stop along the wood fibres.
    const calm = fx.reduced ? 0.54 : 1;
    const slope = 0.17 * depth / span;
    const flat = fx.look.solid > 0;
    for (const fine of [true, false]) {
      const amount = Math.round(count * fx.intensity * (fine ? 0.71 : 0.29));
      const resistance = fine ? 6 : 3.8;
      const weight = speed * resistance * (fine ? 0.91 : 1.34) * calm;
      fx.sim({
        name: fine ? 'powder' : 'flecks',
        init(rng) {
          return Array.from({ length: amount }, () => {
            const lane = rng.range(-0.46, 0.63);
            const x = span * (rng.range(-0.69, 0.69) + 0.12 * lane);
            const altitude = height * calm * rng.range(0.16, 1);
            return {
              lane, x, y: cy + lane * depth + slope * x + altitude, vx: 0, vy: 0, contact: -1,
              start: rng.range(0.02, 0.74), phase: rng.angle(), mass: rng.range(0.84, 1.17),
              radius: size * rng.range(0.66, 1.25) * (fine ? 0.85 : 1.13), tone: rng.next(),
            };
          });
        },
        step(dust, dt, t, _rng, io) {
          const n = Math.round(io.density * dust.length);
          for (let i = 0; i < n; i++) {
            const g = dust[i]!;
            if (g.contact >= 0 && t - g.contact < 0.32) {
              g.vx *= Math.exp(-dt * (fine ? 28 : 12));
              g.x += g.vx * dt;
              g.y = cy + g.lane * depth + slope * g.x;
            } else if (t >= g.start && g.contact < 0) {
              const air = 0.7 * Math.sin(eddy + 2.6 * t + g.y) + Math.cos(g.phase + 3.7 * t * g.mass);
              const damping = 1 + resistance * dt;
              g.vx = (g.vx + dt * (io.wind + drift * calm * resistance * air)) / damping;
              g.vy = (g.vy + dt * (fx.look.lift - weight * g.mass * io.gravity)) / damping;
              const before = g.y;
              g.x += dt * g.vx;
              g.y += dt * g.vy;
              const top = cy + depth * g.lane + g.x * slope;
              const onWood = Math.abs(g.x / span - 0.12 * g.lane) < 0.83 - 0.047 * g.lane;
              if (io.floor && before >= io.floor.y && g.y <= io.floor.y && (!onWood || io.floor.y >= top)) {
                g.y = io.floor.y;
                g.vy *= -io.floor.bounce;
                g.vx *= 1 - io.floor.friction;
              } else if (onWood && before >= top && g.y <= top) {
                g.contact = t;
                g.y = top;
              }
            }
          }
        },
        draw(dust, pen, t, io) {
          const n = Math.round(io.density * dust.length);
          const u = t / fx.duration;
          for (let i = 0; i < n; i++) {
            const g = dust[i]!;
            const age = t - g.start;
            const edge = clamp01((span - Math.abs(g.x)) / 0.28) * clamp01((g.y - cy + depth) / 0.29);
            const visibility = edge * ease.smooth(clamp01(age / 0.26)) * ease.smooth(clamp01((0.95 - g.tone * 0.09 - u) / 0.1));
            if (visibility > 0) {
              const landed = g.contact >= 0;
              const rest = landed ? ease.out(clamp01((t - g.contact) / 0.19)) : 0;
              const shimmer = 0.88 + 0.12 * Math.cos(g.phase + age * 4 * calm);
              const radius = g.radius * (flat ? 0.67 : fine ? 1.55 : 0.91);
              const scale = landed ? show(u) : 1;
              // Keep sim marks at z = 0 so gl2 ortho2d never clips them; 3D air-column depth is carried by the sprite layer below.
              pen.mark({
                x: g.x * scale, y: cy + (g.y - cy) * scale, size: radius * visibility * (shimmer * (1 - rest) + 0.54 * rest),
                sprite: fine ? 'mote' : 'disc', aspect: 1 + rest * 0.71, rot: Math.atan(slope),
                color: g.tone < 0.72 ? 'core' : fine || landed ? 'primary' : 'accent', glow: 0,
                alpha: flat ? 1 : visibility * (0.78 + 0.2 * g.tone),
              });
            }
          }
        },
      });
    }
    // Additional drifting motes with 3D depthOffset and flight (gl2 ignores sprite z automatically, keeping 2D full).
    fx.sprites({
      name: 'powder', sprite: 'mote', at: 0.1, emit: 3.4, count: Math.max(4, Math.round(count * 0.1 * fx.intensity * calm)),
      life: [0.9, 1.8],
      from: { shape: 'line', from: [-span * 0.65, cy + height * 0.52 * calm], to: [span * 0.65, cy + height * 0.52 * calm] },
      depthOffset: (p) => faceZ + (p.r[3] - 0.5) * depth * 1.1,
      flight: { from3d: { shape: 'sphere', r: 0.32, at: [0, cy + height * 0.48 * calm, faceZ] }, tilt: 0.14, flowZ: 0.12 },
      dir: -Math.PI / 2, spread: 0.45, speed: [0.15, 0.38], gravity: 0.45 * speed, drag: 1.5,
      size: [size * 0.65, size * 1.25], sizeOver: (u) => ease.smooth(clamp01(u * 4)) * ease.smooth(clamp01((1 - u) * 3)),
      color: ['core', 'primary'], glow: 0,
      alphaOver: flat ? undefined : (u) => 0.68 * ease.smooth(clamp01(u * 5)) * ease.smooth(clamp01((1 - u) * 3)),
    });
    fx.sound('whoosh', { volume: 0.045, at: 0.18 });
  },
});
