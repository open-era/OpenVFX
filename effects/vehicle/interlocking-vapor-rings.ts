import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { jetCore, vaporJet } from '../../shapes/interlocking-vapor-rings.ts';

type Params = 'links' | 'reach' | 'radius' | 'stretch' | 'thickness' | 'twist' | 'jet' | 'puffs' | 'sparks' | 'mistSize';

// 2 s: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps) and a multiple of every
// particle layer's longest life (1 s and 0.5 s), so the loop closes without a seam.
const PERIOD = 2;
const RELEASE = 0.7;
// Where each vapor loop is born, just off the nozzle mouth.
const BIRTH_X = 0.34;

const wrap = (x: number): number => x - Math.floor(x);

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows the rings' roll and steady the jet. */
function linkedRings(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.28 : 1;
  const countRaw = Math.max(2, Math.min(4, Math.round(p.links)));
  // Calm motion keeps the same linked vapour chain with one fewer rolling link and a gentler turn.
  const count = calm ? Math.max(2, countRaw - 1) : countRaw;
  const reach = p.reach * k;
  const radius = p.radius * k;
  const thickness = p.thickness * k;
  const stretch = p.stretch;
  const twist = p.twist * motion;
  const jet = p.jet;
  const playPhase = fx.rand.next();

  // 1. Exhaust vapour body: an upright ray-marched box of thick steam along the jet, with the ordinary billowing
  //    cloud shape wherever ray marching is not available.
  const cloudHalfW = (0.5 + p.reach + p.radius * p.stretch * 0.85) * 0.5 * k;
  const cloudHalfH = (p.radius * 1.45 + 0.40) * k;
  fx.volume({
    name: 'vapor', material: 'steam', fallback: vaporJet,
    pos: [(cloudHalfW - 0.16 * k), 0.02 * k], size: [cloudHalfW, cloudHalfH],
    thickness: 0.85,
    density: 1.05, turbulence: 1.1, flow: 0.45 + 0.25 * motion,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.12 : 0,
    p: { phase: playPhase, scroll: 1, tight: flat ? 0.76 : 1 },
    close: { size: keys([0, 1], [0.32, 0.84], [0.85, 0], [1, 0]) },
  });

  // 2. Linked vapor loops: each loop is a wispy band (veil) wrapped around a brighter thread. Successive loops are
  //    rolled to opposite lean and meet end to end at the jet axis, so each one threads through the hole of the
  //    next like a chain of vapor links. Loop i runs a phase offset of i/count of the jet cycle, and every loop is
  //    born at the nozzle with zero width and dies downrange with zero width, so the cycle closes exactly.
  const env = keys([0, 0], [0.10, 1], [0.80, 1], [0.92, 0.48], [1, 0]);
  for (let i = 0; i < count; i++) {
    const rj = fx.rand.range(-1, 1);
    const pj = fx.rand.range(-1, 1);
    const sj = fx.rand.range(-1, 1);
    const off = i / count + 0.008 * rj;
    // Each link has its own lean, roll and scale, so any half-period or third-period permutation looks different.
    const lean = 0.62 * (i % 2 === 0 ? 1 : -1) * (1 - 0.08 * i) + 0.05 * rj;
    // Alternate links lean their planes in opposite directions: even links open wide toward the viewer, odd links
    // turn more edge-on and thread through them, so the chain reads in 2D as well as in 3D.
    const phi0 = (i % 2 === 0 ? -1.12 + 0.10 * Math.floor(i / 2) : 0.50 - 0.08 * Math.floor(i / 2)) + 0.10 * pj;
    const scale = 1 + 0.06 * sj;
    const spin0 = 0.7 * Math.sin(1.6 + i * 2.1 + pj);

      const loop = (radiusMul: number, sShift: number, u: number): ((s: number) => [number, number, number]) => {
      const ui = wrap(u - off);
      const prog = ui;
      const grow = 1 - Math.pow(1 - Math.min(1, prog * 1.06), 2.0);
      const b = radius * scale * radiusMul * (0.16 + 0.84 * grow);
      const a = b * stretch;
      const phi = phi0 + twist * 0.5 * Math.sin(Math.PI * prog) + sShift * 0.25;
      const leanNow = lean * (0.85 + 0.15 * Math.cos(Math.PI * prog));
      const nlen = Math.hypot(leanNow, Math.cos(phi), Math.sin(phi));
      const nx = leanNow / nlen, ny = Math.cos(phi) / nlen, nz = Math.sin(phi) / nlen;
      const e1x0 = 1 - nx * nx, e1y0 = -nx * ny, e1z0 = -nx * nz;
      const e1l = Math.hypot(e1x0, e1y0, e1z0);
      const ax = e1x0 / e1l, ay = e1y0 / e1l, az = e1z0 / e1l;
      const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
      const cx = BIRTH_X + reach * Math.pow(prog, 0.92);
      const cy = 0.03 * Math.sin(TAU * prog * 2 + i * 1.4 + playPhase * 6) * prog;
      const cz = 0.07 * Math.sin(TAU * prog + i * 1.3 + playPhase * 6) * prog;
      const turn = spin0 + twist * 2.2 * prog + sShift;
      return (s: number): [number, number, number] => {
        const theta = TAU * s + turn;
        const lump = 1 + 0.055 * Math.sin(3 * theta + i * 1.7 + prog * 3) + 0.03 * Math.sin(5 * theta - prog * 4 + i);
        const ca = Math.cos(theta) * a * lump;
        const sa = Math.sin(theta) * b * (2 - lump);
        return [cx + ca * ax + sa * bx, cy + ca * ay + sa * by, cz + ca * az + sa * bz];
      };
    };

    // Outer veil: broad soft vapour band.
    const veilPath = (s: number, u: number) => loop(1.12, -0.12, u)(s);
    fx.ribbon({
      name: 'loops', path: veilPath, segments: 28,
      width: u => thickness * 3.0 * env(wrap(u - off)),
      taper: s => 0.78 + 0.34 * Math.sin(TAU * s * 3 + i * 1.9),
      color: ['secondary', 'secondary', 'primary', 'accent', 'primary', 'secondary', 'secondary'],
      alpha: soft ? 0.50 : 1,
      glow: soft ? 0.06 : 0,
      close: {
        size: keys([0, 1], [0.32, 0.82], [0.85, 0], [1, 0]),
        alpha: keys([0, 1], [0.35, 1], [0.82, 0], [1, 0]),
      },
    });

    // Inner thread: tighter bright core of the loop.
    const threadPath = (s: number, u: number) => loop(0.93, 0.14, u)(s);
    fx.ribbon({
      name: 'loops', path: threadPath, segments: 30,
      width: u => thickness * 1.6 * env(wrap(u - off)),
      taper: s => 0.74 + 0.38 * Math.sin(TAU * s * 2 + i * 2.3 + 0.7),
      color: ['primary', 'accent', 'core', 'accent', 'primary'],
      alpha: soft ? 0.78 : 1,
      glow: soft ? 0.22 : 0,
      close: {
        size: keys([0, 1], [0.32, 0.82], [0.85, 0], [1, 0]),
        alpha: keys([0, 1], [0.35, 1], [0.82, 0], [1, 0]),
      },
    });
  }

  // 3. Soft vapour puffs shed from the nozzle, riding the jet into the linked loops and dispersing.
  fx.field({
    name: 'mist', sprite: 'puff', material: 'steam',
    rate: p.puffs * fx.intensity,
    life: [0.5, 1],
    from3d: { shape: 'cone', r: 0.34 * k, h: 0.55 * k, at: [0.06, 0, 0] },
    dir: 0, tilt: 0,
    speed: [0.85 * p.reach * k * (calm ? 0.65 : 1), 1.75 * p.reach * k * (calm ? 0.65 : 1)],
    drag: 1.25,
    gravity: -0.5,
    flow: { strength: 0.2 * motion, scale: 0.7, scroll: 0.5 * motion, z: 0.18 * motion },
    size: [p.mistSize * 0.55 * k, p.mistSize * k],
    sizeOver: keys([0, 0.55], [0.16, 1], [0.65, 1.1], [1, 1.28]),
    alpha: soft ? 0.62 : 1,
    alphaOver: keys([0, 0], [0.07, 1], [0.58, 0.88], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: soft ? 0.14 : 0,
    close: { size: keys([0, 1], [0.38, 0.78], [0.85, 0], [1, 0]) },
  });

  // 4. Hot condensation sparks thrown off the nozzle and dragged back by the vapour.
  fx.sprites({
    name: 'sparks', sprite: 'spark',
    rate: p.sparks * fx.intensity,
    life: [0.25, 0.5],
    from: { shape: 'disc', r: 0.12 * k, at: [0.05, 0] },
    flight: { from3d: { shape: 'sphere', at: [0.06, 0, 0], r: 0.1 * k }, dragZ: 1.6 },
    dir: 0, spread: 0.42,
    speed: [(calm ? 1.1 : 1.6) * k, (calm ? 2.3 : 3.4) * k],
    drag: 1.6, gravity: 0.65,
    size: [0.035 * k, 0.075 * k],
    aspect: [1.8, 3.4], rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.9], [1, 0]),
    glow: 0.85,
    close: { size: keys([0, 1], [0.4, 0.78], [0.85, 0], [1, 0]) },
  });

  // 5. Hot thruster core: the nozzle throat ring and the short bright plume at the origin.
  fx.shape(jetCore, {
    name: 'jet', facing: 'upright', pos: [0.40 * k, 0.02 * k], size: [0.55 * k, 0.27 * k],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.42 : 0.22,
    p: { power: jet, phase: playPhase },
    close: { size: keys([0, 1], [0.35, 0.86], [0.85, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.32 });
}

export default defineEffect({
  id: 'vehicle.interlocking-vapor-rings',
  title: 'Interlocking thruster vapor rings',
  category: 'vehicle',
  use: 'Place at a thruster nozzle pointing +x so its exhaust threads a chain of interlocked vapor loops downrange, and stop it when thrust cuts.',
  find: {
    en: ['interlocking thruster vapor rings', 'linked exhaust vapor loops', 'chain of smoke rings', 'threaded mist rings jet', 'vapor loop chain'],
    zh: ['交错的推进器蒸汽环', '相互套叠的尾气环', '链式烟雾环', '喷口交错蒸汽圈'],
  },
  events: ['fire.burn'],
  elemental: true,
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 1.9, extentMax: 3.05, center: [1.6, 0.03],
  kind: 'vapour', objects: [],
  params: {
    links: { default: 3, min: 2, max: 4, about: 'Number of vapor loops that link and thread along the jet, rounded to a whole number.' },
    reach: { default: 2.05, min: 1.35, max: 2.6, about: 'Distance the linked loops travel downrange from the nozzle in units.' },
    radius: { default: 0.6, min: 0.42, max: 0.78, about: 'Half height of each vapor loop in units.' },
    stretch: { default: 1.35, min: 1.05, max: 1.75, about: 'Elongation of each loop along the jet axis.' },
    thickness: { default: 0.19, min: 0.10, max: 0.27, about: 'Thickness of the vapour bands that draw each loop.' },
    twist: { default: 1.0, min: 0.35, max: 1.75, about: 'How far the linked loops roll and turn as they travel.' },
    jet: { default: 0.75, min: 0.5, max: 1.5, about: 'Reach and heat of the hot core jet at the nozzle.' },
    puffs: { default: 22, min: 8, max: 44, about: 'Soft vapour puffs shed from the nozzle each second.' },
    sparks: { default: 14, min: 6, max: 28, about: 'Hot condensation sparks thrown off the jet each second.' },
    mistSize: { default: 0.16, min: 0.1, max: 0.24, about: 'Size of the largest soft vapour puff in units.' },
  },
  variants: {
    afterburner: {
      about: 'A hot copper afterburner with four tight fast loops and a long bright core.',
      speed: 1.25, colors: ['#ff9a3c', '#c43b2a', '#fff0b0', '#ffffff'],
      params: { links: 4, reach: 2.45, thickness: 0.13, twist: 1.4, jet: 1.3, puffs: 16, sparks: 24 },
    },
    cryoVent: {
      about: 'A slow thick spill of cold pale steam rolling two broad loops at a low idle.',
      speed: 0.72, colors: ['#9fe7ff', '#3c74b8', '#e8fbff', '#ffffff'],
      params: { links: 2, radius: 0.72, thickness: 0.22, twist: 0.55, reach: 1.6, jet: 0.65, puffs: 34, mistSize: 0.2 },
    },
    ionChain: {
      about: 'Four thin violet ion hoops ring without the exhaust cloud for a sleek energy engine.',
      colors: ['#7d5bff', '#22d3ee', '#e9d5ff', '#ffffff'],
      parts: { vapor: { off: true } },
      params: { links: 4, radius: 0.5, thickness: 0.1, stretch: 1.55, twist: 1.7, reach: 2.3, puffs: 10, sparks: 26, mistSize: 0.12 },
    },
  },
  build(fx) { linkedRings(fx, false); },
  reduced(fx) { linkedRings(fx, true); },
});
