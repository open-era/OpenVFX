import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { orbitRings } from '../../shapes/orbit.ts';

type Params = 'rings' | 'motes' | 'radius' | 'speed' | 'tilt' | 'moteSize' | 'tail' | 'ringWidth' | 'coreGlow' | 'flyOff';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
// Seconds the opening takes. Standing shapes start here, after `attack` (0.22 s), so there is no hand-off jump.
const OPEN = 0.28;
// Seconds the closing takes after stop(): rings widen and fade/thin while motes detach and fly off.
const RELEASE = 0.65;
// Base ellipse radius inside the orbitRings quad: leaves generous margin so glow never clips against the quad border.
const RING_UV = 0.72;
// Relative angular speeds of up to 5 crossing rings: distinct paces and alternating directions read as living magic.
const RING_PACE = [1.0, -1.28, 0.78, -0.92, 1.45] as const;

interface RingGeom {
  ang: number;
  cosA: number;
  sinA: number;
  rScale: number;
  tScale: number;
  omega: number;
}

interface OrbitMote {
  ring: number;
  theta: number;
  r: number;
  x: number;
  y: number;
  z: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  detached: boolean;
  tx: number[];
  ty: number[];
  tz: number[];
  tpz: number[];
}

interface SimState {
  motes: OrbitMote[];
  built: boolean;
  rng: Rng;
}

function makeRings(count: number, roll: number, tilt: number, speed: number): RingGeom[] {
  const list: RingGeom[] = [];
  for (let i = 0; i < count; i += 1) {
    const ang = roll + 0.42 + (i * Math.PI) / count;
    const rScale = 1 + 0.06 * Math.cos(i * 1.9);
    const tScale = Math.max(0.14, Math.min(0.85, tilt * (1 + 0.14 * Math.sin(i * 2.3 + 1.0))));
    const omega = (RING_PACE[i] ?? 1) * speed * (TAU / PERIOD);
    list.push({ ang, cosA: Math.cos(ang), sinA: Math.sin(ang), rScale, tScale, omega });
  }
  return list;
}

function project(g: RingGeom, radius: number, theta: number): [number, number, number] {
  const a = radius * g.rScale;
  const b = a * g.tScale;
  const lx = a * Math.cos(theta);
  const ly = b * Math.sin(theta);
  return [lx * g.cosA - ly * g.sinA, lx * g.sinA + ly * g.cosA, -Math.sin(theta)];
}

/** Shared builder for full motion and reduced motion (`calm`: slow, serene orbits, no shake or zoom). */
function make(fx: Fx<Params>, calm: boolean): void {
  const ringCount = Math.max(1, Math.min(5, Math.round(fx.p.rings)));
  const motesPerRing = Math.max(1, Math.min(5, Math.round(fx.p.motes)));
  const R = fx.p.radius;
  const speed = fx.p.speed * (calm ? 0.28 : 1);
  const tilt = fx.p.tilt;
  const moteScale = fx.p.moteSize;
  const tailLen = fx.p.tail > 0 ? Math.max(1, Math.min(calm ? 3 : 9, Math.round(fx.p.tail))) : 0;
  const ringWidth = fx.p.ringWidth;
  const coreGlow = fx.p.coreGlow > 0 ? 0.13 + 0.935 * fx.p.coreGlow : 0;
  const flyOff = fx.p.flyOff * (calm ? 0.55 : 1);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  // Per-play random roll and sim seed so repeated plays have distinct orbital alignments and phases.
  const roll = fx.rand.range(-0.22, 0.22);
  const simSeed = fx.rand.int(0x7fffffff);
  const geom = makeRings(ringCount, roll, tilt, speed);

  const quad = R / RING_UV;
  // Width in uv units: delicate luminous threads in soft themes, crisp clean arcs in toon and pixel.
  const baseWidth = (pixel ? 0.028 : flat ? 0.032 : 0.017) * (0.23 + 0.77 * ringWidth);
  const ringParams = {
    rings: ringCount,
    opening: OPEN,
    radius: RING_UV,
    tilt,
    width: baseWidth,
    dim: 0.28,
    bloom: soft ? 0.85 : 0,
    roll,
    shimmer: calm ? 0 : 1,
    flat: flat ? 1 : 0,
  };

  // Opening and closing curves for the rings: pop out on open, widen and thin cleanly away on stop.
  const openGrow = (u: number): number => 0.15 + 0.85 * ease.outBack(u);
  const widenEnd = 1 + 0.34 * flyOff;
  const ringClose = {
    // In flat themes the ring widens until p.width hits 0 at e = 0.56, then its invisible quad drops to 0 so nothing lingers.
    size: flat
      ? (e: number): number => (e < 0.6 ? 1 + (widenEnd - 1) * ease.outCubic(e / 0.6) : widenEnd * Math.max(0, 1 - (e - 0.6) / 0.16))
      : ramp(1, widenEnd, ease.outCubic),
    alpha: flat ? 1 : keys([0, 1], [0.24, 0.85], [0.78, 0]),
    p: { width: flat ? keys([0, 1], [0.18, 0.88], [0.56, 0]) : keys([0, 1], [0.22, 0.85], [0.74, 0]) },
  };

  // Centre glow curves: gentle breath per period, swells briefly and shrinks shut on stop.
  const breathe = pulse(1);
  const coreRadius = (soft ? 0.56 : pixel ? 0.19 : 0.16) * R * Math.sqrt(Math.max(0.01, coreGlow));
  const coreClose = {
    size: flat ? keys([0, 1], [0.15, 1.12], [0.52, 0]) : keys([0, 1], [0.18, 1.15], [0.72, 0]),
    alpha: flat ? 1 : keys([0, 1], [0.2, 0.9], [0.74, 0]),
  };

  // ---- Shared deterministic simulation for all orbiting motes & their tails.
  // Four sim layers share the exact same seed and step so back/front halves of tails and motes are depth-sorted
  // cleanly around the centre glow, while remaining independent named parts (`motes` and `tails`).
  const initSim = (): SimState => ({ motes: [], built: false, rng: new Rng(simSeed) });

  const stepSim = (s: SimState, dt: number, t: number, io: SimIo): void => {
    if (!s.built) {
      s.built = true;
      if (io.density <= 0) return;
      // Scale motes per ring smoothly with game density and intensity, keeping at least 1 per ring while density > 0.
      const perRing = Math.max(1, Math.min(8, Math.round(motesPerRing * io.density * Math.sqrt(io.intensity))));
      for (let ri = 0; ri < geom.length; ri += 1) {
        const g = geom[ri]!;
        const ringPhase = s.rng.angle();
        for (let mi = 0; mi < perRing; mi += 1) {
          const theta = ringPhase + (mi / perRing) * TAU + s.rng.range(-0.14, 0.14);
          const [x, y, z] = project(g, R * 0.15, theta);
          const pz = z * R * 0.15 * g.rScale;
          s.motes.push({
            ring: ri, theta, r: s.rng.next(), x, y, z, pz, vx: 0, vy: 0, vz: 0, detached: false, tx: [], ty: [], tz: [], tpz: [],
          });
        }
      }
    }

    const openFactor = t < OPEN ? openGrow(t / OPEN) : 1;
    const damp = Math.exp(-3.0 * dt);
    for (const m of s.motes) {
      const g = geom[m.ring]!;
      if (!io.stopped) {
        m.theta += g.omega * dt;
        const [nx, ny, nz] = project(g, R * openFactor, m.theta);
        m.x = nx;
        m.y = ny;
        m.z = nz;
        m.pz = nz * R * openFactor * g.rScale;
      } else {
        if (!m.detached) {
          m.detached = true;
          // Exact tangential orbital velocity plus an outward kick from the widening ring in 3D.
          const a = R * openFactor * g.rScale;
          const b = a * g.tScale;
          const dlx = -a * Math.sin(m.theta) * g.omega;
          const dly = b * Math.cos(m.theta) * g.omega;
          const vtx = dlx * g.cosA - dly * g.sinA;
          const vty = dlx * g.sinA + dly * g.cosA;
          const vtz = -a * Math.cos(m.theta) * g.omega;
          const tanMag = Math.hypot(vtx, vty);
          const maxTan = (1.35 + 0.4 * R) * flyOff;
          const tanScale = tanMag > 1e-4 ? Math.min(tanMag, maxTan) / tanMag : 0;
          const dist = Math.hypot(m.x, m.y) || 1;
          const radKick = (1.05 + 0.42 * R) * flyOff * (0.85 + 0.35 * m.r);
          m.vx = vtx * tanScale * 0.65 + (m.x / dist) * radKick;
          m.vy = vty * tanScale * 0.65 + (m.y / dist) * radKick;
          m.vz = vtz * tanScale * 0.55 + m.z * radKick * 0.85;
        }
        // Real game forces: gentle upward buoyancy scaled by io.gravity, plus wind along x.
        m.vx += io.wind * dt;
        m.vy += (0.9 * io.gravity + fx.look.lift) * dt;
        m.vx *= damp;
        m.vy *= damp;
        m.vz *= damp;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.pz += m.vz * dt;
        if (io.floor && m.y < io.floor.y) {
          m.y = io.floor.y;
          m.vy = Math.abs(m.vy) * io.floor.bounce;
          m.vx *= 1 - io.floor.friction;
          m.vz *= 1 - io.floor.friction;
        }
      }
      // Record path history for curved 3D tails while orbiting and during fly-off.
      m.tx.unshift(m.x);
      m.ty.unshift(m.y);
      m.tz.unshift(m.z);
      m.tpz.unshift(m.pz);
      if (m.tx.length > 22) {
        m.tx.pop();
        m.ty.pop();
        m.tz.pop();
        m.tpz.pop();
      }
    }
  };

  /** Remaining life multiplier (1 while orbiting, holds briefly as motes fly off, then shrinks cleanly to 0 before RELEASE). */
  const moteFade = (m: OrbitMote, t: number, io: SimIo): number => {
    const intro = t < OPEN ? 0.25 + 0.75 * ease.out(t / OPEN) : 1;
    if (!io.stopped) return intro;
    // In flat themes, shrink cleanly to 0 before the release env drops below pixel's 0.6 solid threshold (no checkerboards).
    const vanishAt = flat ? RELEASE * (0.36 + 0.08 * m.r) : RELEASE * (0.72 + 0.12 * m.r);
    const p = io.sinceStop / vanishAt;
    if (p >= 1) return 0;
    const hold = p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65;
    return intro * (flat ? Math.sqrt(hold) : hold * hold);
  };

  const drawTails = (s: SimState, pen: Pen, t: number, io: SimIo, front: boolean): void => {
    if (tailLen <= 0) return;
    // Dense 1-tick steps in soft & toon merge into a continuous tapered comet wake; pixel uses crisp spaced dots.
    const steps = pixel ? Math.min(tailLen, 5) : tailLen * 2;
    const stride = pixel ? 2 : 1;
    for (const m of s.motes) {
      const life = moteFade(m, t, io);
      if (life > 0.005) {
        const limit = Math.min(steps, Math.floor((m.tx.length - 1) / stride));
        for (let ti = 1; ti <= limit; ti += 1) {
          const idx = ti * stride;
          const tz = m.tz[idx]!;
          const onSide = front ? tz >= 0 : tz < 0;
          if (onSide) {
            const frac = 1 - ti / (steps + 1);
            const depth = (tz + 1) * 0.5;
            const dSize = 0.68 + 0.38 * depth;
            const x = m.tx[idx]!;
            const y = m.ty[idx]!;
            const z = m.tpz[idx]!;
            if (soft) {
              const depthAlpha = 0.3 + 0.7 * depth;
              const sz = (0.054 + 0.02 * m.r) * moteScale * dSize * (0.25 + 0.75 * frac) * life;
              const col: Role = front && frac > 0.35 ? 'primary' : 'secondary';
              pen.mark({ x, y, z, size: sz * 2.15, sprite: 'glow', color: col, alpha: 0.52 * frac * depthAlpha * life, rand: m.r });
              pen.mark({ x, y, z, size: sz * 0.72, sprite: 'mote', color: front && frac > 0.55 ? 'core' : 'primary', alpha: 0.82 * frac * depthAlpha * life, glow: 1, rand: m.r });
            } else if (pixel) {
              const sz = 0.038 * moteScale * dSize * (0.45 + 0.55 * frac) * life;
              if (sz >= 0.014) {
                pen.mark({ x, y, z, size: sz, sprite: 'mote', color: front ? 'primary' : 'secondary', alpha: 1, glow: 0, rand: m.r });
              }
            } else {
              // Toon: solid tapered comet trail, full alpha (no muddy grey streaks), secondary behind / primary in front.
              const sz = (0.052 + 0.015 * m.r) * moteScale * dSize * (0.26 + 0.74 * frac) * life;
              if (sz >= 0.014) {
                pen.mark({ x, y, z, size: sz, sprite: 'mote', color: front ? 'primary' : 'secondary', alpha: 1, glow: 0, rand: m.r });
              }
            }
          }
        }
      }
    }
  };

  const head: Role = fx.recoloured('motes') ? 'accent' : 'primary';
  const drawMotes = (s: SimState, pen: Pen, t: number, io: SimIo, front: boolean): void => {
    for (const m of s.motes) {
      const onSide = front ? m.z >= 0 : m.z < 0;
      const life = onSide ? moteFade(m, t, io) : 0;
      if (life > 0.005) {
        const depth = (m.z + 1) * 0.5;
        const dSize = 0.68 + 0.38 * depth;
        const twinkle = calm ? 1 : 0.9 + 0.1 * Math.sin(t * 7.5 + m.r * TAU * 4);
        const baseSz = (0.078 + 0.026 * m.r) * moteScale * dSize * twinkle * life;

        if (soft) {
          const depthAlpha = 0.3 + 0.7 * depth;
          // Bold luminous outer halo + bright hot core light so motes stand out cleanly against the rings.
          pen.mark({
            x: m.x, y: m.y, z: m.pz, size: baseSz * 3.1, sprite: 'glow',
            color: front ? head : 'secondary', alpha: 0.72 * depthAlpha * life, rand: m.r,
          });
          pen.mark({
            x: m.x, y: m.y, z: m.pz, size: baseSz * 1.15, sprite: 'mote',
            color: front ? 'core' : 'primary', alpha: depthAlpha * life, glow: 1, rand: m.r,
          });
        } else if (pixel) {
          // Pixel: crisp bright block, core highlight at front crest, deeper secondary behind, shrinking cleanly on stop.
          const col: Role = !front ? 'secondary' : depth > 0.72 ? 'core' : head;
          pen.mark({ x: m.x, y: m.y, z: m.pz, size: baseSz * 0.88, sprite: 'mote', color: col, alpha: 1, glow: 0, rand: m.r });
        } else {
          // Toon: bold inked orb with bright inner core dot in front; smaller secondary orb behind.
          pen.mark({
            x: m.x, y: m.y, z: m.pz, size: baseSz * 1.05, sprite: 'mote',
            color: front ? head : 'secondary', alpha: 1, glow: 0, rand: m.r,
          });
          if (front && baseSz * 0.45 > 0.016) {
            pen.mark({ x: m.x, y: m.y, z: m.pz, size: baseSz * 0.45, sprite: 'mote', color: 'core', alpha: 1, glow: 0, rand: m.r });
          }
        }
      }
    }
  };

  // ====================================================================
  // BACK LAYERS (behind the centre glow / character body)
  // ====================================================================
  if (ringWidth > 0) {
    fx.shape(orbitRings, {
      name: 'rings', size: quad, facing: 'upright', pos: [0, 0, -0.07 * R],
      color: 'primary', color2: 'secondary', color3: fx.recoloured('rings') ? 'accent' : 'core', glow: soft ? 0.75 : 0,
      p: { ...ringParams, half: -1 }, close: ringClose,
    });
  }
  fx.sim<SimState>({
    name: 'tails',
    facing: 'upright',
    init: initSim,
    step: (s, dt, t, _rng, io) => stepSim(s, dt, t, io),
    draw: (s, pen, t, io) => drawTails(s, pen, t, io, false),
  });
  fx.sim<SimState>({
    name: 'motes',
    facing: 'upright',
    init: initSim,
    step: (s, dt, t, _rng, io) => stepSim(s, dt, t, io),
    draw: (s, pen, t, io) => drawMotes(s, pen, t, io, false),
  });

  // ====================================================================
  // CENTRE GLOW (sits at the nucleus between back and front orbits)
  // ====================================================================
  if (coreGlow > 0) {
    if (soft) {
      fx.shape(glow, {
        name: 'core', size: (u) => coreRadius * (0.94 + 0.12 * breathe(u)),
        color: 'primary', color2: 'core', glow: 1, alpha: (u) => (0.28 + 0.12 * breathe(u)) * Math.min(1.4, coreGlow),
        p: { power: 1.75 }, close: coreClose,
      });
    } else {
      // Flat themes: crisp solid pulsing nucleus orb, shrinking cleanly on stop (no alpha ghosts or checkerboards).
      fx.shape(disc, {
        name: 'core', size: (u) => coreRadius * (0.92 + 0.14 * breathe(u)),
        color: 'primary', color2: 'core', glow: 0, alpha: 1,
        p: { radius: 0.72, hole: -0.1, bloom: 0 }, close: coreClose,
      });
    }
  }

  // ====================================================================
  // FRONT LAYERS (in front of the centre glow / character body)
  // ====================================================================
  if (ringWidth > 0) {
    fx.shape(orbitRings, {
      name: 'rings', size: quad, facing: 'upright', pos: [0, 0, 0.07 * R],
      color: 'primary', color2: 'secondary', color3: fx.recoloured('rings') ? 'accent' : 'core', glow: soft ? 0.85 : 0,
      p: { ...ringParams, half: 1 }, close: ringClose,
    });
  }
  fx.sim<SimState>({
    name: 'tails',
    facing: 'upright',
    init: initSim,
    step: (s, dt, t, _rng, io) => stepSim(s, dt, t, io),
    draw: (s, pen, t, io) => drawTails(s, pen, t, io, true),
  });
  fx.sim<SimState>({
    name: 'motes',
    facing: 'upright',
    init: initSim,
    step: (s, dt, t, _rng, io) => stepSim(s, dt, t, io),
    draw: (s, pen, t, io) => drawMotes(s, pen, t, io, true),
  });

  // ====================================================================
  // OPENING & CLOSING SPARKS (subtle magical scatter on start and fly-off on stop)
  // ====================================================================
  fx.sprites({
    name: 'sparks', loop: false, sprite: 'flare', count: (calm ? 4 : 8) * k, emit: 0.12, life: [0.22, 0.36],
    from: { shape: 'ring', r: R * 0.45 }, speed: [1.2 * R, 2.4 * R], drag: 4.5, gravity: -0.7,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * R * (0.3 + 0.7 * p.u),
    size: [0.05 * moteScale, 0.08 * moteScale], sizeOver: bump(0.25), alphaOver: fade(0.1, 0.4),
    spin: calm ? 0 : [-4, 4], color: ['core', 'primary', 'accent'], glow: soft ? 1 : 0,
  });
  fx.sprites({
    name: 'sparks', when: 'stop', sprite: 'spark', count: (calm ? 5 : 12) * k, emit: 0.08, life: [0.26, 0.42],
    from: { shape: 'ring', r: R * 0.92 }, speed: [(1.1 + 0.5 * R) * flyOff, (1.8 + 0.8 * R) * flyOff],
    depthOffset: (p) => (p.r[3] - 0.5) * 2.0 * R * (0.4 + 0.6 * p.u),
    drag: 3.4, gravity: -0.9, size: [0.045 * moteScale, 0.075 * moteScale], aspect: soft ? [2.2, 3.6] : pixel ? 1 : [1.5, 2.4],
    sizeOver: keys([0, 0.7], [0.2, 1], [0.75, 0.7], [1, 0]), alphaOver: fall(0.35),
    color: ['core', 'primary', 'secondary'], glow: soft ? 1 : 0,
  });

  // ====================================================================
  // LIGHT, SOUND & CAMERA FEEL
  // ====================================================================
  fx.light({
    name: 'light', color: 'primary',
    intensity: (u) => (0.55 + 0.25 * breathe(u)) * Math.max(0.3, Math.min(1.5, coreGlow)),
    radius: R * 2.8 + 0.8,
    close: { alpha: keys([0, 1], [0.15, 1.15], [0.85, 0]) },
  });

  fx.sound('sparkle', { volume: 0.55, pitch: 1.05 });
  fx.sound('charge', { loop: true, volume: 0.35 });
  fx.sound('whoosh', { when: 'stop', volume: 0.55, pitch: 1.15 });
  if (!calm) {
    fx.feel({ zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'aura.orbit-motes',
  title: 'Orbiting motes',
  category: 'aura',
  kind: 'orbit',
  objects: [],
  use: 'Small lights circle a character or charged relic on tilted crossing rings, passing in front and behind until stopped, when the rings widen and the motes fly off.',
  find: {
    en: ['orbiting motes', 'orbit aura', 'mage aura', 'electron rings', 'spirit companion', 'charged relic', 'floating lights', 'arcane orbit'],
    zh: ['环绕光点', '轨道光环', '法师光环', '精灵环绕', '充能光效', '电子轨道'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.2,
  extentMax: 5.3,
  elemental: true,
  params: {
    rings: { default: 3, min: 1, max: 5, about: 'Number of tilted orbital rings crossing round the centre; rounded to a whole number.' },
    motes: { default: 3, min: 1, max: 5, about: 'Orbiting lights carried by each ring; rounded to a whole number.' },
    radius: { default: 1.15, min: 0.55, max: 2.3, about: 'Radius of the tilted orbits in units; 1.15 circles a character one unit wide.' },
    speed: { default: 1, min: -2.5, max: 2.5, about: 'Orbit pace in turns per 2 s loop; negative turns the rings the other way.' },
    tilt: { default: 0.38, min: 0.16, max: 0.78, about: 'How open the tilted ellipses appear: 0.16 is nearly edge-on, 0.78 is almost round.' },
    moteSize: { default: 1, min: 0.5, max: 2, about: 'Size of the orbiting motes and their short tails.' },
    tail: { default: 5, min: 0, max: 9, about: 'Length of the luminous tail trailing behind each mote; 0 draws bare motes.' },
    ringWidth: { default: 1, min: 0, max: 2.5, about: 'Thickness of the tilted orbital rings; 0 hides the rings and leaves only the motes.' },
    coreGlow: { default: 1, min: 0, max: 2, about: 'Size and brightness of the faint glow sitting at the centre; 0 leaves the centre clear.' },
    flyOff: { default: 1, min: 0.3, max: 2, about: 'How far the rings widen and the motes fling outward when the aura stops.' },
  },
  variants: {
    arcane: {
      about: 'A mage\'s violet spell aura: four brisk, steep crossing rings with comet-tailed motes and a bright nucleus.',
      colors: ['#b46cff', '#4a1fa8', '#f0d8ff'],
      params: { rings: 4, motes: 3, tilt: 0.3, speed: 1.5, tail: 8, coreGlow: 1.4 },
    },
    spirit: {
      about: 'A calm cyan wisp companion: two wide, slow-drifting orbits with no ring lines, only bold glowing motes.',
      colors: ['#5ef2ff', '#1678a8', '#e6ffff'],
      params: { rings: 2, motes: 2, tilt: 0.62, speed: 0.65, moteSize: 1.45, tail: 7, coreGlow: 0.7 },
      parts: { rings: { off: true } },
    },
    charged: {
      about: 'A hyper-charged relic: five fast, tight golden rings swarming with sparks and a wide fly-off burst.',
      colors: ['#ffcf3c', '#c85a00', '#fff7cc'],
      params: { rings: 5, motes: 4, speed: 2.1, tilt: 0.34, ringWidth: 1.4, tail: 6, flyOff: 1.7 },
      pitch: 1.25,
    },
    solar: {
      about: 'A warm ember halo: fiery orange orbs circling slowly the other way on wide rings around a radiant heart.',
      colors: ['#ff6d2e', '#9e1900', '#ffe38a'],
      params: { rings: 3, motes: 2, radius: 1.5, tilt: 0.55, speed: -0.8, moteSize: 1.7, tail: 4, coreGlow: 1.8 },
    },
    mini: {
      about: 'A compact charm aura for an item or pickup: two small rings with brisk pinpoint motes and no centre glow.',
      params: { rings: 2, motes: 3, radius: 0.84, moteSize: 1.05, tail: 3, ringWidth: 1.25, coreGlow: 0 },
      parts: { core: { off: true } },
      volume: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
