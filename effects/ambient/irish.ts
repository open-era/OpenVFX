import { defineEffect, fade, keys, ramp, TAU } from '../../core/index.ts';
import { glow as softGlow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** One second of playing. A whole number of clacks fits in it, so the loop closes exactly in every theme. */
const PERIOD = 1;
const RELEASE = 0.4;
// The spoons just touch when the wrist angle is this, in radians: the bowls are about this wide at that reach.
const SHUT = 0.25;

type Outline = [number, number][];

/** An oval outline centred at cz, half-width rx and half-height rz, in the spoon's local [right, up] units. */
function ovalOutline(rx: number, rz: number, cz: number, n: number): Outline {
  const pts: Outline = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * rx, cz + Math.sin(a) * rz]);
  }
  return pts;
}

/** The tapered handle of a spoon: its foot at the origin, rounded, opening up into the bowl. */
function handleOutline(handle: number): Outline {
  const hw = (z: number): number => handle * (0.8 + 0.5 * Math.min(1, Math.max(0, z / 1.2)));
  const r = hw(0);
  const pts: Outline = [];
  for (let i = 0; i <= 5; i += 1) {
    const a = Math.PI + (i / 5) * Math.PI;
    pts.push([Math.cos(a) * r, r + Math.sin(a) * r]);
  }
  pts.push([hw(1.2), 1.2], [hw(1.34), 1.34]);
  pts.push([-hw(1.34), 1.34]);
  pts.push([-hw(1.2), 1.2]);
  return pts;
}

/** The shaded side of the handle: a slim strip along its right edge, standing proud of the wood. */
function shadeOutline(handle: number): Outline {
  const hw = (z: number): number => handle * (0.8 + 0.5 * Math.min(1, Math.max(0, z / 1.2)));
  const inner = (z: number): number => hw(z) * 0.42;
  return [[hw(0.07), 0.07], [hw(1.15), 1.15], [inner(1.15), 1.15], [inner(0.07), 0.07]];
}

/** The shaded crescent along the upper inner rim of the bowl: the hollow's oval minus a lower one. */
function crescentOutline(rel: number): Outline {
  const rx = 0.36 * 0.74;
  const rz = 0.36 * 1.16 * 0.74;
  const c1 = 1.47 / rel;
  const c2 = 1.4 / rel;
  const s = (c1 - c2) / 2 / rz;
  const tOuter = -Math.asin(s);
  const tInner = Math.asin(s);
  const n = 7;
  const pts: Outline = [];
  for (let i = 0; i <= n; i += 1) {
    const a = tOuter + ((Math.PI - 2 * tOuter) * i) / n;
    pts.push([Math.cos(a) * rx, c1 + Math.sin(a) * rz]);
  }
  for (let i = 1; i < n; i += 1) {
    const a = Math.PI - tInner - ((Math.PI - 2 * tInner) * i) / n;
    pts.push([Math.cos(a) * rx, c2 + Math.sin(a) * rz]);
  }
  return pts;
}

export default defineEffect({
  id: 'ambient.irish',
  title: 'Playing the spoons',
  category: 'ambient',
  kind: 'orbit',
  objects: ['spoons'],
  use: 'A player or a band member keeps time on a pair of spoons. Play it at the hands while the music or the scene lasts and stop it when they put the spoons down.',
  find: {
    en: ['spoons', 'playing the spoons', 'irish music', 'folk music', 'clatter', 'percussion', 'keeping time', 'session', 'busker'],
    zh: ['勺子', '打勺子', '爱尔兰音乐', '民谣', '打击乐', '节拍', '敲击'],
  },
  events: ['buff.speed', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.8,
  // A big pair of spoons swung wide, rolled hard, throws its bowls further out.
  extentMax: 3.2,
  source: 'irish/spoons-keeping-time',
  params: {
    beats: { default: 5, min: 1, max: 8, about: 'Clacks a second: how fast the wrist rolls. Rounded to a whole number.' },
    spread: { default: 0.5, min: 0.2, max: 0.85, about: 'How far the spoons swing apart between clacks, in radians.' },
    size: { default: 1, min: 0.7, max: 1.5, about: 'Size of the spoons.' },
    bowl: { default: 1, min: 0.75, max: 1.35, about: 'Width of each bowl, as a share of the usual width.' },
    roll: { default: 0.14, min: 0, max: 0.6, about: 'How far the wrist rocks the pair from side to side; 0 holds it straight.' },
    trail: { default: 0.35, min: 0.1, max: 0.5, about: 'How long the trail of each swing is, as a share of one clack.' },
    sparks: { default: 4, min: 0, max: 12, about: 'Sparks thrown from each clack; 0 for none.' },
    notes: { default: 6, min: 0, max: 16, about: 'Small motes of sound rising from the hands each second; 0 for none.' },
  },
  variants: {
    brass: {
      about: 'Bright metal spoons that throw more, whiter sparks, for a ringing, tinny clatter.',
      colors: ['#c9ced6', '#6a7380', '#9fd2ff', '#ffffff'], params: { sparks: 11, bowl: 0.9, trail: 0.15 },
    },
    jig: {
      about: 'A fast, tight rattle: eight clacks a second with the spoons barely parting, for a quick dance tune.',
      params: { beats: 8, spread: 0.3, roll: 0.05, trail: 0.4, sparks: 2, notes: 10 },
    },
    slow: {
      about: 'A slow air: two wide, lazy clacks a second with long trails and a deep wrist roll.',
      params: { beats: 2, spread: 0.8, roll: 0.45, trail: 0.5, sparks: 6 }, speed: 0.8,
    },
    fairy: {
      about: 'Spoons of pale green light that shed a stream of motes instead of sparks, for a sprite at a session.',
      colors: ['#7dffb2', '#2fae7a', '#c9ff6b', '#f4fff0'], params: { sparks: 0, notes: 16, trail: 0.4 }, parts: { spoons: { glow: 2 } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    const B = Math.max(1, Math.round(fx.p.beats));
    const cell = PERIOD / B;
    const size = fx.p.size;
    // Each spoon stands on the hand at the foot of its handle, at (0, hand), swung about it by the wrist angle.
    const S = 0.85 * size;
    const hand = -0.55 * size;
    // How far the wrist has opened the pair at a moment of the beat (0 to 1 over one clack), and how far it has rocked.
    const open = (tau: number): number => SHUT + fx.p.spread * (0.5 - 0.5 * Math.cos(TAU * tau));
    const rock = (tau: number): number => fx.p.roll * Math.sin(TAU * tau);
    const turned = (side: number) => (u: number): number => side * open(u * B) + rock(u * B);
    // Where the bowls meet when they clack, with the wrist upright.
    const reach = 1.5 * S;
    const clack: [number, number] = [0, hand + reach];
    // In space the two spoons are held one slightly behind the other and fanned about the hand, so both bowls lean a
    // little toward the viewer and still meet where they clack.
    const yaw = 0.28;
    const apart = 0.04 * size;
    // Depth toward the viewer of the bowls where they meet at the clack: the ring, sparks and motes meet them there.
    const contactZ = reach * Math.sin(yaw) * Math.sin(SHUT);

    // ---- the spoons: each a turned wooden handle and an oval bowl with its lit hollow, solid in three dimensions
    const bowl = 0.36 * fx.p.bowl * Math.sqrt(chunk);
    const handle = 0.09 * Math.sqrt(chunk);
    // The bowl and its parts are built in bowl-relative units and scaled by S * rel, so `bowl` sizes them in space
    // and their centres stay where the bowl sits on the handle.
    const rel = fx.p.bowl * Math.sqrt(chunk);
    const handleGeom = { kind: 'extrude', outline: handleOutline(handle), depth: 0.075, bevel: 0.016 } as const;
    const shadeGeom = { kind: 'extrude', outline: shadeOutline(handle), depth: 0.084, bevel: 0.012 } as const;
    const bowlGeom = { kind: 'extrude', outline: ovalOutline(0.36, 0.36 * 1.16, 1.49 / rel, 16), depth: 0.16, bevel: 0.035 } as const;
    const hollowGeom = { kind: 'extrude', outline: ovalOutline(0.36 * 0.74, 0.36 * 1.16 * 0.74, 1.47 / rel, 12), depth: 0.18, bevel: 0.025 } as const;
    const crescentGeom = { kind: 'extrude', outline: crescentOutline(rel), depth: 0.19 } as const;
    const bowlSize = S * rel;
    for (const side of [1, -1]) {
      const tilt = (u: number): number => -turned(side)(u);
      const pos: [number, number, number] = [0, side * apart, hand];
      const spin = side * yaw;
      fx.mesh({
        name: 'spoons', geometry: handleGeom, size: S, pos, rot: spin, tilt, variation: 0, count: 1, fallback: 'none',
        color: 'primary', color2: 'secondary', color3: 'secondary', rim: 0.3, emissive: 0.22,
        close: { size: keys([0, 1], [0.85, 0]) },
      });
      fx.mesh({
        name: 'spoons', geometry: shadeGeom, size: S, pos, rot: spin, tilt, variation: 0, count: 1, fallback: 'none',
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.2,
        close: { size: keys([0, 1], [0.85, 0]) },
      });
      fx.mesh({
        name: 'spoons', geometry: bowlGeom, size: bowlSize, pos, rot: spin, tilt, variation: 0, count: 1, fallback: 'none',
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.22,
        close: { size: keys([0, 1], [0.85, 0]) },
      });
      fx.mesh({
        name: 'spoons', geometry: hollowGeom, size: bowlSize, pos, rot: spin, tilt, variation: 0, count: 1, fallback: 'none',
        color: 'accent', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.32,
        close: { size: keys([0, 1], [0.85, 0]) },
      });
      fx.mesh({
        name: 'spoons', geometry: crescentGeom, size: bowlSize, pos, rot: spin, tilt, variation: 0, count: 1, fallback: 'none',
        color: 'secondary', color2: 'accent', color3: 'core', rim: 0.45, emissive: 0.26,
        close: { size: keys([0, 1], [0.85, 0]) },
      });
    }

    // ---- the swish each bowl leaves as it swings: an arc along the bowls' path, longest where the wrist is quickest
    const R = 1.55 * S;
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'swish', dur: cell, color: ['secondary', 'accent'], glow: 0.5, alpha: flat ? 1 : fade(0.1, 0.1), segments: 14,
        width: (u) => 0.4 * S * Math.abs(Math.sin(TAU * u)) ** 0.8,
        path: (s, u) => {
          const tau = u - (1 - s) * fx.p.trail;
          const turn = side * open(tau) + rock(tau);
          const phi = Math.PI / 2 + turn;
          return [R * Math.cos(phi), hand + R * Math.sin(phi), -side * apart + R * Math.sin(side * yaw) * Math.sin(turn)];
        },
        close: { alpha: keys([0, 1], [0.75, 0]), size: keys([0, 1], [0.75, 0]) },
      });
    }

    // ---- the clack: a ring, a few sparks and a flash of light where the bowls meet, once a beat
    const clackPos: [number, number, number] = [clack[0], clack[1], contactZ];
    if (!flat) {
      // The flash of light that goes with the light below: a soft halo where the bowls meet.
      fx.shape(softGlow, {
        name: 'clack', dur: cell, pos: clackPos, size: 1.35 * size, color: 'accent', color2: 'core', glow: 0.8,
        alpha: keys([0, 1], [0.34, 0]), p: { radius: 1, power: 2.4 }, close: { size: ramp(1, 0), alpha: ramp(1, 0) },
      });
    }
    if (flat) {
      fx.shape(solidRing, {
        name: 'clack', dur: cell, pos: clackPos, size: 0.7 * size, color: 'core', color2: 'accent', glow: 0,
        p: { radius: (u) => 0.15 + 0.7 * Math.min(1, u / 0.5), width: (u) => (u < 0.5 ? 0.2 * chunk * (1 - u / 0.5) : 0) }, close: { size: ramp(1, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'clack', dur: cell, pos: clackPos, size: 0.7 * size, color: 'core', color2: 'accent', glow: 0.8, alpha: keys([0, 0.9], [0.5, 0]),
        p: { radius: (u) => 0.15 + 0.7 * Math.min(1, u / 0.5), width: ramp(0.2, 0.03) }, close: { size: ramp(1, 0) },
      });
    }
    const sparkFan = 0.5 * size;
    fx.sprites({
      name: 'clack', sprite: 'spark', dur: cell, count: fx.p.sparks * n, emit: 0.01, life: [0.5 * cell, cell], from: { shape: 'disc', r: 0.1 * S, at: clack },
      dir: Math.PI / 2, spread: 2.6, speed: [1.6, 3.6], drag: 5, gravity: 3, size: flat ? [0.035, 0.06] : [0.04, 0.075], aspect: flat ? [1.4, 2.2] : [2, 3.5],
      depthOffset: (p) => contactZ + (p.r[3] - 0.5) * sparkFan * p.u,
      sizeOver: keys([0, 1], [0.7, 0.6], [1, 0]), color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
    fx.light({ name: 'clack', dur: cell, pos: clack, color: 'accent', intensity: keys([0, 0.9], [0.4, 0]), radius: 2.2 * size, close: { alpha: ramp(1, 0) } });

    // ---- motes of sound that rise from the hands and drift off, a second to cross the picture
    const moteFan = 0.9 * size;
    fx.sprites({
      name: 'notes', sprite: 'mote', rate: fx.p.notes * n, life: [0.6, PERIOD], from: { shape: 'disc', r: 0.35 * size, at: clack }, dir: Math.PI / 2, spread: 0.9,
      speed: [0.3, 0.8], gravity: -0.5, drag: 0.6, wobble: { amp: 0.1, freq: 1.5 }, size: [0.06, 0.11],
      depthOffset: (p) => contactZ + (p.r[3] - 0.5) * moteFan * p.u,
      sizeOver: pix ? keys([0, 0.4], [0.15, 1], [1, 0]) : keys([0, 0.2], [0.15, 1], [1, 0.3]), alphaOver: pix ? undefined : fade(0.1, 0.4),
      color: ['primary', 'secondary', 'accent'], glow: 0.9, close: { size: keys([0, 1], [0.35, 0]) },
    });

    fx.sound('hit', { loop: true, pitch: 2.4, volume: 0.35 });
  },
});
