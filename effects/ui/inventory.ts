import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cellFrame, gemCut } from '../../shapes/ui-cell.ts';

/** Seconds in all: the gem drifts in, overshoots, settles, rests a moment, then cell and gem close up together. */
const TOTAL = 1.5;
/** Seconds the cell and gem take to close up at the end. */
const EXIT = 0.22;
/** The cell outline's half-size as a share of its quad: the rest is room for its glow. */
const FRAME = 0.5;
/** The flare's quad is this many cell half-sizes, so the ring has room to swell without its glow being cut off. */
const ROOM = 3.2;
const DEG = Math.PI / 180;

export default defineEffect({
  id: 'ui.inventory',
  title: 'Magnet cell snap',
  category: 'ui',
  use: 'An item is dropped into an inventory slot. Play it on the empty cell: the item drifts in from the side, overshoots, the cell edge flares once and the item settles inside a crisp outline.',
  find: {
    en: ['inventory', 'inventory slot', 'snap to grid', 'item slot', 'drop item', 'equip', 'grid snap', 'cell snap', 'loot slot'],
    zh: ['背包', '物品栏', '格子吸附', '放入格子', '装备栏', '物品放置'],
  },
  events: ['ui.confirm', 'ui.select', 'item.drop'],
  timing: 'once',
  duration: TOTAL,
  extent: 3,
  // The gem starts up to 4 units away and is drawn up to 1.2 units across; a wide cell's flare is a little further out.
  extentMax: 5.4,
  source: 'inventory/magnet-cell',
  params: {
    snapSpeed: { default: 1, min: 0.75, max: 2.5, about: 'How fast the gem is drawn into the cell: 2.5 snaps it in a third of the usual time.' },
    overshoot: { default: 0.55, min: 0, max: 1.2, about: 'How far the gem runs past the cell centre before it settles back, in cell half-widths; 0 for none.' },
    glowWidth: { default: 1, min: 0.4, max: 2.2, about: 'Width and reach of the flare that leaves the cell edge: 0.4 a thin flick, 2.2 a broad flash.' },
    cellSize: { default: 0.8, min: 0.5, max: 1.3, about: 'Half the width of the cell, in units.' },
    gemSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the gem as a share of the usual size.' },
    distance: { default: 2.2, min: 1.5, max: 4, about: 'How far from the cell centre the gem starts, in units.' },
    from: { default: 150, min: -180, max: 180, about: 'Direction the gem comes from, in degrees counter-clockwise from the right: 150 is upper left.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Sparks that jump off the cell edge as the gem settles; 0 for none.' },
    facets: { default: 6, min: 4, max: 8, about: 'Number of flat sides on the gem. Rounded to a whole number.' },
  },
  variants: {
    ruby: {
      about: 'A deep red, larger gem with a heavier settle, for a rare find.',
      colors: ['#ff3a4d', '#b3122e', '#ffb199', '#ff7a5c'], params: { gemSize: 1.25, overshoot: 0.35, facets: 8, sparks: 14 },
    },
    snappy: {
      about: 'A fast, tight snap with almost no overshoot, for sorting many items quickly.',
      params: { snapSpeed: 2.4, overshoot: 0.15, glowWidth: 0.6, sparks: 4, distance: 1.8 }, volume: 0.7,
    },
    bouncy: {
      about: 'A slow, rubbery drop that runs far past the cell before it settles, with a broad flare.',
      params: { snapSpeed: 0.8, overshoot: 1.15, glowWidth: 1.8, sparks: 16 }, colors: ['#ffb830', '#ff6f3c', '#fff1a6', '#ffd75e'],
    },
    frost: {
      about: 'A cool, large cell and a pale square-cut gem with no trail, for an ice or crystal slot.',
      colors: ['#7fe3ff', '#3f8dff', '#e8fbff', '#b8f0ff'], params: { cellSize: 1.1, facets: 4, gemSize: 1.1, sparks: 6 },
      parts: { trail: { off: true } },
    },
    quiet: {
      about: 'Just the gem and the cell: no trail, no sparks, no glow, for a busy inventory screen.',
      params: { sparks: 0, glowWidth: 0.5 }, parts: { trail: { off: true }, glow: { off: true } }, volume: 0.5,
    },
  },
  build(fx) {
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const half = fx.p.cellSize;
    const gemR = 0.62 * half * fx.p.gemSize;
    const dist = fx.p.distance;
    const snap = fx.p.snapSpeed;
    const over = fx.p.overshoot * half;
    const a = fx.p.from * DEG;
    const dx = Math.cos(a);
    const dy = Math.sin(a);

    // ---- the gem's path: it drifts in along a gentle arc, gathering speed like something pulled by a magnet, runs
    // past the cell centre by `over`, and settles back. All of it is a pure function of the time in seconds.
    const drift = 0.52 / snap;
    const settle = 0.2 / snap;
    const land = drift + settle;
    const along = (t: number): number => {
      if (t < drift) {
        const e = ease.inOut(t / drift);
        return dist + (-over - dist) * e;
      }
      if (t < land) return -over * (1 - ease.out((t - drift) / settle));
      return 0;
    };
    const gemAt = (t: number): readonly [number, number] => {
      const s = along(t);
      // A sideways bow that is widest early and closes as the gem arrives.
      const e = t < drift ? ease.inOut(t / drift) : 1;
      const bow = 0.16 * dist * Math.sin(Math.PI * Math.min(1, e * 1.15)) * (1 - e);
      return [dx * s - dy * bow, dy * s + dx * bow];
    };
    const gemZ = (t: number): number => {
      if (t < drift) {
        const e = ease.inOut(t / drift);
        return 0.62 * (1 - e) + 0.06 * Math.sin(Math.PI * e);
      }
      if (t < land) return 0.05 - 0.08 * Math.sin(Math.PI * ((t - drift) / settle));
      return 0.05;
    };
    const gemAt3 = (t: number): readonly [number, number, number] => {
      const [x, y] = gemAt(t);
      return [x, y, gemZ(t)];
    };
    // The first moment the gem touches the cell's edge (square, so the larger of |x| and |y|).
    let touch = drift;
    let found = false;
    for (let i = 0; i <= 160; i += 1) {
      const t = (i / 160) * drift;
      const [x, y] = gemAt(t);
      if (!found && Math.max(Math.abs(x), Math.abs(y)) <= half + 0.6 * gemR) {
        touch = t;
        found = true;
      }
    }
    const [tx, ty] = gemAt(touch);
    const edgeAt = half / Math.max(Math.abs(tx), Math.abs(ty), 1e-6);
    const exitAt = Math.min(land + 0.3, TOTAL - EXIT);
    const appear = (t: number): number => 0.55 + 0.45 * ease.outCubic(Math.min(1, t / 0.12));
    const closing = (t: number): number => {
      const c = 1 - ease.in(Math.min(1, Math.max(0, (t - exitAt) / EXIT)));
      return c < 0.28 ? 0 : c;
    };
    // Time on a layer that starts at `at` and lasts `dur`, read from its own 0..1.
    const clock = (at: number, dur: number) => (u: number): number => at + u * dur;
    const whole = clock(0, TOTAL);

    // ---- the cell: an empty square that lights where the gem touches it and closes to a crisp, brighter outline.
    const lineW = 0.11 * half * Math.sqrt(chunk);
    const quad = half / FRAME;
    const settled = (t: number): number => ease.out(Math.min(1, Math.max(0, (t - touch) / Math.max(land - touch, 0.05))));
    fx.shape(cellFrame, {
      name: 'cell', facing: 'upright', pos: [0, 0, -0.04], size: (u) => quad * appear(whole(u)) * closing(whole(u)), color: 'accent', color2: 'primary', glow: 0.7,
      alpha: soft ? (u) => 0.62 + 0.38 * settled(whole(u)) : undefined,
      p: {
        half: FRAME, corner: 0.2 * FRAME,
        width: (u) => {
          const t = whole(u);
          const crisp = 1 + 0.3 * settled(t) + 0.5 * bump(0.5)(Math.min(1, Math.max(0, (t - land + 0.05) / 0.2)));
          return (lineW / quad) * crisp;
        },
        pool: soft ? (u) => 0.5 * bump(0.25)(Math.min(1, Math.max(0, (whole(u) - touch) / 0.45))) : 0,
      },
    });

    // ---- the flare: the cell's edge swells once, thin and bright, and is gone.
    const flareDur = 0.34 + 0.12 * fx.p.glowWidth;
    const flareQuad = half * ROOM;
    const flareW = 0.28 * fx.p.glowWidth * half * Math.sqrt(chunk);
    const flareHalf = half * (1.28 + 0.22 * fx.p.glowWidth);
    fx.shape(cellFrame, {
      name: 'flare', at: touch, dur: flareDur, facing: 'upright', pos: (u) => [0, 0, 0.04 + 0.34 * ease.outCubic(u)], size: flareQuad, color: 'core', color2: 'primary', glow: 1,
      alpha: soft ? fade(0.1, 0.7) : undefined,
      p: {
        half: (u) => (half + (flareHalf - half) * ease.outCubic(u)) / flareQuad,
        corner: (u) => (0.2 * (half + (flareHalf - half) * ease.outCubic(u))) / flareQuad,
        width: (u) => (flareW * (1 - ease.out(u))) / flareQuad, bloom: 1.2,
      },
    });
    // A bright glint at the very spot on the edge the gem touched.
    fx.sprites({
      name: 'flare', sprite: 'flare', at: touch, count: 1, life: 0.3, speed: 0, from: { shape: 'point', at: [tx * edgeAt, ty * edgeAt] },
      depthOffset: 0.06,
      size: 0.45 * Math.sqrt(chunk) * (0.6 + 0.4 * half), sizeOver: keys([0, 0.3], [0.25, 1], [1, 0]), rot: 0, color: 'core', glow: 1,
    });

    // ---- the gem: it spins a little as it comes in and is upright and still when it lands.
    const gemQuad = gemR / 0.85;
    const squash = (t: number): number => 1 + 0.13 * bump(0.3)(Math.min(1, Math.max(0, (t - touch) / 0.16))) + 0.1 * bump(0.35)(Math.min(1, Math.max(0, (t - drift) / 0.24)));
    if (soft) {
      fx.shape(glow, {
        name: 'glow', size: (u) => 2.6 * gemQuad * appear(whole(u)) * closing(whole(u)),
        pos: (u) => { const [x, y, z] = gemAt3(whole(u)); return [x, y, z - 0.04]; },
        color: 'primary', color2: 'core', glow: 1,
        alpha: (u) => 0.28 + 0.2 * bump(0.5)(Math.min(1, Math.max(0, (whole(u) - touch) / 0.4))), p: { power: 1.7 },
      });
    }
    fx.shape(gemCut, {
      name: 'gem', facing: 'upright', pos: (u) => gemAt3(whole(u)), rot: (u) => 0.9 * (1 - ease.smooth(Math.min(1, whole(u) / land))),
      size: (u) => gemQuad * appear(whole(u)) * squash(whole(u)) * closing(whole(u)), color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
      p: { radius: 0.85, sides: Math.round(fx.p.facets), table: 0.52 },
    });

    // ---- the trail: a short band the gem pulls behind it on the way in, thinning to nothing as it arrives.
    fx.ribbon({
      name: 'trail', dur: land, color: ['secondary', 'primary', 'core'], head: 1, tail: 0,
      path: (s, u) => gemAt3(Math.max(0, u * land - (1 - s) * 0.16)),
      width: (u) => 1.1 * gemR * (1 - ease.in(u)) * Math.min(1, u / 0.06 + 0.3), alpha: soft ? 0.85 : undefined, glow: 0.8,
    });

    // ---- sparks jump off the cell's edge as the gem settles.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: drift, count: fx.p.sparks * fx.intensity, emit: 0.05, life: [0.28, 0.46],
      from: { shape: 'ring', r: half * 1.04 }, speed: [1.2, 3], drag: 3, gravity: 3.2,
      depthOffset: (p) => 0.06 + (p.r[3] - 0.5) * 0.9 * (0.25 + 0.75 * p.u),
      size: [0.06, 0.11], aspect: [2, 3.4], sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]), alphaOver: soft ? fade(0, 0.35) : undefined,
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    // The cell's light: one quick brightening where the gem touches the edge.
    fx.light({ name: 'glow', at: touch, dur: 0.5, pos: [0, 0], color: 'primary', intensity: bump(0.2), radius: 3 * half + 1 });

    fx.sound('pop', { at: touch, volume: 0.5 });
    fx.sound('sparkle', { at: land, volume: 0.55, pitch: 1.1 });
  },
});
