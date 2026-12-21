import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'count' | 'size' | 'spread' | 'fall' | 'curl' | 'tumble' | 'glint';
interface Flake {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  birth: number; radius: number; phase: number; angle: number; spin: number;
  side: number; rest: boolean; color: Role;
}

function pour(fx: Fx<Params>, calm: boolean) {
  const { p, rand, intensity } = fx;
  const scale = Math.sqrt(intensity);
  // A contact shadow pools on the floor under the heap as it grows, then closes with the pile.
  const shadowRole: Role = fx.recoloured('shadow') ? 'secondary' : 'dark';
  const shadowW = 0.9 * p.spread * scale;
  const shadowGrow = (u: number) => ease.inOut(clamp01((u - 0.1) / 0.58)) * ease.inOut(clamp01((0.96 - u) / 0.18));
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: fx.duration,
    pos: [0, 0],
    size: [u => shadowW * shadowGrow(u), u => shadowW * 0.44 * shadowGrow(u)],
    color: shadowRole, color2: shadowRole, glow: 0,
    alpha: 0.36,
    p: { radius: 0.72, hole: -0.2, bloom: 0.5 },
  });

  // Fine sawdust motes fill the depth of the falling column with true spatial launches, so in three.js
  // the shower occupies the scene in 0..360 degrees; the 2D view projects the same box onto its plane.
  const dustHalf = p.spread * scale * 1.05;
  const dustDepth = p.spread * scale * 0.62;
  const dustTop = scale * (calm ? 0.95 : 2.42);
  const dustColors: Role[] = fx.recoloured('dust') ? ['primary', 'secondary', 'accent'] : ['core', 'gold', 'gold'];
  fx.field({
    name: 'dust', sprite: 'mote', count: Math.max(1, Math.round(p.count * 2 * intensity * (calm ? 0.45 : 1))),
    emit: 1.18,
    from3d: { shape: 'box', at: [0, dustTop, 0], w: 2 * dustHalf, h: scale * (calm ? 0.16 : 0.3), d: 2 * dustDepth },
    life: calm ? [0.3, 0.4] : [0.56, 0.68],
    speed: [0.05 * scale, (calm ? 0.12 : 0.3) * scale], drag: 1.4,
    gravity: 15 * p.fall * scale,
    flow: { strength: (calm ? 0.06 : 0.26) * scale, scale: 0.9, scroll: 1.6, z: (calm ? 0.02 : 0.14) * scale },
    size: [0.055 * p.size * scale, 0.12 * p.size * scale],
    sizeOver: u => ease.inOut(clamp01(u * 7)) * ease.inOut(clamp01((1 - u) / 0.25)),
    alphaOver: fade(0.1, 0.28),
    color: dustColors, glow: 0.35,
  });
  for (const name of ['splinters', 'curls', 'chips'] as const) {
    const rolled = name === 'curls';
    const fine = name === 'splinters';
    const count = p.count * intensity * (rolled ? 1 : fine ? 1.45 : 0.7);
    const colors: Role[] = fx.recoloured(name)
      ? ['primary', 'secondary', 'accent']
      : ['gold', 'gold', 'core'];
    const width = p.spread * scale * (rolled ? 1 : 1.22);
    const radius = p.size * scale * (rolled ? 1 : fine ? 0.34 : 0.63);
    const phase = rand.next();
    const depth = width * 0.62;
    const edge = fx.recoloured(name) ? 'accent' : 'core';
    const shade = fx.recoloured(name) ? 'secondary' : 'gold';

    fx.sim<Flake[]>({
      name,
      init: () => [],
      step(flakes, dt, t, rng, io) {
        const n = Math.round(count * io.density);
        if (!flakes.length) {
          for (let i = 0; i < n; i++) {
            // Offset successive drops to either side, narrowing the pour as the pile grows; each strip
            // also starts at its own depth across the falling column.
            const f = i / n;
            const side = rng.sign();
            flakes.push({
              birth: f * 1.18 + rng.range(0, 0.045),
              x: width * (2 * ((phase + i * 0.618) % 1) - 1) * (1 - f * 0.38),
              y: scale * (calm ? 0.9 : rng.range(2.22, 2.64)),
              z: depth * rng.range(-1, 1) * (1 - f * 0.38),
              vx: side * scale * rng.range(0.08, 0.55), vy: 0,
              vz: rng.range(-1, 1) * scale * 0.14,
              radius: radius * rng.range(0.72, 1.14), side, phase: rng.angle(),
              spin: side * rng.range(2.2, 5.5) * p.tumble * (calm ? 0.12 : 1),
              angle: rng.range(-1.1, 1.1), rest: false, color: colors[i % 3]!,
            });
          }
        }
        flakes.forEach(b => {
          if (t < b.birth || b.rest) return;
          const sway = Math.sin(b.phase + 8 * (t - b.birth)) * (calm ? 0.2 : 3);
          const drift = Math.sin(b.phase * 1.37 + 6.5 * (t - b.birth)) * (calm ? 0.15 : 2.4);
          b.vx += (sway * scale + io.wind - 2.8 * b.vx) * dt;
          b.vz += (drift * scale - 2.6 * b.vz) * dt;
          b.vy += (fx.look.lift - 15 * p.fall * scale * io.gravity - 1.4 * b.vy) * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.angle += b.spin * dt;

          // Only landed strips support new arrivals. Let their tapered ends overlap across the heap's floor.
          let surface = io.floor?.y ?? 0;
          for (const a of flakes) if (a.rest) {
            const dx = a.x - b.x;
            const dz = a.z - b.z;
            const overlap = 1 - Math.sqrt(dx * dx + dz * dz) / (a.radius + b.radius);
            if (overlap > 0) surface = Math.max(surface, a.y + a.radius * (overlap - 0.42));
          }
          const contact = surface + 0.46 * b.radius;
          if (b.y <= contact && b.vy < 0) {
            b.y = contact;
            b.vy *= -(io.floor?.bounce ?? 0.15);
            b.vx *= 1 - (io.floor?.friction ?? 0.48);
            b.vz *= 1 - (io.floor?.friction ?? 0.48);
            b.spin *= 0.4;
            b.angle = Math.asin(Math.sin(b.angle)) * 0.48;
            b.rest = b.vy < 0.36;
          }
        });
      },
      draw(flakes, pen, t) {
        // Draw back-to-front by depth so nearer strips sit over farther ones.
        const ordered = flakes.slice().sort((a, b) => a.z - b.z);
        ordered.forEach(b => {
          const age = t - b.birth;
          const stagger = Math.min(0.25, 0.17 * Math.abs(b.x));
          const life = ease.inOut(clamp01(age * 10)) * ease.inOut(clamp01((2.76 - t - stagger) / 0.48));
          if (life <= 0) return;
          const zn = Math.max(-1, Math.min(1, b.z / depth));
          // The 2D hosts clip mark depth beyond one host unit (about 0.012 effect units at 320 px), so depth
          // shows in the projection as a layered perspective scale and in the floor contact; the mark's own
          // depth is kept as a shallow relief so both views keep every strip.
          const z = zn * 0.009;
          const near = 1 + 0.1 * zn;
          const r = b.radius * life * near;
          const size = r / Math.sqrt(fx.look.chunk);
          const c = Math.cos(b.angle) * b.side;
          const s = Math.sin(b.angle) * b.side;
          const face = 0.76 + 0.24 * Math.cos(2 * b.angle + b.phase);
          const thickness = (fine ? 0.54 : 0.7) * face;
          pen.mark({ x: b.x, y: b.y, z, size: size * thickness, aspect: 1.45 / thickness,
            rot: b.angle, sprite: fine ? 'diamond' : 'square', color: b.color, glow: 0 });
          if (!rolled) return;
          const x = b.x + r * (0.97 * c - 0.36 * s);
          const y = b.y + r * (0.97 * s + 0.36 * c);
          const roll = size * p.curl;
          if (fx.look.edge > 0.2) {
            pen.mark({ x, y, z, size: roll * 1.14, aspect: 0.85, rot: b.angle, sprite: 'ring', color: shade, glow: 0 });
            pen.mark({ x: x - r * 0.23 * c, y: y - r * 0.23 * s, z, size: roll * 1.02, aspect: 0.88,
              rot: b.angle, sprite: 'ring', color: shade, glow: 0 });
          } else {
            pen.mark({ x, y, z, size: roll, aspect: 1.15, rot: b.angle, sprite: 'disc', color: shade, glow: 0 });
            pen.mark({ x: x + r * 0.25 * c, y: y + r * 0.25 * s, z, size: roll * 0.88, aspect: 0.68,
              rot: b.angle, sprite: 'disc', color: edge, glow: 0 });
            pen.mark({ x: x + r * 0.31 * c, y: y + r * 0.31 * s, z, size: roll * 0.48, aspect: 0.66,
              rot: b.angle, sprite: 'disc', color: shade, glow: 0 });
          }
          pen.mark({ x: b.x - r * (0.43 * c + 0.19 * s), y: b.y - r * (0.43 * s - 0.19 * c), z,
            size: size * 0.12, aspect: 6, rot: b.angle, sprite: 'diamond', color: edge, glow: 0.08 });
          const flash = Math.max(0, Math.cos(b.phase + age * 9)) ** 8;
          if (!b.rest && !calm && flash > 0.1) {
            pen.mark({ x, y: y + r * 0.35, z, size: size * p.glint * flash,
              sprite: 'star', color: 'core', glow: 0.65, rot: 0.22 });
          }
        });
      },
    });
  }
  fx.sound('sweep', { volume: 0.25, pitch: 0.82 });
  fx.sound('rain', { at: (calm ? 0.31 : 0.59) / Math.sqrt(p.fall), pitch: 1.5, volume: 0.32 });
}

export default defineEffect({
  id: 'ambient.falling-shavings',
  title: 'Falling wood shavings',
  category: 'ambient',
  use: 'Place at the foot of a workbench to collect curling wood shavings as a plane cuts across a board.',
  find: {
    en: ['falling wood shavings pile', 'curled wood chips', 'planer curls', 'sawdust heap'],
    zh: ['木刨花落下堆积', '卷曲木屑', '刨木花', '木屑堆'],
  },
  events: ['break.wood'],
  timing: 'once',
  duration: 2.9,
  extent: 1.86,
  extentMax: 2.35,
  center: [0, 1.25],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 20, min: 12, max: 28, about: 'Number of full curls with proportionate smaller chips.' },
    size: { default: 0.22, min: 0.13, max: 0.25, about: 'Size of each shaving and its rolled tip.' },
    spread: { default: 1.14, min: 0.78, max: 1.48, about: 'Half width of the falling stream.' },
    fall: { default: 1, min: 0.74, max: 1.5, about: 'Weight of the strips as they drop.' },
    curl: { default: 0.78, min: 0.45, max: 1.05, about: 'Radius of the roll at the end of each strip.' },
    tumble: { default: 1, min: 0.24, max: 1.75, about: 'Spin of each strip before it settles.' },
    glint: { default: 0.52, min: 0, max: 1.9, about: 'Size of highlights catching the light, 0 for none.' },
  },
  variants: {
    metal: {
      about: 'Bright steel turnings tumble quickly with sharp glints from their polished edges.',
      colors: ['#c4d7e5', '#658199', '#87ddfa', '#f5fdff'],
      params: { fall: 1.45, glint: 1.9, tumble: 1.6, curl: 0.72 },
    },
    cedar: {
      about: 'A handful of broad coppery curls falls slowly from a cedar board.',
      colors: ['#db844b', '#973d24', '#ffce84'],
      params: { size: 0.24, count: 13, curl: 1, spread: 0.85, fall: 0.8 },
    },
    sawdust: {
      about: 'Small pale flecks scatter widely from a saw cut.',
      colors: ['#efb864', '#ae7341', '#ffe5a1'],
      params: { size: 0.13, count: 28, spread: 1.48, glint: 0, curl: 0.45 },
    },
    clayCurls: {
      about: 'Matte red clay curls flutter down and settle in a loose pile beneath a pottery wheel.',
      colors: ['#c86b50', '#ae5037', '#d77b59'],
      parts: { splinters: { off: true }, chips: { off: true } },
      speed: 0.84,
      glow: 0,
      params: { size: 0.25, count: 14, spread: 1.24, fall: 0.76, tumble: 1.32, curl: 0.65, glint: 0 },
    },
    waxCurl: {
      about: 'A single pale wax shaving spirals slowly down on its own, with no chips or dust around it.',
      colors: ['#f0e6d2', '#8f7a56', '#fbf5e8', '#fffdf7'],
      parts: { splinters: { off: true }, chips: { off: true }, dust: { off: true } },
      density: 0.1,
      speed: 0.72,
      glow: 0.7,
      gravity: 0.15,
      params: { count: 12, size: 0.25, spread: 0.78, fall: 0.74, curl: 1.02, tumble: 1.4, glint: 0.35 },
    },
  },
  build(fx) { pour(fx, false); },
  reduced(fx) { pour(fx, true); },
});
