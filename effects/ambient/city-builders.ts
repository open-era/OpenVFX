import { defineEffect, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { zoningGrid, zoningWash } from '../../shapes/ambient-zoning.ts';

type Params = 'lotSize' | 'flood' | 'bleed' | 'tint' | 'cell' | 'road' | 'specks' | 'breath';

/** 3 s: a whole number of drawings at 12 and 15 a second, and the wash's edge noise walks one full circle in it. */
const PERIOD = 3;
const RELEASE = 0.6;
const ATTACK = 0.7;

/** Both versions share one builder; `calm` is the reduced-motion one: the edge holds still and nothing drifts. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.lotSize;
  const road = fx.p.road;
  const G = L + road + 0.45;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Soft styles fade out over this share of the release; the calm version takes all of it, so it never snaps off.
  const end = calm ? 1 : 0.8;
  const hot = fx.look.backdrop === 'light' ? 'primary' : 'core';

  // The brush point: where the game aims (kept inside the lot), else the middle of the lot.
  const brush = (): Vec2 => {
    const t = fx.target;
    if (!t) return [0, 0];
    const k = L * 0.8;
    return [Math.max(-k, Math.min(k, t[0])), Math.max(-k, Math.min(k, t[1]))];
  };
  // How far the wash has flooded, 0 to 1.2: the game can drive it live with handle.set('flood', n).
  const flood = (): number => Math.max(0, Math.min(1.2, fx.input('flood', fx.p.flood)));

  // The wash: floods out from the brush on the ground, bleeds softly at its front and stops dead at the road edge.
  const driftH = fx.rand.range(0.28, 0.48);
  fx.shape(zoningWash, {
    name: 'wash', space: 'ground', pos: [0, 0, 0.01], size: L + 0.15, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.6,
    p: {
      half: L, flood, bleed: fx.p.bleed, tint: calm ? fx.p.tint * 0.6 : fx.p.tint, rise: calm ? 1.6 : 0.7, breath: calm ? 0 : fx.p.breath, hatch: 0.3 * fx.look.chunk,
      cx: () => brush()[0], cy: () => brush()[1], wobble: calm ? 0 : 0.6,
    },
    close: { p: { flood: keys([0, 1], [calm ? 1 : 0.75, 0]) }, ...(flat ? { size: keys([0, 1], [0.8, 0]) } : { alpha: keys([0, 1], [end, 0]) }) },
  });

  // The street grid, over the wash so it still shows through: bright on the roads round the lot, faint across it.
  fx.shape(zoningGrid, {
    name: 'grid', space: 'ground', pos: [0, 0, 0.02], size: G, color: 'accent', color2: hot, color3: 'secondary', glow: 0.5,
    p: { half: G, lot: L, road, cell: fx.p.cell, line: 0.03 * fx.look.chunk, strength: 1, run: calm ? 0 : 0.25 },
    close: flat ? { size: keys([0, 1], [0.7, 0]) } : { alpha: keys([0, 1], [end, 0]) },
  });

  // The road edge: a crisp line on the ground that draws itself round the lot as the wash starts, then holds.
  const edge = (s: number): [number, number, number] => {
    const t = ((s % 1) + 1) % 1 * 4;
    const side = Math.min(3, Math.floor(t));
    const f = t - side;
    const a = -L + 2 * L * f;
    return side === 0 ? [a, -L, 0.035] : side === 1 ? [L, a, 0.035] : side === 2 ? [-a, L, 0.035] : [-L, -a, 0.035];
  };
  const edgeStyle = { space: 'ground', path: (s: number) => edge(s), width: 0.06 * fx.look.chunk, color: hot, alpha: soft ? 0.7 : 1, glow: 0.6, segments: 96 } as const;
  fx.ribbon({ ...edgeStyle, name: 'roadEdge', loop: false, dur: ATTACK, head: ramp(0, 1), tail: 0 });
  fx.ribbon({ ...edgeStyle, name: 'roadEdge', at: ATTACK, head: 1, tail: 0, close: { size: keys([0, 1], [calm ? 1 : 0.5, 0]), alpha: keys([0, 1], [calm ? 1 : 0.5, 0]) } });

  // Specks of tint drifting gently above the front inside the lot: the bleed made visible.
  fx.sprites({
    name: 'bleed', space: 'ground', depthOffset: (pt) => 0.05 + driftH * pt.r[3]! * pt.u,
    at: 0.2, sprite: 'mote', rate: fx.p.specks * fx.intensity, life: [1, 3], from: { shape: 'disc', r: L * 0.7 }, speed: calm ? 0 : [0.1, 0.35],
    size: [0.05, 0.1], sizeOver: keys([0, 0.3], [0.2, 1], [1, 0.3]), ...(pix ? {} : { alphaOver: fade(0.2, 0.5) }), color: ['primary', 'secondary'], glow: 1,
    close: { size: keys([0, 1], [0.5, 0]) },
  });

  // The brush: a bead of light resting at the aim point, pulsing; flat styles draw it as a disc.
  const brushPos = (): [number, number, number] => {
    const [bx, by] = brush();
    return [bx, by, 0.05];
  };
  if (soft) {
    fx.shape(glow, {
      name: 'brush', space: 'ground', pos: brushPos, size: 0.7, color: 'primary', color2: hot, glow: 1, alpha: (u) => 0.7 + 0.2 * Math.sin(u * 2 * Math.PI), p: { power: 1.5 }, close: { alpha: keys([0, 1], [calm ? 1 : 0.5, 0]) },
    });
  } else {
    fx.shape(disc, {
      name: 'brush', space: 'ground', pos: brushPos, size: 0.32 * fx.look.chunk, color: 'primary', color2: hot, glow: 0.4, p: { radius: 0.8 },
      close: { size: keys([0, 1], [0.5, 0]) },
    });
  }

  fx.sound('sweep', { volume: 0.4 });
  fx.sound('pop', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.city-builders',
  title: 'Zoning wash',
  category: 'ambient',
  kind: 'creep',
  objects: ['roadEdge'],
  use: 'A city or strategy game paints a district: play it on the lot being zoned, aim it at the brush, and drive its fill live with handle.set("flood", n).',
  find: {
    en: ['zoning', 'zone wash', 'district tint', 'land use', 'city builder', 'residential zone', 'paint zone', 'tile highlight', 'territory'],
    zh: ['分区', '区域涂色', '城市建造', '住宅区', '土地利用', '地块高亮', '区划'],
  },
  events: ['ui.target', 'objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 3.8,
  extentMax: 6.8,
  source: 'city-builders/residential-wash',
  params: {
    lotSize: { default: 2.5, min: 1.2, max: 4.5, about: 'Half the width of the lot, in units: the wash is cut off sharply at this edge.' },
    flood: { default: 0.85, min: 0.2, max: 1.2, about: 'How far the wash has spread from the brush: 1 reaches the whole lot. The game can also drive it live with handle.set("flood", n).' },
    bleed: { default: 0.5, min: 0.05, max: 1.2, about: 'How far the front of the wash bleeds and frays, in units: 0.05 is a clean edge, 1.2 a long soft one.' },
    tint: { default: 0.55, min: 0.2, max: 1, about: 'How deep the tint is: 0.2 a pale wash, 1 nearly solid.' },
    cell: { default: 0.8, min: 0.4, max: 1.6, about: 'Size of a grid block under the wash, in units.' },
    road: { default: 0.5, min: 0.2, max: 1.2, about: 'Width of the road ring round the lot where the grid shows brightest, in units.' },
    specks: { default: 8, min: 0, max: 24, about: 'Specks of tint drifting inside the lot each second; 0 for none.' },
    breath: { default: 0.5, min: 0, max: 1, about: 'How much the tint breathes over each 3 s; 0 holds it steady.' },
  },
  variants: {
    residential: {
      about: 'A pale green wash for a residential district, the classic zoning colour.',
      colors: ['#6ad46a', '#2f8f4a', '#d6ff9a', '#f4ffe0'], params: { tint: 0.5 },
    },
    commercial: {
      about: 'A deep blue wash with a tight grid, for a commercial district.',
      colors: ['#3f8cff', '#1e4fa8', '#9cc8ff', '#e8f4ff'], params: { tint: 0.7, cell: 0.5, bleed: 0.25 },
    },
    industrial: {
      about: 'A heavy amber wash with a hard front and coarse blocks, for an industrial district.',
      colors: ['#ffb02e', '#b8601a', '#ffd98a', '#fff0c8'], params: { tint: 0.85, cell: 1.3, bleed: 0.12, specks: 3 },
    },
    diffuse: {
      about: 'A faint, wide, frayed wash that spills across the whole lot, for a proposed or low-density zone.',
      params: { tint: 0.25, bleed: 1.1, flood: 1.1, specks: 16, breath: 1 },
    },
    paintWash: {
      about: 'A soft, feathered paint wash that spreads gently outward with no grid or borders, for brushwork, pigment bleeds or painterly overlays.',
      colors: ['#69a8e0', '#2e5d99', '#a6c8f5', '#eef6ff'],
      glow: 0.25,
      speed: 0.65,
      params: { lotSize: 2.6, flood: 0.65, bleed: 1.2, tint: 0.48, specks: 0, breath: 0.75 },
      parts: { grid: { off: true }, roadEdge: { off: true }, brush: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
