import { defineEffect, ease, keys } from '../../core/index.ts';
import { gripFingers, swellDome, wallCracks, wallSlab } from '../../shapes/tiny-fingers-swelling-wall.ts';

type Params = Record<
  'radius' | 'swell' | 'fingers' | 'fingerLength' | 'grip' | 'hold' | 'cracks' | 'dust' | 'kick',
  number
>;

const DUR = 2.4;
const RISE = 0.62;
const SNAP = 0.5;

function draw(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p as Params;
    const k = Math.sqrt(fx.intensity);
    const calmK = calm ? 0.5 : 1;
    const R = p.radius * k;
    const W = R * 1.5 + 0.55;
    const H = R * 1.25 + 0.45;
    const rq = R / H;
    const S = R * 1.02 + p.fingerLength * k + 0.14;
    const holdT = p.hold;
    const holdEnd = RISE + holdT;
    const deflEnd = holdEnd + SNAP;
    const erodeEnd = 0.92 * DUR;
    const seedA = fx.rand.range(0, Math.PI * 2);
    const seedB = fx.rand.range(0.1, 0.9);

    // 0 flat, 1 fully swollen; shivers while held, snaps back during the release.
    const swellOf = (u: number): number => {
      const t = u * DUR;
      if (t <= RISE) return ease.outCubic(t / RISE);
      if (t <= holdEnd) {
        const x = (t - RISE) / Math.max(holdT, 1e-3);
        const shiver = calm ? 0 : 0.035 * Math.sin(x * Math.PI * 5);
        return 1 + shiver * (0.4 + 0.6 * x);
      }
      if (t <= deflEnd) {
        const x = (t - holdEnd) / SNAP;
        return Math.max(0, 1 - ease.outCubic(x));
      }
      return 0;
    };
    const grow = (u: number): number => ease.outCubic(Math.min(1, (u * DUR) / 0.56));
    const crackOf = (u: number): number => {
      const t = u * DUR;
      const retract = t <= holdEnd ? 1 : Math.max(0, 1 - (t - holdEnd) / SNAP);
      return grow(u) * retract;
    };
    const erodeStart = Math.max(0.3, Math.min(deflEnd - 0.05, erodeEnd - 0.2));
    const erodeDur = erodeEnd - erodeStart;
    const erodeOf = (u: number): number => Math.max(0, Math.min(1, (u * DUR - erodeStart) / erodeDur));
    // The shape layers' own visibility is cut off the moment their shader has nothing left to draw, so flat themes
    // never shrink them and the last frame is empty in every theme.
    const before = (end: number) => (u: number): number => (u * DUR < end ? 1 : 0);
    // Fingers grow out from the rim at the start and draw back into it when the wall snaps flat.
    const fingerGrow = (u: number): number => {
      const t = u * DUR;
      const up = ease.outCubic(Math.min(1, t / 0.24));
      const down = t <= holdEnd - 0.04 ? 1 : Math.max(0, 1 - ease.outCubic((t - (holdEnd - 0.04)) / (SNAP + 0.04)));
      return up * down;
    };
    const crackReach = Math.min(0.9, (rq * 0.78 * p.cracks) / (1 - rq));

    // 1. The wall slab deforming under the pressure, stretching its brick courses over the bulge.
    fx.shape(wallSlab, {
      name: 'wall', size: [W, H], dur: DUR,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: before(erodeEnd),
      p: {
        bulge: u => (0.2 + 0.8 * p.swell) * Math.min(1.25, swellOf(u)),
        radius: rq,
        rows: Math.round(4 + R * 0.8),
        stretch: 0.55 + 0.35 * p.swell,
        seed: seedB,
        erode: erodeOf,
      },
    });

    // 2. Pressure cracks racing outward from the bulge rim across the strained wall.
    fx.shape(wallCracks, {
      name: 'cracks', size: [W, H], dur: DUR,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.05,
      alpha: before(deflEnd),
      p: {
        rim: rq * 0.94,
        reach: u => crackReach * crackOf(u),
        count: 7,
        width: 0.026,
        jag: 0.045,
        start: seedA * 1.7,
      },
    });

    // 3. The tight swelling dome pushing out of the wall.
    fx.shape(swellDome, {
      name: 'swell', size: u => (R * swellOf(u)) / 0.86, dur: DUR,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.08,
      p: {
        rim: 0.86,
        bulge: u => (0.35 + 0.65 * p.swell) * Math.min(1.2, swellOf(u)),
        rings: 4,
        phase: u => 1.6 * ease.outCubic(Math.min(1, (u * DUR) / 1.0)),
      },
    });

    // 4. Tiny fingers gripping around the dome rim, pressing in as it swells.
    fx.shape(gripFingers, {
      name: 'fingers', size: S, dur: DUR,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.06,
      alpha: before(deflEnd),
      p: {
        rim: R / S,
        len: u => ((p.fingerLength * k) / S) * fingerGrow(u),
        count: Math.round(p.fingers),
        grip: u => p.grip * (0.35 + 0.65 * Math.min(1, swellOf(u) * 1.15)),
        start: seedA,
      },
    });

    // 5. Plaster dust puffs thrown out of the swelling surface in 3D.
    const dustK = p.dust * k * calmK;
    fx.field({
      name: 'dust', sprite: 'puff', at: 0.10, emit: 0.62,
      count: Math.round(18 * dustK),
      life: [0.55, 1.05],
      from3d: { shape: 'sphere', r: R * 0.8, at: [0, 0, 0.16] },
      speed: [0.45 * p.kick * k * calmK, 1.9 * p.kick * k * calmK],
      gravity: 0.75, gravityZ: 0.35, drag: 1.5, dragZ: 1.3,
      flow: { strength: 0.24, scale: 0.6, scroll: 1.0, z: 0.2 },
      size: [0.11 * k, 0.27 * k],
      sizeOver: keys([0, 0.16], [0.16, 0.6], [0.42, 1], [0.7, 0.95], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.9], [0.5, 0.8], [0.82, 0.4], [1, 0]),
      color: ['core', 'primary', 'secondary'], material: 'earth', glow: 0.08,
    });

    // 6. Grit and plaster crumbs spilling off the dome, falling under gravity.
    fx.field({
      name: 'crumbs', sprite: 'mote', at: 0.08, emit: 0.68,
      count: Math.round(38 * dustK),
      life: [0.4, 0.86],
      from3d: { shape: 'sphere', r: R * 0.55, at: [0, 0, 0.14] },
      speed: [0.5 * p.kick * k * calmK, 1.8 * p.kick * k * calmK],
      gravity: 3.4, gravityZ: 0.9, drag: 1.1, dragZ: 1.2,
      size: [0.042 * k, 0.1 * k],
      sizeOver: keys([0, 0.15], [0.12, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 0.95], [0.68, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], material: 'earth', glow: 0.1,
    });

    // 7. Solid plaster chips breaking loose around the rim and tumbling down.
    fx.mesh({
      name: 'chips', geometry: 'shards', at: 0.16, dur: 1.2,
      count: Math.max(3, Math.round(10 * dustK)),
      pos: [0, 0, R * 0.25],
      radius: u => R * (0.72 + 0.2 * grow(u)),
      size: u => 0.1 * k * keys([0, 0.3], [0.12, 1], [0.75, 0.9], [1, 0])(u),
      variation: 0.55,
      speed: 1.5 * p.kick * k * calmK, lift: 1.6 * p.kick * k * calmK, gravity: 2.2, drag: 1.4, spin: 9,
      color: 'primary', color2: 'accent', color3: 'core',
      rim: 0.6, emissive: 0.18, fallback: 'none',
    });

    if (!calm) fx.feel({ at: holdEnd, shake: 0.08 });
    fx.sound('pop', { at: 0.06, pitch: 1.12, volume: 0.35 });
    fx.sound('charge', { at: 0.16, pitch: 0.72, volume: 0.4 });
    fx.sound('sweep', { at: 0.2, pitch: 0.68, volume: 0.26 });
    fx.sound('pop', { at: holdEnd, pitch: 0.68, volume: 0.5 });
  };
}

export default defineEffect({
  id: 'ambient.tiny-fingers-swelling-wall',
  title: 'Tiny fingers swelling wall',
  category: 'ambient',
  use: 'Place over a wall that hidden tiny fingers are gripping as it swells outward, as a tense warning of something about to break through.',
  find: {
    en: ['tiny fingers gripping swelling wall', 'wall swelling with tiny hands', 'little fingers pushing wall', 'fingers bulge wall', 'tiny hands pressing wall'],
    zh: ['小手指抓握鼓起的墙', '墙上鼓包的手指', '墙面鼓胀抓握', '小手扒墙', '墙壁凸起抓痕'],
  },
  events: ['attack.warning', 'spawn.enemy'],
  timing: 'once',
  duration: DUR,
  extent: 2.75,
  extentMax: 3.5,
  kind: 'deform',
  objects: ['wall'],
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.5, about: 'Half-width of the bulge swelling out of the wall.' },
    swell: { default: 0.8, min: 0.4, max: 1.1, about: 'How far the bulge pushes out and how hot its crest burns.' },
    fingers: { default: 6, min: 4, max: 8, about: 'Number of tiny fingers gripping around the bulge, rounded to a whole number.' },
    fingerLength: { default: 0.42, min: 0.26, max: 0.58, about: 'Length of each gripping finger in effect units.' },
    grip: { default: 0.6, min: 0.2, max: 1, about: 'How tightly the fingertips press into the swelling dome.' },
    hold: { default: 0.55, min: 0.3, max: 0.85, about: 'Seconds the wall stays swollen at full bulge before it snaps back.' },
    cracks: { default: 0.85, min: 0.3, max: 1, about: 'How far the pressure cracks spread out across the wall.' },
    dust: { default: 1, min: 0.2, max: 2, about: 'Share of plaster puffs, crumbs and chips thrown off the wall.' },
    kick: { default: 1, min: 0.5, max: 1.6, about: 'Speed the loose plaster is thrown out from the swelling wall.' },
  },
  variants: {
    tinyGrip: {
      about: 'A smaller, tighter bulge covered in many tiny fingers for a claustrophobic swarm scare.',
      colors: ['#b8c4d8', '#3a4256', '#6df0ff', '#ffffff'],
      params: { fingers: 8, fingerLength: 0.28, radius: 0.82, grip: 0.95, swell: 0.7 },
    },
    bigSwell: {
      about: 'A huge slow bulge bulging far out of the wall, gripped by only four oversized fingers.',
      colors: ['#c9a98a', '#5b4334', '#ffcf7a', '#fff6dc'],
      speed: 0.88,
      params: { radius: 1.45, swell: 1.05, fingers: 4, fingerLength: 0.55, grip: 0.45, hold: 0.8, cracks: 1, kick: 0.85 },
    },
    crumbling: {
      about: 'A dry, cracked wall shedding a heavy shower of pale plaster dust and crumbs.',
      colors: ['#d8d2c2', '#6e685c', '#f0e6c8', '#ffffff'],
      params: { cracks: 1, dust: 2, kick: 1.35, fingerLength: 0.46 },
    },
    fevered: {
      about: 'A red-hot frantic swell that snaps back in half a beat while plaster flies off fast.',
      colors: ['#ff8a4c', '#6b1e1a', '#ffd66b', '#fff4d8'],
      speed: 1.25,
      params: { hold: 0.3, kick: 1.5, swell: 1.0, radius: 1.15, grip: 0.9, fingers: 7 },
    },
    bareWall: {
      about: 'The swelling bulge, cracks, fingers and plaster alone, for a wall the game already draws.',
      parts: { wall: { off: true } },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
