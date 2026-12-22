import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { scallopField, scallopSlab } from '../../shapes/scalloped-clay-indentations.ts';

const DURATION = 2.4;
const PRESS_START = 0.22;
const EXIT_START = DURATION - 0.64;
const SPAN = 1.52;
const unit = (x: number) => clamp01(x);
const smooth = (x: number) => {
  const v = unit(x);
  return v * v * (3 - 2 * v);
};

/**
 * A soft clay slab takes a scalloped stamp: staggered rows of fluted, scallop-shaped scoops press into the clay one
 * row after another, each ringed by a rolled lip and crossed by the crescent shadow of the rim above it. Flakes and
 * dry dust pop out as the rows sink, the field settles, and the slab shrinks away.
 */
export default defineEffect({
  id: 'earth.scalloped-clay-indentations',
  title: 'Scalloped clay indentations',
  category: 'earth',
  use: 'Play over a slab of soft clay when a scalloped stamp presses rows of shadowed, shell-shaped indentations into it.',
  find: {
    en: ['scalloped clay indentations', 'scalloped clay indentations with shadows', 'rows of scallop dents pressed in clay', 'shell pattern pressed into clay', 'fluted clay dimples with cast shadows'],
    zh: ['黏土上鳞片状压痕和阴影', '陶泥扇贝形凹坑', '黏土上一排排贝壳压纹', '扇贝纹陶土阴影', '黏土花边压印'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.5,
  kind: 'deform',
  objects: ['clay'],
  params: {
    radius: { default: 1.8, min: 1.45, max: 2.2, about: 'Half-size of the clay slab and the scalloped panel in units.' },
    columns: { default: 5, min: 3, max: 7, about: 'How many scallops sit side by side across the panel.' },
    rows: { default: 6, min: 4, max: 8, about: 'How many staggered rows of scallops stack down the panel.' },
    depth: { default: 0.82, min: 0.45, max: 1.15, about: 'Depth of every scooped indentation and its shadowed bowl.' },
    lip: { default: 0.85, min: 0.25, max: 1.3, about: 'Height of the rolled clay lip raised around each scallop.' },
    shadow: { default: 0.85, min: 0.25, max: 1.25, about: 'Strength of the cast shadows the rims throw into the bowls.' },
    flutes: { default: 5, min: 0, max: 8, about: 'Radiating ribs pressed into each scallop; 0 leaves smooth bowls.' },
    overlap: { default: 0.6, min: 0.2, max: 0.9, about: 'How far each row of scallops overlaps the row below it.' },
    pressTime: { default: 0.85, min: 0.5, max: 1.15, about: 'Seconds the wave of scallops takes to press across the slab.' },
    crumbs: { default: 5, min: 1, max: 9, about: 'Flakes of clay squeezed out along each row as it presses.' },
    dust: { default: 5, min: 1, max: 10, about: 'Dry clay motes puffed out by each row.' },
    grain: { default: 1, min: 0.2, max: 1.6, about: 'Roughness and pores of the clay surface.' },
  },
  variants: {
    terracotta: {
      about: 'Deep scallops with tall squeezed lips and dark cast shadows in warm red potting clay.',
      colors: ['#c56843', '#612f25', '#ffc080'],
      params: { columns: 6, rows: 7, depth: 1.05, lip: 1.1, shadow: 1.05, crumbs: 7, dust: 6, grain: 1.1 },
    },
    porcelain: {
      about: 'Many small smooth shallow scallops in pale porcelain with almost no crumbs.',
      colors: ['#bbd4dd', '#4d6b80', '#f3fbff'],
      params: { columns: 7, rows: 8, depth: 0.55, lip: 0.45, shadow: 0.5, flutes: 0, crumbs: 1, dust: 2, grain: 0.25 },
      speed: 1.12,
    },
    barePanel: {
      about: 'The pressed scalloped panel alone, for a clay surface the game already draws.',
      scale: 0.92,
      params: { columns: 4, rows: 5, depth: 0.9, lip: 0.95, shadow: 1, grain: 1.2 },
      parts: { clay: { off: true } },
    },
    deepPress: {
      about: 'A heavy stamp of big deep fluted scallops with thick clay ridges and long shadows.',
      colors: ['#a9794c', '#40281a', '#ffd09a'],
      params: { columns: 4, rows: 5, depth: 1.15, lip: 1.3, shadow: 1.25, flutes: 6, crumbs: 8, dust: 8, pressTime: 1.05 },
      scale: 0.95,
    },
  },
  build(fx) {
    const { radius, columns, rows, depth, lip, shadow, flutes, overlap, pressTime, crumbs, dust, grain } = fx.p as Record<
      'radius' | 'columns' | 'rows' | 'depth' | 'lip' | 'shadow' | 'flutes' | 'overlap' | 'pressTime' | 'crumbs' | 'dust' | 'grain',
      number
    >;
    const k = Math.sqrt(fx.intensity);
    const S = radius * k;
    const n = Math.max(1, Math.round(columns));
    const m = Math.max(1, Math.round(rows));
    const t = (u: number) => u * DURATION;
    const out = (u: number) => 1 - smooth((t(u) - EXIT_START) / (DURATION - EXIT_START));
    const sizeCurve = (u: number) => S * ease.outCubic(unit(t(u) / 0.16)) * out(u);
    const pressCurve = (u: number) => unit((t(u) - PRESS_START) / pressTime);
    const salt = fx.rand.next();
    const rowGap = SPAN / m;
    const rowAt = (r: number) => PRESS_START + pressTime * 0.78 * 0.65 * (m > 1 ? r / (m - 1) : 0);
    const rowWin = pressTime * 0.78 * (0.35 + 0.22 / 0.78);
    const rowLine = (r: number) => {
      const qy = 0.76 - (r + 0.5) * rowGap;
      const y = (qy - 0.022) * S;
      const x0 = 0.06 * qy * S;
      return { y, from: [x0 - 0.52 * S, y] as [number, number], to: [x0 + 0.52 * S, y] as [number, number] };
    };

    // Rear wall of the thick clay slab, matching the superellipse outline behind the front face.
    const wallFade = (u: number) => 1 - smooth((t(u) - EXIT_START) / (DURATION - EXIT_START - 0.16));
    fx.ribbon({
      name: 'clay', dur: DURATION, segments: 40, taper: () => 1,
      color: ['secondary', 'primary', 'secondary'], alpha: wallFade, glow: 0,
      width: u => 0.19 * sizeCurve(u) * wallFade(u),
      path: (s, u) => {
        const a = s * Math.PI * 2;
        const c = Math.cos(a), sn = Math.sin(a);
        const rr = 1 / ((Math.abs(c) ** 3.2 + Math.abs(sn) ** 3.2) ** (1 / 3.2));
        const qx = c * 0.82 * rr, qy = sn * 0.81 * rr;
        const sz = sizeCurve(u);
        return [(qx + 0.06 * qy) * sz, (qy - 0.022) * sz, -0.14 * sz];
      },
    });

    // The clay slab underneath, with its rolled rim and thick side wall.
    fx.shape(scallopSlab, {
      name: 'clay', dur: DURATION, pos: u => [0, 0, -0.04 * sizeCurve(u)], facing: 'upright', size: sizeCurve,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { thick: 0.085, grain, salt },
    });

    // The pressed scalloped panel: staggered rows of shadowed, fluted indentations.
    fx.shape(scallopField, {
      name: 'scallops', dur: DURATION, pos: u => [0, 0, 0.04 * sizeCurve(u)], facing: 'upright', size: sizeCurve,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        cols: n, rows: m, depth, lip, shadow, flutes, overlap, press: pressCurve, grain, salt,
      },
    });

    // Flakes and dry dust shaken out along each row as its scallops sink in.
    for (let r = 0; r < m; r++) {
      const at = rowAt(r);
      const line = rowLine(r);
      fx.sprites({
        name: 'crumbs', sprite: 'shard', at, dur: rowWin + 0.7,
        count: Math.max(1, Math.round(crumbs * fx.intensity)), emit: rowWin,
        life: [0.26, 0.46],
        from: { shape: 'line', from: line.from, to: line.to },
        dir: Math.PI / 2, spread: 2.3, speed: [0.9, 2.1], gravity: 8.5, drag: 1.9,
        depthOffset: pt => 0.1 + (pt.r[3] - 0.5) * 0.9 * (0.25 + 0.75 * pt.u),
        size: [0.06, 0.11], sizeOver: keys([0, 1], [0.58, 0.72], [1, 0]),
        rot: [0, Math.PI * 2], spin: [-7, 7],
        color: ['accent', 'primary', 'secondary'], glow: 0.1,
      });
      fx.sprites({
        name: 'dust', sprite: 'mote', at: at + 0.04, dur: rowWin + 0.74,
        count: Math.max(1, Math.round(dust * fx.intensity)), emit: rowWin,
        life: [0.34, 0.6],
        from: { shape: 'line', from: line.from, to: line.to },
        dir: Math.PI / 2, spread: 1.9, speed: [0.35, 1.15], gravity: 0.5, drag: 2.4,
        depthOffset: pt => 0.12 + (pt.r[3] - 0.5) * 1.1 * (0.25 + 0.75 * pt.u),
        size: [0.05, 0.095], sizeOver: keys([0, 0.45], [0.38, 1], [1, 0]),
        rot: [0, Math.PI * 2], alpha: 0.8, alphaOver: bump(0.3),
        color: ['accent', 'primary', 'secondary'], glow: 0.1,
      });
    }

    for (let r = 0; r < m; r++) {
      fx.sound('hit', { at: rowAt(r), volume: 0.2, pitch: 0.48 + 0.05 * r });
    }
    fx.sound('sweep', { at: PRESS_START + pressTime, volume: 0.16, pitch: 0.72 });
    fx.feel({ shake: 0.04 * depth });
  },
});
