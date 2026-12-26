import { defineEffect, keys, materialShape, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, SimIo, Vec2 } from '../../core/index.ts';
import { electricArc } from '../../shapes/arc.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'jag' | 'branchRate' | 'thickness' | 'reach' | 'crackle' | 'bow' | 'sparks' | 'nodeSize';

// Two seconds: exact whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.45;
const ATTACK = 0.04;

interface ArcSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  r: number;
  lastDrop: boolean;
}

interface SparkState {
  rng: Rng;
  sparks: ArcSpark[];
  owed: number;
  snapped: boolean;
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, the arc holds a steady gently bowed shape with no frantic crackle or stray branching,
 * electrodes pulse softly, and fewer sparks drift out gently.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const reach = fx.p.reach;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Live endpoint: tracks handle.aim(x, y) on every frame, falling back to [reach, 0] when no target is set.
  const endPt = (): Vec2 => fx.target ?? [reach, 0];
  const spanLen = (): number => Math.max(0.4, Math.hypot(endPt()[0], endPt()[1]));
  const spanAng = (): number => Math.atan2(endPt()[1], endPt()[0]);
  const endPt3 = (): [number, number, number] => {
    const [tx, ty] = endPt();
    return [tx, ty, 0];
  };
  const midPt = (): [number, number, number] => {
    const [tx, ty] = endPt();
    return [tx * 0.5, ty * 0.5, 0];
  };

  const jag = (): number => Math.max(0.04, fx.input('jag', fx.p.jag) + 0.14 * fx.look.jitter);
  const bow = (): number => (calm ? fx.p.bow * 0.35 : fx.p.bow);
  const thick = (): number => fx.input('thickness', fx.p.thickness) * k * (soft ? 1 : Math.sqrt(chunk));
  const hops = calm ? 0 : Math.max(2, Math.round(fx.p.crackle * PERIOD));
  const branchRate = calm ? 0 : fx.p.branchRate;

  // Quad sizing leaves enough room for the glow halo, sideways kinks, wandering bow, and side branches.
  const halo = 0.55 * k;
  const padX = (): number => halo + 0.35;
  const halfW = (): number => spanLen() * 0.5 + padX();
  const halfH = (): number => Math.max(1.1, jag() * 1.35 + bow() + (branchRate > 0 ? spanLen() * 0.28 * Math.min(1.5, branchRate) : 0) + halo + 0.25);

  // On stop, the arc snaps open from the middle outward (`keep: 1 -> 0`) and clears its quad before release ends.
  const snapKeep = keys([0, 1], [0.1, 0.92], [0.44, 0]);
  const snapSize = keys([0, 1], [0.47, 1], [0.54, 0]);
  const snapAlpha = keys([0, 1], [0.44, 1], [0.52, 0]);

  // ---- 1. Main crackling arc: hot core inside a soft glow, pinned to both ends and following target live.
  fx.shape(electricArc, {
    name: 'arc',
    pos: midPt,
    rot: spanAng,
    facing: 'upright',
    size: [halfW, halfH],
    ...materialShape('lightning'),
    glow: soft ? 0.95 : 0.15,
    p: {
      hw: halfW,
      hh: halfH,
      len: spanLen,
      width: thick,
      jag,
      bow,
      hops,
      offset: 0,
      main: 1,
      branch: 0,
      halo: halo * 0.72,
      glow: 1,
      keep: 1,
    },
    close: { size: snapSize, alpha: snapAlpha, p: { keep: snapKeep } },
  });

  // ---- 2. Companion electric filament: laid on the horizontal plane so the plasma weaves in both y and z.
  if (!calm) {
    fx.shape(electricArc, {
      name: 'filaments',
      pos: midPt,
      rot: spanAng,
      facing: 'floor',
      size: [halfW, halfH],
      color: 'core',
      color2: 'accent',
      color3: 'secondary',
      alpha: soft ? 0.72 : 1,
      glow: soft ? 0.9 : 0.15,
      p: {
        hw: halfW,
        hh: halfH,
        len: spanLen,
        width: () => thick() * (soft ? 0.54 : 0.72),
        jag: () => jag() * 1.15,
        bow: () => -bow() * 0.85,
        hops,
        offset: 1.7,
        main: 1,
        branch: 0,
        halo: halo * 0.65,
        glow: 0.7,
        keep: 1,
      },
      close: { size: snapSize, alpha: snapAlpha, p: { keep: snapKeep } },
    });
  }

  // ---- 3. Occasional dying side branches splitting off the main arc path along a diagonal 3D plane.
  if (branchRate > 0.01) {
    fx.shape(electricArc, {
      name: 'branches',
      pos: midPt,
      rot: spanAng,
      facing: [0, 0.72, 0.69],
      size: [halfW, halfH],
      ...materialShape('lightning'),
      glow: soft ? 0.9 : 0.15,
      p: {
        hw: halfW,
        hh: halfH,
        len: spanLen,
        width: thick,
        jag,
        bow,
        hops,
        offset: 0,
        main: 0,
        branch: branchRate,
        halo: halo * 0.7,
        glow: 0.85,
        keep: 1,
      },
      close: { size: snapSize, alpha: snapAlpha, p: { keep: snapKeep } },
    });
  }

  // ---- 3b. Live 3D ribbon core connecting both electrodes with crackling y/z kinks.
  const arcSeed = fx.rand.range(0, 100);
  const hash1 = (n: number): number => {
    const v = Math.sin(n * 127.1 + arcSeed * 31.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  fx.ribbon({
    name: 'arc',
    dur: PERIOD,
    segments: 24,
    path: (s, u): [number, number, number] => {
      const [tx, ty] = endPt();
      const len = Math.max(0.4, Math.hypot(tx, ty));
      const nx = -ty / len;
      const ny = tx / len;
      const env = Math.sin(Math.PI * s);
      const step = calm ? 0 : Math.floor(u * hops);
      const idx = Math.round(s * 12);
      const kinkY = (calm ? 0 : hash1(idx * 3.1 + step * 17.3) * jag() * 0.42) + bow() * 0.45 * Math.sin(TAU * u + s * Math.PI);
      const kinkZ = (calm ? 0 : hash1(idx * 5.7 + step * 29.1 + 11) * jag() * 0.85) + (bow() + 0.22) * 1.45 * Math.sin(Math.PI * s + TAU * u);
      return [tx * s + nx * kinkY * env, ty * s + ny * kinkY * env, kinkZ * env];
    },
    width: () => thick() * (soft ? 0.62 : 0.78),
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s),
    color: ['core', 'primary', 'core'],
    alpha: soft ? 0.85 : 1,
    glow: soft ? 0.92 : 0.2,
    close: { size: snapSize, alpha: snapAlpha },
  });

  // ---- 4. Electrode contact nodes at both origin (0, 0) and live target.
  const nodeR = fx.p.nodeSize * k;
  const nodePulse = (u: number): number => (calm ? 1 : 0.88 + 0.14 * Math.sin(u * TAU * 4));
  const nodeClose = keys([0, 1], [0.12, 1.28], [0.46, 0]);
  const nodeAlphaClose = keys([0, 1], [0.44, 1], [0.52, 0]);

  const addNode = (pos: [number, number, number] | ((u: number) => [number, number, number])): void => {
    if (soft) {
      fx.shape(glow, {
        name: 'nodes',
        pos,
        size: (u) => nodeR * 1.95 * nodePulse(u),
        color: 'secondary',
        color2: 'primary',
        alpha: 0.72,
        glow: 1,
        p: { power: 1.6 },
        close: { size: nodeClose, alpha: nodeAlphaClose },
      });
    }
    fx.shape(disc, {
      name: 'nodes',
      pos,
      size: (u) => nodeR * 0.68 * nodePulse(u),
      color: 'primary',
      color2: 'core',
      alpha: 1,
      glow: soft ? 1 : 0.25,
      p: { radius: 0.66, hole: -0.1, bloom: soft ? 0.9 : 0 },
      close: { size: nodeClose, alpha: nodeAlphaClose },
    });
    const ringRoom = 1.35;
    fx.shape(ring, {
      name: 'nodes',
      pos,
      size: (u) => nodeR * 1.05 * ringRoom * (0.85 + 0.15 * nodePulse(u)),
      color: 'primary',
      color2: 'core',
      alpha: soft ? 0.75 : 1,
      glow: soft ? 0.9 : 0.2,
      p: { radius: 0.78 / ringRoom, width: (soft ? 0.12 : 0.2) / ringRoom, bloom: soft ? 0.7 : 0 },
      close: { size: nodeClose, alpha: nodeAlphaClose },
    });
  };
  addNode([0, 0, 0]);
  addNode(endPt3);

  // ---- 5. Electrode sparks + on-stop snap burst and falling last spark.
  // Uses real io.gravity and io.wind, and follows live io.target / fx.target on every step.
  const simSeed = fx.rand.int(0x7fffffff);
  const sparkRate = fx.p.sparks * (calm ? 0.45 : 1);

  const liveEnd = (io: SimIo): Vec2 => {
    if (fx.target) return fx.target;
    if (Math.hypot(io.target[0], io.target[1]) > 0.01) return io.target;
    return [reach, 0];
  };

  const init = (): SparkState => ({ rng: new Rng(simSeed), sparks: [], owed: 0, snapped: false });

  const step = (s: SparkState, dt: number, _t: number, _rng: unknown, io: SimIo): void => {
    const [tx, ty] = liveEnd(io);
    const grav = 11.5 * io.gravity;

    if (!io.stopped) {
      s.owed += sparkRate * io.intensity * io.density * dt;
      while (s.owed >= 1 && s.sparks.length < 110) {
        s.owed -= 1;
        const atTarget = s.rng.next() < 0.5;
        const ox = atTarget ? tx : 0;
        const oy = atTarget ? ty : 0;
        const ang = s.rng.angle();
        const spd = s.rng.range(2.4, 5.6) * (calm ? 0.55 : 1);
        s.sparks.push({
          x: ox + Math.cos(ang) * nodeR * 0.45,
          y: oy + Math.sin(ang) * nodeR * 0.45,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + (calm ? 0.4 : 1.2),
          age: 0,
          life: s.rng.range(0.22, 0.4),
          size: s.rng.range(0.06, 0.1),
          r: s.rng.next(),
          lastDrop: false,
        });
      }
    } else if (!s.snapped) {
      // On stop: the arc snaps at the middle and sheds a brisk snap pop plus a bright last spark that falls.
      s.snapped = true;
      const mx = tx * 0.5;
      const my = ty * 0.5;
      // The signature last falling spark from the snapped arc, dropping cleanly before release ends.
      s.sparks.push({
        x: mx,
        y: my + 0.1,
        vx: s.rng.range(-0.5, 0.5),
        vy: s.rng.range(0.7, 1.3),
        age: 0,
        life: RELEASE * 0.86,
        size: 0.115,
        r: s.rng.next(),
        lastDrop: true,
      });
      // A few brisk snap sparks off the break and both electrodes.
      const snapCount = Math.max(3, Math.round(7 * io.intensity * io.density));
      for (let i = 0; i < snapCount; i += 1) {
        const spot = i % 3;
        const ox = spot === 0 ? mx : spot === 1 ? 0 : tx;
        const oy = spot === 0 ? my : spot === 1 ? 0 : ty;
        const ang = s.rng.angle();
        const spd = s.rng.range(2.0, 4.4);
        s.sparks.push({
          x: ox,
          y: oy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 0.9,
          age: 0,
          life: s.rng.range(0.18, 0.3),
          size: s.rng.range(0.06, 0.095),
          r: s.rng.next(),
          lastDrop: true,
        });
      }
    }

    for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
      const p = s.sparks[i]!;
      p.age += dt;
      p.vx += io.wind * dt;
      p.vy -= grav * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 1.1 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (io.floor && p.y < io.floor.y) {
        p.y = io.floor.y;
        if (p.vy < 0) {
          p.vy = -p.vy * io.floor.bounce;
          p.vx *= Math.max(0, 1 - io.floor.friction);
        }
      }
      if (p.age >= p.life) {
        s.sparks.splice(i, 1);
      }
    }
  };

  const drawSparks = (s: SparkState, pen: Pen, _t: number, io: SimIo): void => {
    const fadeOut = io.stopped ? Math.max(0, 1 - io.sinceStop / (RELEASE * 0.92)) : 1;
    for (let i = 0; i < s.sparks.length; i += 1) {
      const p = s.sparks[i]!;
      const u = p.age / p.life;
      // Old standing sparks shrink away quickly on stop; the final snap/falling spark runs its full arc cleanly.
      const stopScale = !io.stopped || p.lastDrop ? 1 : Math.max(0, 1 - io.sinceStop / 0.22);
      const shrink = u < 0.14 ? 0.55 + 0.45 * (u / 0.14) : Math.max(0, 1 - (u - 0.14) / 0.86);
      const sz = p.size * shrink * stopScale * (p.lastDrop ? Math.min(1, fadeOut * 2.4) : 1);
      if (sz > 0.008) {
        const speed = Math.hypot(p.vx, p.vy);
        const rot = Math.atan2(p.vy, p.vx);
        if (soft && p.lastDrop) {
          pen.mark({ x: p.x, y: p.y, size: sz * 2.5, sprite: 'glow', color: 'primary', alpha: 0.75 * shrink, rand: p.r });
        }
        pen.mark({
          x: p.x,
          y: p.y,
          size: sz,
          aspect: pixel ? 1.25 : Math.min(3.8, 1.55 + speed * 0.45),
          rot,
          sprite: 'spark',
          color: u < 0.38 ? 'core' : u < 0.72 ? 'primary' : 'secondary',
          alpha: soft ? Math.min(1, shrink * 1.4) : 1,
          glow: soft ? 1 : 0.25,
          rand: p.r,
        });
      }
    }
  };

  fx.sim<SparkState>({ name: 'sparks', init, step, draw: drawSparks });

  // ---- 6. Pulsing light near the midpoint, dimming cleanly on stop.
  fx.light({
    name: 'light',
    pos: [reach * 0.5, 0],
    color: 'primary',
    intensity: (u) => (calm ? 1.1 : 1.35 + 0.2 * Math.sin(u * TAU * 4)),
    radius: Math.max(3.5, reach * 1.4),
    close: { alpha: keys([0, 1], [0.15, 1.3], [0.55, 0]) },
  });

  // ---- 7. Sound: held electric hum/crackle looping while active, crisp zap snap on stop.
  fx.sound('zap', { loop: true, volume: 0.65, pitch: 1.05 });
  fx.sound('pop', { when: 'stop', volume: 0.55, pitch: 1.3 });
}

export default defineEffect({
  id: 'lightning.arc',
  title: 'Electric arc',
  category: 'lightning',
  kind: 'branch',
  objects: [],
  use: 'A crackling electric arc held between two points, such as a spark coil, stun gun or electrodes. Play it at one end and aim it live at the other.',
  find: {
    en: ['electric arc', 'lightning arc', 'spark coil', 'stun gun', 'electrodes', 'taser', 'arc lightning', 'electric tether', 'plasma arc'],
    zh: ['电弧', '持续闪电', '高压线圈', '高压电弧', '电击', '电极火花'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.7,
  center: [1.7, 0],
  // At reach 5.5 (3.8 from center x=1.7, + halo/sparks -> ~4.9) and jag 0.95 + bow 0.75 + branchRate 2.5.
  extentMax: 5.3,
  elemental: true,
  params: {
    jag: { default: 0.42, min: 0.08, max: 0.95, about: 'How jagged the arc is: how far its kinks swing sideways from the line between the ends.' },
    branchRate: { default: 1.0, min: 0, max: 2.5, about: 'How often and how far stray side branches split off the arc and die; 0 leaves an unbranched bolt.' },
    thickness: { default: 0.1, min: 0.045, max: 0.22, about: 'Thickness of the main electric channel in units: 0.045 is a fine wire, 0.22 a heavy plasma arc.' },
    reach: { default: 3.4, min: 1.4, max: 5.5, about: 'Distance to the far electrode along +x in units when the game passes no target.' },
    crackle: { default: 6, min: 1, max: 14, about: 'How many times per second the arc redraws its jagged path.' },
    bow: { default: 0.24, min: 0, max: 0.75, about: 'How far the held arc bows and wanders sideways between the electrodes, in units.' },
    sparks: { default: 26, min: 4, max: 56, about: 'Small sparks spat from both electrode ends per second.' },
    nodeSize: { default: 0.34, min: 0.14, max: 0.7, about: 'Radius of the glowing electrode contact flares at both ends of the arc, in units.' },
  },
  variants: {
    stunGun: {
      about: 'A tight stun-gun taser gap: short, rapid violet-white crackle with small electrodes and no side branches.',
      colors: ['#9b5cff', '#4318b8', '#f0e6ff'],
      params: { reach: 1.9, thickness: 0.085, jag: 0.24, crackle: 12, bow: 0.08, branchRate: 0, nodeSize: 0.27 },
    },
    tesla: {
      about: 'A high-voltage spark coil jump: long reach, wild jagged kinks, frequent branches, deep bow and heavy sparks.',
      colors: ['#63e6ff', '#2b5bff', '#f5fcff'],
      params: { reach: 4.8, thickness: 0.14, jag: 0.78, branchRate: 2.2, bow: 0.58, sparks: 46, nodeSize: 0.56 },
    },
    plasmaWeld: {
      about: 'An industrial welding arc: thick molten orange-gold plasma with heavy sparks, big glowing nodes and no stray branches.',
      colors: ['#ffaa33', '#d9480f', '#fff3bf'],
      params: { thickness: 0.19, jag: 0.18, bow: 0.12, branchRate: 0, sparks: 52, nodeSize: 0.5 },
      parts: { filaments: { off: true } },
    },
    siphon: {
      about: 'A sinister crimson-violet dark lightning tether: slower writhing bow with menacing branches and sparse sparks.',
      colors: ['#ff3b6b', '#6d1246', '#ffd6e5'],
      speed: 0.85,
      params: { jag: 0.56, bow: 0.5, crackle: 4, branchRate: 1.6, sparks: 12 },
    },
    plasmaWeave: {
      about: 'Two plasma arcs weave around each other and flare at both ends in a spray of sparks.',
      colors: ['#18bfff', '#6722da', '#ff99e6'],
      glow: 1.05,
      params: { reach: 3.9, bow: 0.62, jag: 0.55, thickness: 0.1, crackle: 4, branchRate: 0, sparks: 34, nodeSize: 0.48 },
    },
    quiet: {
      about: 'A calm low-power lab conduit: slender emerald-cyan filament, gentle crackle, tiny nodes and minimal sparks.',
      colors: ['#16b892', '#095c50', '#c4fff0'],
      volume: 0.45,
      params: { thickness: 0.075, jag: 0.16, crackle: 3, bow: 0.1, branchRate: 0, sparks: 8, nodeSize: 0.25 },
      parts: { filaments: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
