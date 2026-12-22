import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { seabedBed, seagrassFan } from '../../shapes/foam-seagrass.ts';

type Params = 'tufts' | 'blades' | 'height' | 'spread' | 'width' | 'sway' | 'strands' | 'strandWidth' | 'weave' | 'froth' | 'bubbles';

// Four seconds is 60 drawings at 15 fps and 48 at 12 fps, and the longest bubble life (2 s) divides it.
const PERIOD = 4;
const RELEASE = 0.8;
const UP = Math.PI / 2;

// Close curves over the release (0 at stop, 1 at its end): hold, then shrink and fade before the end.
const CLOSE_ALPHA = keys([0, 1], [0.4, 1], [0.78, 0]);
const CLOSE_SIZE = keys([0, 1], [0.45, 1], [0.85, 0]);
const CLOSE_BUBBLE = keys([0, 1], [0.3, 1], [0.86, 0]);
const ATTACK = 0.2;

interface FrothBead {
  k: number;
  s0: number;
  ox: number;
  oy: number;
  oz: number;
  size: number;
  ring: boolean;
  accent: boolean;
  bob: number;
  drift: number;
  rot: number;
  aspect: number;
  glow: number;
}

function make(motion: number) {
  return function build(fx: Fx<Params>) {
    const { tufts, blades, height, spread, width, sway, strands, strandWidth, weave, froth, bubbles } = fx.p as Record<Params, number>;
    const soft = fx.look.edge > 0.2;
    const strength = Math.sqrt(fx.intensity);
    const nTufts = Math.max(2, Math.min(5, Math.round(tufts * (0.6 + 0.4 * fx.intensity))));
    const nStrands = Math.max(1, Math.min(5, Math.round(strands * (0.7 + 0.3 * fx.intensity))));
    const nBlades = Math.max(4, Math.min(8, Math.round(blades * (0.6 + 0.4 * fx.intensity))));
    const curl = 0.42 * sway;
    const tide0 = fx.rand.next() * TAU;
    const calm = motion === 1 ? 1 : 0.45 + 0.55 * motion;
    // Full current sweeps the tide once per loop; reduced motion keeps a calm sway.
    const tide = (u: number): number => (motion === 1 ? TAU * u : motion * 2.2 * Math.sin(TAU * u));

    // ---- 1. Seabed: rippled sand patch and root mat on the floor, with half-buried pebbles for contact in 3D.
    const bedX = spread * 1.15 + sway * 0.3 + 0.35;
    const bedZ = 0.62 + weave * 0.35;
    fx.shape(seabedBed, {
      name: 'seabed', space: 'ground', pos: [0, 0], size: [bedX, bedZ],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      close: { alpha: CLOSE_ALPHA, size: CLOSE_SIZE },
      p: { seed: tide0 / TAU, ripple: 1.1, roots: 0.55 },
    });
    fx.mesh({
      name: 'seabed', geometry: 'chunks',
      count: Math.max(5, Math.round(8 * fx.intensity)),
      size: 0.05 + 0.022 * spread,
      radius: spread * 0.86,
      variation: 0.6, speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28, emissive: 0.015,
      close: { size: CLOSE_SIZE },
      fallback: 'none',
    });

    // ---- 2. Seagrass: tufts on upright cards spread across the bed in depth and turned a little outward.
    for (let j = 0; j < nTufts; j++) {
      const lane = nTufts > 1 ? (2 * j) / (nTufts - 1) - 1 : 0;
      const x = lane * spread * 0.62 + 0.04 * spread * Math.sin(j * 2.1 + tide0);
      // Depth runs against the lane so the bed stays spread when the camera turns to 45 degrees.
      const z = -lane * 0.55 + 0.07 * Math.sin(j * 1.7 + tide0);
      const tall = height * (1 - 0.16 * Math.abs(lane) - 0.05 * fx.rand.next());
      const fanSpread = spread * 0.5 * (0.88 + 0.24 * fx.rand.next());
      const span = fanSpread * 0.8 + sway * 1.02 + curl * 1.04 + width * 1.3 + 0.08;
      const yaw = lane * 0.34 + (fx.rand.next() - 0.5) * 0.12;
      const facing: readonly [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const seed = (fx.rand.next() + j * 0.37 + tide0 / TAU) % 1;
      fx.shape(seagrassFan, {
        name: 'seagrass',
        pos: [x, 0.52 * tall, z], facing,
        size: [span, 0.56 * tall],
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: soft ? 0.08 : 0,
        close: { alpha: CLOSE_ALPHA, size: CLOSE_SIZE },
        p: {
          span, height: tall, width: width * (0.9 + 0.2 * fx.rand.next()), spread: fanSpread, blades: nBlades,
          sway: sway * calm, curl: curl * calm, seed, tide,
          lean: lane * 0.16 * spread, root: 0,
        },
      });
    }

    // ---- 3. Foam strands: frothy lace ribbons weaving in x, height and depth through the grass.
    const xHalf = spread * 1.02 + sway * 0.32 + strandWidth;
    const seeds: { phx: number; phy: number; phz: number; ph: number }[] = [];
    for (let k = 0; k < nStrands; k++) {
      seeds.push({
        phx: fx.rand.next() * TAU, phy: fx.rand.next() * TAU,
        phz: fx.rand.next() * TAU, ph: fx.rand.next() * TAU,
      });
    }
    const strandPoint = (k: number, s: number, u: number): [number, number, number] => {
      const sd = seeds[k]!;
      const at = TAU * u;
      const sm = Math.sin(Math.PI * s);
      const wave = Math.sin(TAU * s + sd.phz + at);
      const wave2 = Math.sin(TAU * 2 * s - sd.phz - 2 * at);
      const lane = (k - (nStrands - 1) / 2) * 0.09;
      const x = (s * 2 - 1) * xHalf + calm * sm * (0.16 * weave * wave + 0.1 * spread * Math.sin(at + s * 3.1 + sd.phx));
      const y = height * (0.55 + lane + calm * (0.07 + 0.08 * weave) * Math.sin(TAU * (s + u) + sd.phy))
        + height * calm * 0.03 * Math.sin(TAU * (s * 2) - at + sd.phy * 1.7);
      const z = weave * calm * (0.76 * wave + 0.24 * wave2);
      return [x, y, z];
    };
    for (let k = 0; k < nStrands; k++) {
      const sd = seeds[k]!;
      fx.ribbon({
        name: 'foamStrands', segments: 52,
        path: (s, u) => strandPoint(k, s, u),
        width: u => strandWidth * (0.84 + 0.16 * Math.sin(TAU * u + sd.ph)),
        taper: s => {
          const end = Math.sqrt(Math.max(0, Math.sin(Math.PI * s)));
          const bead = 0.46 + 0.54 * (0.5 + 0.5 * Math.sin(s * 50 + sd.ph * 3));
          const fine = 0.86 + 0.14 * Math.sin(s * 116 + sd.phx);
          return end * bead * fine;
        },
        color: ['accent', 'core', 'core', 'accent'],
        glow: soft ? 0.22 : 0.1,
        alpha: 1, close: { size: CLOSE_SIZE, alpha: CLOSE_ALPHA },
      });
    }

    // ---- 4. Foam froth: clumps and bubbles strung along each strand, drawn as spatial marks in 3D.
    const frothCount = Math.max(6, Math.round(froth * (0.65 + 0.35 * fx.intensity)));
    const perStrand = Math.max(2, Math.round(frothCount / nStrands));
    // World-space sim marks grow by the theme's chunk factor; undo it so froth clumps keep their size.
    const markK = fx.look.chunk > 1 ? 1 / fx.look.chunk : 1;
    fx.sim({
      name: 'foamFroth', facing: 'upright',
      init(rng): FrothBead[] {
        const out: FrothBead[] = [];
        for (let k = 0; k < nStrands; k++) {
          for (let j = 0; j < perStrand; j++) {
            const s0 = Math.min(0.94, Math.max(0.06, 0.08 + 0.84 * ((j + 0.5 + 0.3 * (rng.next() - 0.5)) / perStrand)));
            const ring = rng.next() < 0.4;
            out.push({
              k, s0, ring,
              ox: (rng.next() - 0.5) * strandWidth * 0.9,
              oy: (rng.next() - 0.5) * strandWidth * 0.9,
              oz: (rng.next() - 0.5) * 0.16,
              size: ring ? strandWidth * rng.range(0.35, 0.75) : strandWidth * rng.range(0.55, 1.15),
              accent: rng.next() < 0.28,
              bob: rng.next(), drift: rng.sign() * rng.range(0.015, 0.06),
              rot: rng.next() * TAU, aspect: ring ? rng.range(0.92, 1.08) : rng.range(1, 1.55),
              glow: rng.range(0.12, 0.38),
            });
          }
        }
        return out;
      },
      step() {},
      draw(state, pen, t, io) {
        const intro = Math.min(1, t / ATTACK);
        const grow = intro * intro * (3 - 2 * intro);
        if (grow <= 0.002) return;
        const u = ((t / PERIOD) % 1 + 1) % 1;
        const shown = Math.min(state.length, Math.round(state.length * io.density));
        for (let i = 0; i < shown; i++) {
          const b = state[i]!;
          const s = Math.min(0.97, Math.max(0.03, b.s0 + b.drift * Math.sin(TAU * u + b.bob * TAU)));
          const p = strandPoint(b.k, s, u);
          const pulse = 0.84 + 0.16 * Math.sin(TAU * (2 * u + b.bob));
          const tint: Role = b.accent ? 'accent' : 'core';
          pen.mark({
            x: p[0] + b.ox * (0.8 + 0.2 * Math.sin(TAU * u + b.rot)),
            y: p[1] + b.oy,
            z: p[2] + b.oz,
            size: b.size * pulse * markK * grow * (0.9 + 0.1 * strength),
            sprite: b.ring ? 'ring' : 'disc',
            color: tint,
            alpha: 1,
            aspect: b.aspect,
            rot: b.rot + motion * 0.55 * Math.sin(TAU * u + b.bob),
            glow: b.glow,
            rand: b.bob,
          });
        }
      },
    });

    // ---- 5. Rising bubbles: a sparse buoyant stream rising through the bed in three dimensions.
    const bubbleR = 0.52 * spread + 0.08;
    fx.sprites({
      name: 'bubbles', sprite: 'ring',
      rate: bubbles * fx.intensity,
      life: [1, 2],
      from: { shape: 'disc', r: bubbleR, at: [0, 0.55 * height] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.55 * height, 0], r: bubbleR }, flowZ: 0.1 },
      dir: UP, spread: 0.5, speed: [0.1, 0.3], gravity: -0.4, drag: 1.5,
      size: [0.06, 0.14], sizeOver: keys([0, 0.25], [0.18, 0.72], [0.85, 1], [1, 0.55]),
      alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.45 : 0.1,
      close: { size: CLOSE_BUBBLE },
    });

    fx.sound('water', { loop: true, volume: 0.14 });
  };
}

export default defineEffect({
  id: 'water.foam-strands',
  title: 'Foam strands swaying among seagrass',
  category: 'water',
  use: 'Place on a seabed or shallow reef where white foam strands should weave and sway between living seagrass blades.',
  find: {
    en: ['foam strands swaying among seagrass', 'frothy threads weaving through seagrass', 'sea foam lace between swaying grass blades', 'white foam ribbons in an eelgrass bed', 'frothy strands in moving underwater grass'],
    zh: ['海草间摇曳的白色泡沫丝', '海草中飘荡的泡沫带', '随水草摆动的泡沫长丝', '海草床里的白色泡沫条'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  center: [0, 1.35], extent: 2.05, extentMax: 2.95,
  kind: 'strips', objects: ['seagrass', 'seabed'],
  params: {
    tufts: { default: 3, min: 2, max: 5, about: 'How many separate seagrass tufts rise from the seabed.' },
    blades: { default: 6, min: 4, max: 8, about: 'How many blades grow in each tuft.' },
    height: { default: 2.6, min: 1.8, max: 3.3, about: 'Height of the tallest seagrass blades.' },
    spread: { default: 1.25, min: 0.75, max: 1.7, about: 'How far the bed of seagrass fans out to either side.' },
    width: { default: 0.08, min: 0.05, max: 0.12, about: 'Half-width of a single seagrass blade.' },
    sway: { default: 0.32, min: 0.12, max: 0.52, about: 'Distance the current sweeps the blade tips from side to side.' },
    strands: { default: 3, min: 1, max: 5, about: 'Number of foam strands weaving through the grass.' },
    strandWidth: { default: 0.14, min: 0.08, max: 0.2, about: 'Width of a foam strand at its thickest point.' },
    weave: { default: 0.55, min: 0.2, max: 0.85, about: 'How far the foam strands swing in depth and sideways across the bed.' },
    froth: { default: 60, min: 16, max: 72, about: 'Froth clumps and bubbles clustered along the foam strands.' },
    bubbles: { default: 8, min: 3, max: 16, about: 'Air bubbles rising through the bed per second.' },
  },
  variants: {
    stillWater: {
      about: 'A sheltered lagoon where slender grass and two thin foam strands barely drift.',
      speed: 0.6,
      params: { tufts: 2, blades: 5, height: 2.2, spread: 1.02, width: 0.065, sway: 0.13, strands: 2, strandWidth: 0.1, weave: 0.22, froth: 24, bubbles: 3 },
    },
    eelgrassMeadow: {
      about: 'A dense natural green meadow with broad blades and thick white foam across the bed.',
      colors: ['#3d9c62', '#12483d', '#a7e6c4', '#fbfff8'],
      params: { tufts: 5, blades: 8, width: 0.11, strandWidth: 0.17, froth: 68, bubbles: 12 },
    },
    frothySurge: {
      about: 'A strong current whips many broad foam strands and froth through a fast swaying bed.',
      speed: 1.4,
      params: { sway: 0.52, weave: 0.85, strands: 5, strandWidth: 0.2, froth: 72, bubbles: 16, spread: 1.62 },
    },
    nightTide: {
      about: 'A deep blue night tide with cool glowing foam and fewer rising bubbles.',
      colors: ['#2e5f9f', '#141d44', '#9ec8ff', '#ffffff'],
      speed: 0.8,
      params: { height: 3.05, width: 0.072, strands: 4, weave: 0.7, froth: 64, bubbles: 5 },
    },
  },
  build: make(1),
  reduced: make(0.12),
});
