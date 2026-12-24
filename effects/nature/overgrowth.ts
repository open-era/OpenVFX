import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { facade } from '../../shapes/nature-facade.ts';

type Params = 'tendrils' | 'storeys' | 'leaves' | 'leafSize' | 'curl' | 'thickness' | 'buds' | 'reach' | 'shedding';

/** Seconds one climb takes: grow, stand, draw back. 6 s is a whole number of drawings at 12 and 15 a second. */
const PERIOD = 6;
const RELEASE = 0.8;
/** A storey, in units. */
const STOREY = 0.9;
/** Half the width a vine may wander in. */
const SPREAD = 1.3;
/** The share of the period the head spends climbing, and where standing ends and drawing back begins. */
const CLIMB = 0.62;
const STAND = 0.86;

const clamp = (x: number): number => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'nature.overgrowth',
  title: 'Ivy curtain',
  category: 'nature',
  kind: 'growth',
  objects: ['wall'],
  use: 'Ivy climbs a building front, storey by storey, in a ruined or abandoned place. Play it with its foot on the ground in front of the wall and stop it when the place is cleared.',
  find: {
    en: ['ivy', 'overgrowth', 'vines climbing', 'ivy curtain', 'creeper', 'nature reclaiming ruins', 'overgrown wall', 'climbing plant', 'facade vines'],
    zh: ['常春藤', '藤蔓', '爬墙植物', '荒废建筑', '植物蔓延', '自然夺回'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 3.1,
  center: [0, 2.7],
  extentMax: 5.6,
  source: 'overgrowth/ivy-curtain-rising',
  params: {
    tendrils: { default: 5, min: 2, max: 7, about: 'Vines climbing the wall at once. Rounded to a whole number.' },
    storeys: { default: 6, min: 3, max: 9, about: 'Storeys of wall, three windows each. Rounded to a whole number.' },
    leaves: { default: 6, min: 2, max: 9, about: 'Leaves along each vine. Rounded to a whole number.' },
    leafSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the leaves.' },
    curl: { default: 1, min: 0.3, max: 2, about: 'How far each vine wanders from a straight climb.' },
    thickness: { default: 1, min: 0.6, max: 2.2, about: 'Thickness of the stems.' },
    buds: { default: 7, min: 0, max: 16, about: 'Buds and berries on the vines; 0 for none. Rounded to a whole number.' },
    reach: { default: 0.9, min: 0.5, max: 1, about: 'How far up the wall the vines get, as a share of its height.' },
    shedding: { default: 7, min: 0, max: 20, about: 'Leaves let go and drifting down per second; 0 for none.' },
  },
  variants: {
    autumn: {
      about: 'Late-season ivy: red and amber leaves, many of them coming loose.',
      colors: ['#c8501e', '#8a2a10', '#f2b53c', '#fff1c8'], params: { shedding: 16, buds: 3 },
    },
    jungle: {
      about: 'A thick tangle: many wide-leaved, heavy stems climbing a tall wall.',
      params: { tendrils: 7, leaves: 9, leafSize: 1.4, thickness: 1.7, storeys: 8 },
    },
    thorns: {
      about: 'Sparse, dark, twisting briars with berries and hardly any leaves.',
      colors: ['#5a2a6a', '#2a1238', '#d8344c', '#f0d0ff'], params: { tendrils: 3, leaves: 2, curl: 1.8, buds: 14, leafSize: 0.7 },
    },
    bare: {
      about: 'Only the vines themselves, creeping up fast with no leaves and no wall.',
      parts: { leaves: { off: true }, wall: { off: true } }, speed: 1.5,
    },
  },
  build(fx) {
    const n = Math.round(fx.p.tendrils);
    const storeys = Math.round(fx.p.storeys);
    const m = Math.round(fx.p.leaves);
    const nb = Math.round(fx.p.buds);
    const H = storeys * STOREY;
    const reachH = fx.p.reach * H;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Unrecoloured, ivy is the green of growth; given colours of its own it takes the roles that carry every colour.
    const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'good');
    const stemPaint = own('tendrils', 'primary');
    const leafPaint = own('leaves', 'secondary');

    // Where vine j stands and how it climbs: a gentle weave, a little different for each.
    const startX = (j: number): number => (n === 1 ? 0 : -SPREAD + (2 * SPREAD * j) / (n - 1));
    // In space the wall stands upright at z = 0 and each vine arches off its face and weaves in depth,
    // each in its own lane, feet and crowns close to the masonry and the climb swelling out between.
    const point = (j: number, s: number): Vec3 => {
      const arch = Math.sin(Math.PI * clamp(s));
      return [
        startX(j) + 0.2 * fx.p.curl * Math.sin(s * H * 1.7 + j * 2.1) + 0.08 * fx.p.curl * Math.sin(s * H * 4.3 + j),
        s * reachH,
        0.02 + arch * (0.04 + 0.06 * (j % 3) + 0.32 * arch * (0.5 + 0.35 * Math.sin(s * H * 2.6 + j * 1.9)) + 0.05 * Math.sin(s * H * 4.3 + j)),
      ];
    };
    // Each vine is at its own point of the climb, so there is always ivy on the wall.
    const phase = (j: number, u: number): number => (((u + (j * 0.37) % 1) % 1) + 1) % 1;
    const widthAt = (j: number, u: number, base: number): number => {
      const ph = phase(j, u);
      const out = 1 - ease.smooth(clamp((ph - STAND) / (1 - STAND)));
      return base * out * (ph > 0 ? 1 : 0);
    };
    const headAt = (j: number, u: number): number => clamp(phase(j, u) / CLIMB);
    const stem = Math.max(0.12 * fx.p.thickness * Math.sqrt(chunk), pix ? 0.14 : 0);
    const shut = { size: keys([0, 1], [0.7, 0]) };
    const shutRibbon = { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) };

    // The wall: weathered render and a window to every bay, a little dimmer than the ivy so the ivy reads.
    fx.shape(facade, {
      name: 'wall', size: [1.9, (storeys * STOREY) / 2], pos: [0, (storeys * STOREY) / 2, 0], facing: 'upright', color: 'secondary', color2: 'accent', glow: 0,
      alpha: soft ? 0.8 : 1, p: { wear: soft ? 0.5 : 0.8 }, close: flat ? { size: keys([0, 1], [0.5, 0]) } : undefined,
    });
    if (soft) {
      fx.shape(glow, {
        name: 'wall', pos: [0, H * 0.5, 0.012], facing: 'upright', size: [2.4, H * 0.62], color: 'accent', color2: 'secondary', glow: 1,
        alpha: 0.1, p: { power: 1.6 },
      });
    }

    // Stems first, then every leaf, then the tips: runs of one kind of layer are drawn as one item.
    for (let j = 0; j < n; j++) {
      fx.ribbon({
        name: 'tendrils', path: (s) => point(j, s), head: (u) => headAt(j, u), tail: 0,
        width: (u) => widthAt(j, u, stem), taper: (s) => 0.35 + 0.65 * s, color: [stemPaint, stemPaint, leafPaint],
        glow: 0.3, segments: 20, close: shutRibbon,
      });
    }
    // Leaves unfold from the stem as the head passes them, alternating sides, and go with the vine.
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < m; k++) {
        const s = ((k + 0.6) / m) * 0.97;
        const side = (k + j) % 2 === 0 ? 1 : -1;
        const t0 = CLIMB * s;
        const ang = Math.PI / 2 - side * (0.75 + 0.2 * Math.sin(k * 1.9 + j));
        const len = 0.42 * fx.p.leafSize;
        const p0 = point(j, s);
        const out = 0.26 + 0.34 * (0.5 + 0.5 * Math.sin(k * 1.7 + j * 2.3));
        fx.ribbon({
          name: 'leaves', path: (e) => [
            p0[0] + e * len * Math.cos(ang),
            p0[1] + e * len * Math.sin(ang) - e * e * 0.06 * len,
            p0[2] + 0.015 + e * len * out + 0.06 * e * e * len * Math.cos(k * 1.1 + j),
          ],
          head: 1, tail: 0, width: (u) => {
            const ph = phase(j, u);
            const grow = ease.outCubic(clamp((ph - t0) / 0.06));
            return widthAt(j, u, 0.27 * fx.p.leafSize * (flat ? 1.1 : 1)) * grow;
          },
          taper: (e) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + e * 0.88)), 0.7), color: [leafPaint, stemPaint], glow: 0.3, segments: 5, close: shutRibbon,
        });
      }
    }
    for (let i = 0; i < nb; i++) {
      const j = i % n;
      const s = Math.min(0.97, 0.12 + 0.82 * ((Math.floor(i / n) + 0.35 + 0.3 * ((i * 7) % 3)) / (Math.floor((nb - 1) / n) + 1.2)));
      const t0 = CLIMB * s;
      const p0 = point(j, s);
      const dx = 0.1 * (i % 2 ? 1 : -1);
      fx.ribbon({
        name: 'buds', path: (e) => [p0[0] + dx + 0.02 * e * (i % 2 ? 1 : -1), p0[1] - 0.09 + 0.18 * e, p0[2] + 0.03 + 0.12 * e + 0.02 * (i % 3)], head: 1, tail: 0,
        width: (u) => widthAt(j, u, 0.2 * Math.sqrt(chunk)) * ease.outBack(clamp((phase(j, u) - t0 - 0.03) / 0.05)),
        taper: (e) => Math.sqrt(Math.sin(Math.PI * Math.min(1, 0.05 + e * 0.9))), color: ['accent', 'core'], glow: 0.6, segments: 5, close: shutRibbon,
      });
    }
    // The growing tip, a small hot point riding each head.
    for (let j = 0; j < n; j++) {
      fx.shape(glow, {
        name: 'tips', pos: (u) => {
          const p = point(j, headAt(j, u));
          return [p[0], p[1], p[2] + 0.05];
        },
        size: (u) => (headAt(j, u) > 0 && headAt(j, u) < 1 ? 0.2 * Math.sqrt(chunk) : 0), color: 'core', color2: stemPaint, glow: 1,
        alpha: (u) => (headAt(j, u) < 1 ? 0.9 : 0), p: { power: 1.5 }, close: shut,
      });
    }

    // Leaves let go and drift down the wall.
    fx.sprites({
      name: 'shed', sprite: 'petal', rate: fx.p.shedding * fx.intensity, life: [1, 1.5],
      from: { shape: 'box', w: 2.6, h: Math.max(0.5, H * 0.55), at: [0, H * 0.5] }, dir: -Math.PI / 2, spread: 1.2, speed: [0.05, 0.3],
      gravity: 0.7, drag: 0.8, size: [0.07, 0.11], sizeOver: pix ? keys([0, 1], [0.8, 1], [1, 0]) : bump(0.25), rot: [0, 6.28], spin: [-2, 2],
      alphaOver: pix || flat ? undefined : fade(0.15, 0.4), wobble: { amp: 0.25, freq: 1.5 }, color: ['secondary', 'primary', 'accent'], glow: 0.3,
      depthOffset: p => 0.05 + 0.5 * p.r[3] * p.u,
      close: { size: keys([0, 1], [0.4, 0]) },
    });

    fx.light({ name: 'wall', pos: [0, H * 0.5], color: 'good', intensity: 0.5, radius: 3 + 0.4 * H });
    fx.sound('rise', { volume: 0.35 });
    fx.sound('sparkle', { when: 'stop', volume: 0.3 });
  },
});
