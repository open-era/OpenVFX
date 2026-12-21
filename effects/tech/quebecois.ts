import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sapBead, sapPail, sapSpout } from '../../shapes/tech-sap.ts';

/**
 * One cycle of the loop, in seconds. A whole number of drawings at both 12 fps (pixel) and 15 fps (toon), and divisible
 * by every drip count a game can ask for (1 to 4), so each drip is a whole number of drawings too.
 */
const PERIOD = 3;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;
/** Half-size of the spout's quad in units. */
const SPOUT = 0.8;
/** Where the spout's nozzle ends in its quad, in the quad's own units (the shape draws it there). */
const NOZZLE = { x: 0.1, y: -0.475 };
/** The pail's drawing, in the quad's own units: the floor, the rim, and the thickness of the wall. */
const FLOOR = -0.85;
const RIM = 0.55;
const WALL = 0.12;
/** Units per second squared a bead falls with at the game's normal gravity. */
const G = 12;
/** A bead's quad half-size in units, at bead size 1: the shape's own numbers are shares of this. */
const BEAD = 0.55;
/** Width of the neck at the top of a bead, as a share of its quad. */
const NECK = 0.05;

/**
 * Lift of the drawn design in 2D, putting the default pail's foot on the three.js floor. Every drawn part and the
 * declared centre carry the same lift, so the 2D picture stays exactly where it was.
 */
const LIFT = 0.658;
const CENTER: [number, number] = [0, 0.86 + LIFT];

type Params = 'rate' | 'fill' | 'creep' | 'bead' | 'height' | 'pail' | 'splash' | 'ripple';

export default defineEffect({
  id: 'tech.quebecois',
  title: 'Spout drip',
  category: 'tech',
  kind: 'drops',
  objects: ['spout', 'pail'],
  use: 'A maple is being tapped, or any slow drip fills a pail: play it centred between the spout and the pail and leave it running, or bind it to a sugar bush or a cabin scene.',
  find: {
    en: ['sap', 'maple sap', 'spout drip', 'maple syrup', 'sugar bush', 'tapped tree', 'bucket drip', 'pail', 'dripping', 'sugaring off', 'quebec'],
    zh: ['树汁', '枫树汁', '滴水', '枫糖浆', '水桶', '滴落', '魁北克'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.6,
  center: CENTER,
  // Tallest and widest: a big pail, a long drop. The effect stands on the pail and reaches up to the spout.
  extentMax: 2.7,
  params: {
    rate: { default: 2, min: 1, max: 4, about: 'Beads that fall in each 3 second cycle: 1 is a slow, heavy drip, 4 a steady trickle. Rounded to a whole number.' },
    fill: { default: 0.4, min: 0.1, max: 0.85, about: 'How full the pail is: the height of the sap line on its inner wall, from nearly empty to nearly brimming.' },
    creep: { default: 1, min: 0, max: 2, about: 'How far the sap line swells and settles within a cycle as the beads land; 0 holds it still.' },
    bead: { default: 1, min: 0.6, max: 1.8, about: 'Size of each bead of sap and of the splash it makes.' },
    height: { default: 1.1, min: 0.6, max: 2, about: 'How far the beads fall, from the spout to the pail rim, in units.' },
    pail: { default: 1, min: 0.7, max: 1.4, about: 'Size of the tin pail.' },
    splash: { default: 1, min: 0, max: 3, about: 'How many droplets leap from the surface when a bead lands; 0 for none.' },
    ripple: { default: 1, min: 0, max: 2, about: 'How strongly the surface rocks and how wide the rings spread after each bead; 0 leaves the surface flat.' },
  },
  variants: {
    syrup: {
      about: 'Thick amber syrup: heavy, slow beads and a pail that is close to full.',
      colors: ['#e89a1a', '#7a4a12', '#8a5a2a', '#ffe3a0'],
      params: { rate: 1, bead: 1.5, fill: 0.7, creep: 0.5, ripple: 0.6 },
    },
    trickle: {
      about: 'A fast run on a warm day: small beads close together and lively splashes.',
      params: { rate: 4, bead: 0.7, splash: 2, ripple: 1.6, fill: 0.3 },
    },
    brimming: {
      about: 'A nearly full pail that swells with every bead and throws up a lot of spray.',
      params: { fill: 0.85, creep: 2, ripple: 2, splash: 2.5, rate: 3 },
    },
    tiny: {
      about: 'A small cup at a close tap: a short fall into a little pail.',
      scale: 0.6, params: { pail: 0.8, height: 0.8, bead: 0.8, fill: 0.3 },
    },
    gleamingSap: {
      about: 'A golden bead of sap catches the light as it stretches to a point and falls slowly.',
      colors: ['#e58a15', '#904212', '#b9600c', '#fffad5'],
      speed: 0.56, glow: 0.65,
      params: { rate: 2, height: 1.6, bead: 1.7, splash: 0, ripple: 0 },
      parts: { spout: { off: true }, pail: { off: true } },
    },
    canopyDrips: {
      about: 'A heavy blue raindrop stretches under a canopy edge and falls in slow motion into a small ripple.',
      colors: ['#268ebc', '#267d91', '#5ba995', '#bdf9ff'],
      speed: 0.42, glow: 0.35,
      params: { rate: 3, height: 1.9, bead: 1.65, fill: 0.25, creep: 0, splash: 1.25, ripple: 1.45 },
      parts: { spout: { off: true }, pail: { off: true }, ripples: { colors: ['#2788ab', '#267d91', '#5ba995', '#56bfda'] } },
    },
  },
  build(fx) {
    const n = Math.round(fx.p.rate);
    const dur = PERIOD / n;
    const P = 0.8 * fx.p.pail;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const bead = BEAD * fx.p.bead;

    // ---- where things are. The pail is centred on the origin; the spout stands over it at the height asked for.
    const rimY = RIM * P;
    const tipY = rimY + fx.p.height;
    const spoutY = tipY - NOZZLE.y * SPOUT;
    const spoutX = -NOZZLE.x * SPOUT;
    // Depth of the drawn planes in space: the spout stands behind, the pail in front, and the bead falls from
    // the nozzle's plane to the pail's sap plane. Flat hosts ignore z, so the 2D picture is unchanged.
    const Z_SPOUT = -0.09;
    const Z_PAIL = 0.07;
    // The sap line in the pail's own units, and in the world. It breathes by `creep` over the cycle, slowly up and
    // slowly down, so the loop joins up.
    const base = FLOOR + WALL + (RIM - 0.14 - (FLOOR + WALL)) * fx.p.fill;
    const sapAt = (u: number): number => base + fx.p.creep * 0.1 * (0.5 - 0.5 * Math.cos(u * 2 * Math.PI)) - fx.p.creep * 0.05;
    const surfaceY = base * P;
    // The surface's inner half-width in world units, where the beads land.
    const across = (0.58 + (0.72 - 0.58) * ((base - FLOOR) / (RIM - FLOOR)) - WALL) * P;

    // ---- one bead's journey, from swelling at the nozzle to landing, over a drip of `dur` seconds.
    // The bead hangs (a short neck that stretches), lets go, and falls with the game's gravity.
    const r2 = NECK;
    const neckAt = (s: number): number => 0.05 + 0.45 * s ** 2.5;
    const grown = (s: number): number => 0.1 + 0.2 * ease.outCubic(s);
    const letGo = neckAt(1);
    const topGap = bead * (letGo / 2 + r2);
    const startY = tipY - topGap;
    // The bottom of the bead at the moment it lets go, and how far that is above the sap.
    const dropDist = Math.max(0.3, startY - bead * (letGo / 2 + 0.3) - surfaceY);
    const pull = Math.min(2, Math.max(0.3, Math.abs(fx.look.gravity)));
    const fallTime = Math.sqrt((2 * dropDist) / (G * pull));
    // Share of the drip the fall takes: all of it never, so the bead always has time to swell first.
    const fallShare = Math.min(0.55, fallTime / dur);
    const holdShare = 1 - fallShare;
    const phase = (u: number): { s: number; t: number } => ({ s: Math.min(1, u / holdShare), t: Math.max(0, (u - holdShare) / fallShare) });
    const beadShape = (u: number): { r1: number; h: number; y: number } => {
      const { s, t } = phase(u);
      if (t <= 0) {
        const h = neckAt(s);
        return { r1: grown(s), h, y: tipY - bead * (h / 2 + r2) };
      }
      // Falling: a round head with a tail that lengthens as it speeds up and rounds off as it nears the sap.
      const h = letGo + 0.15 * t * (1 - t);
      return { r1: 0.3 - 0.04 * t, h, y: startY - dropDist * t * t };
    };

    // ---- the tree and the spout (standing part): the drawn spout stands upright in space, set back behind the pail
    // and the falling bead, so its cards turn with the camera and separate in depth.
    fx.shape(sapSpout, {
      name: 'spout', pos: [spoutX, spoutY + LIFT, Z_SPOUT] as Vec3, facing: 'upright', size: SPOUT,
      color: 'accent', color2: 'core', color3: 'secondary',
      close: { size: fall(0) },
    });

    // ---- the pail with its sap line (standing part): upright in space just in front of the spout, the surface
    // rocking after every landing.
    const rock = (u: number): number => {
      const f = (u * n) % 1;
      return fx.p.ripple * Math.exp(-4.5 * f);
    };
    fx.shape(sapPail, {
      name: 'pail', pos: [0, LIFT, Z_PAIL] as Vec3, facing: 'upright', size: P,
      color: 'core', color2: 'primary', color3: 'core', glow: 0.35,
      p: { level: sapAt, wave: rock, phase: (u) => u * 8 * n * 2 * Math.PI },
      close: { size: fall(0) },
    });

    // ---- the rings that open on the surface at each landing.
    if (fx.p.ripple > 0) {
      const reach = across * (0.45 + 0.4 * Math.min(1, fx.p.ripple / 1.5));
      fx.shape(ring, {
        name: 'ripples', dur, pos: [0, surfaceY + LIFT, Z_PAIL] as Vec3, facing: 'floor',
        size: [(u) => (reach / 0.6) * 0.8 * (0.15 + 0.85 * ease.outCubic(u)), (u) => 0.2 * P * (0.15 + 0.85 * ease.outCubic(u))],
        color: 'core', color2: 'primary', alpha: soft ? keys([0, 0], [0.04, 0.9], [0.7, 0.35], [1, 0]) : keys([0, 0], [0.04, 1], [0.8, 1], [1, 0]),
        glow: 0.5, p: { radius: 0.6, width: flat ? keys([0, 0.3], [1, 0.12]) : keys([0, 0.3], [1, 0.08]), bloom: 0.6 },
        close: { size: fall(0) },
      });
    }

    // ---- the bead itself, one per drip: hung in space between the spout and the pail, in front of the spout.
    const shrink = keys([0, 0.3], [0.1, 1], [0.93, 1], [1, 0]);
    fx.shape(sapBead, {
      name: 'bead', dur,
      pos: (u): Vec3 => {
        const fall = phase(u).t;
        return [0, beadShape(u).y + LIFT, Z_SPOUT + (Z_PAIL - Z_SPOUT) * fall * fall];
      },
      size: (u) => bead * shrink(u),
      color: 'primary', color2: 'core', alpha: keys([0, 0], [0.04, 1], [0.97, 1], [1, 0]), glow: 0.7,
      p: { r1: (u) => beadShape(u).r1, h: (u) => beadShape(u).h, r2: r2 },
      close: { size: keys([0, 1], [0.4, 0]) },
    });

    // ---- the splash: droplets thrown up where each bead lands. A burst at the start of every drip, fanned through
    // depth around the pail's mouth with depthOffset (a flat host projects it flat, as before).
    if (fx.p.splash > 0) {
      fx.sprites({
        name: 'splash', sprite: 'mote', dur, count: 4 * fx.p.splash * fx.intensity, emit: 0.02, life: [0.2, 0.25],
        from: { shape: 'line', from: [-0.08 * bead, surfaceY + LIFT], to: [0.08 * bead, surfaceY + LIFT] }, dir: Math.PI / 2, spread: 1.3, speed: [1.4, 2.7],
        gravity: 11, depthOffset: (p) => Z_PAIL + ((p.r[3] ?? 0.5) - 0.5) * 0.22,
        size: [0.04 * fx.p.bead, 0.065 * fx.p.bead], sizeOver: fall(0.5), color: ['core', 'primary', 'primary'],
        alpha: 0.9, alphaOver: fall(0.5), glow: 0.8, close: { size: keys([0, 1], [0.3, 0]) },
      });
    }

    fx.sound('rain', { loop: true, volume: 0.22 });
  },
});
