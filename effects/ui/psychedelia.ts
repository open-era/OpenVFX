import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { oilPool } from '../../shapes/ui-oil-pool.ts';

type Params = 'radius' | 'blobs' | 'blobSize' | 'drift' | 'cycles' | 'film' | 'sheen' | 'beads' | 'lampAngle' | 'rim';

// Six seconds: a whole number of drawings in the stepped themes, and room for a slow life of a few seconds.
const PERIOD = 6;
// The dish's radius inside its quad; the quad leaves room for the rim's glow.
const DISH = 0.8;

/** Both versions share one builder; `calm` is reduced motion: the blobs hold still at the middle of their lives. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius: R, blobs, blobSize, drift, cycles, film, sheen, beads, lampAngle, rim } = fx.p as Record<Params, number>;
  const quad = R / DISH;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();
  const pool = {
    radius: DISH, count: Math.round(blobs), size: blobSize, drift, cycles: Math.round(cycles),
    phase, film, sheen, lamp: lampAngle, solid: flat ? 1 : 0, still: calm ? 1 : 0,
    seam: 0.02 * Math.max(1, chunk * 0.8), rim: 0.04 * rim * Math.max(1, chunk * 0.8),
  };
  // Over the release the blobs sink back to nothing each where it lies, then the dish closes.
  const drain = {
    size: keys([0, 1], [0.75, 1], [1, 0]),
    alpha: flat ? 1 : keys([0, 1], [0.6, 1], [1, 0]),
    p: { swell: keys([0, 1], [0.7, 0]) },
  };
  const shut = {
    size: keys([0, 1], [0.55, 1.03], [0.9, 0.3], [1, 0]),
    alpha: flat ? 1 : keys([0, 1], [0.7, 1], [1, 0]),
  };

  // The warm lamp over the dish: a soft pool of light above the surface on soft themes, and a light everywhere.
  if (soft) {
    fx.shape(glow, {
      name: 'lamp', space: 'ground', pos: [0, 0, 0.32 * R], size: quad * 1.35, color: 'accent', color2: 'core', glow: 1, alpha: 0.32, p: { power: 1.6 },
      close: { size: keys([0, 1], [1, 0.6]), alpha: ramp(1, 0, ease.out) },
    });
  }
  fx.light({
    name: 'lamp', color: 'accent', intensity: 0.8, radius: R * 3.2, close: { alpha: ramp(1, 0, ease.out) },
  });

  // Ground-stacked glass dish wall (base, mid wall, upper lip) framing the floating oil islands and sheen inside.
  // Stacked rings keep the 2D GL2 view clean with no horizontal lathe silhouette stripe across the water.
  fx.shape(oilPool, {
    name: 'dish', space: 'ground', pos: [0, 0, 0.015 * R], size: quad, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.5,
    p: { ...pool, mode: 2 }, close: shut,
  });
  fx.shape(oilPool, {
    name: 'dish', space: 'ground', pos: [0, 0, 0.065 * R], size: quad, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.35,
    alpha: flat ? 0.7 : 0.42, p: { ...pool, mode: 2 }, close: shut,
  });
  fx.shape(oilPool, {
    name: 'islands', space: 'ground', pos: [0, 0, 0.085 * R], size: quad, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35,
    p: { ...pool, mode: 0 }, close: drain,
  });
  fx.shape(oilPool, {
    name: 'sheen', space: 'ground', pos: [0, 0, 0.125 * R], size: quad, color: 'core', color2: 'core', color3: 'core', glow: 0.4,
    p: { ...pool, mode: 1 }, close: drain,
  });
  fx.shape(oilPool, {
    name: 'dish', space: 'ground', pos: [0, 0, 0.16 * R], size: quad, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.48,
    alpha: flat ? 0.85 : 0.55, p: { ...pool, mode: 2 }, close: shut,
  });

  // Small beads of oil that bead up off the surface, swell and sink. Life 2 s, so a stream closes over the period.
  fx.sprites({
    name: 'beads', space: 'ground', sprite: 'mote', rate: beads * fx.intensity, life: [1, 2], from: { shape: 'disc', r: R * 0.85 },
    depthOffset: (p) => 0.12 * R + 0.16 * Math.sin(Math.PI * p.u) + (p.r[3] - 0.5) * 0.1,
    speed: calm ? 0 : [0.05, 0.3], drag: 0.6, size: [0.05, 0.11], sizeOver: bump(0.45),
    alphaOver: flat ? undefined : fade(0.25, 0.4), color: ['accent', 'primary', 'core', 'secondary'], glow: 0.7,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('rise', { volume: 0.45 });
  fx.sound('pop', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'ui.psychedelia',
  title: 'Overhead oil pool',
  category: 'ui',
  kind: 'liquid',
  use: 'A slow liquid-light backdrop for a menu, a pause screen, a trippy level or a potion: place it at the middle of the area it should fill, and stop it when the scene ends.',
  find: {
    en: ['oil pool', 'liquid light', 'psychedelic', 'lava lamp', 'oil and water', 'liquid projector', 'colour blobs', 'trippy background', 'drops', 'fluid art'],
    zh: ['油水', '迷幻', '液体光影', '熔岩灯', '彩色油滴', '流体', '迷幻背景'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: 1.2,
  attack: 0.9,
  extent: 2.2,
  // At radius 3.4 the lamp's glow reaches 1.35 x radius / 0.8 units.
  extentMax: 5.8,
  params: {
    radius: { default: 1.6, min: 0.7, max: 3.4, about: 'Radius of the dish in units; 1.6 is a plate a few characters wide.' },
    blobs: { default: 6, min: 2, max: 8, about: 'Most blobs of oil afloat at once; fewer leaves more clear water. Rounded.' },
    blobSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the blobs: 0.5 draws small beads, 1.6 big slabs that press into each other.' },
    drift: { default: 0.5, min: 0, max: 1.5, about: 'How far each blob drifts over its life; 0 holds every blob where it swells.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Lives each blob lives every 6 s: 3 swells and sinks three times as fast. Rounded.' },
    film: { default: 1, min: 0, max: 2, about: 'Strength of the colour rings inside each blob, like a film of oil; 0 for flat tints.' },
    sheen: { default: 1, min: 0, max: 2, about: 'Strength and size of the lamp highlights on the blobs; 0 for none.' },
    beads: { default: 8, min: 0, max: 30, about: 'Tiny beads of oil that swell on the surface each second; 0 for none.' },
    lampAngle: { default: 0.8, min: -3.1, max: 3.1, about: 'Direction the lamp is, in radians (0 on the right, 1.57 above): it moves every highlight and shadow.' },
    rim: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the glass rim of the dish.' },
  },
  variants: {
    lava: {
      about: 'Hot orange and magenta slabs that swell slowly and press hard together, like a lava lamp.',
      colors: ['#ff5a1f', '#ffb21f', '#ff2d6f'], params: { blobSize: 1.4, cycles: 1, drift: 0.3, film: 0.5, blobs: 5 }, speed: 0.8,
    },
    mint: {
      about: 'Cool green and blue beads, many and small, with strong colour rings, for a potion or a pond.',
      colors: ['#3cf0b0', '#2a7bff', '#c7fff0'], params: { blobSize: 0.6, blobs: 8, film: 1.8, beads: 20 },
    },
    frenzy: {
      about: 'Blobs that swell and sink three times as fast, drift far and throw beads: a loud, trippy burst.',
      params: { cycles: 3, drift: 1.4, film: 2, beads: 28, sheen: 1.4 },
    },
    still: {
      about: 'A quiet pool: few clear blobs with no colour rings or beads, a soft sheen and the lamp low on one side.',
      params: { blobs: 3, film: 0, beads: 0, sheen: 0.6, drift: 0.15, lampAngle: 2.4 },
      parts: { lamp: { off: true } }, volume: 0.4, shake: 0,
    },
    mini: {
      about: 'A saucer a character wide with a few beads, to sit under an item or a button.',
      params: { radius: 0.8, blobs: 4, beads: 4, rim: 1.4 }, volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
