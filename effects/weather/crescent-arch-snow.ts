import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { archDrift } from '../../shapes/crescent-arch-drift.ts';

const DURATION = 3.4;

interface Circle { c: number; r: number; phi: number }

/** The circle through (-half, 0), (0, h), (half, 0), as centre height, radius and the half angle to the feet. */
function circle(half: number, h: number): Circle {
  const c = (h * h - half * half) / (2 * h);
  const r = (h * h + half * half) / (2 * h);
  return { c, r, phi: Math.asin(Math.min(1, half / r)) };
}

/** Point at normalised arc parameter t (-1 left foot .. 1 right foot), optionally offset outward by `extra`. */
function onCircle(circ: Circle, t: number, extra = 0): Vec2 {
  const a = t * circ.phi;
  const r = circ.r + extra;
  return [r * Math.sin(a), circ.c + r * Math.cos(a)];
}

/** The crescent arch: the lune between its outer and inner arcs, standing on its two pointed feet at y = 0. */
function archOutline(span: number, rise: number, belly: number): Vec2[] {
  const outer = circle(span, rise);
  const inner = circle(span, Math.max(0.09, rise - belly));
  const n = 16;
  const pts: Vec2[] = [];
  for (let k = 0; k <= n; k++) pts.push(onCircle(outer, -1 + (2 * k) / n));
  for (let k = n - 1; k >= 1; k--) pts.push(onCircle(inner, -1 + (2 * k) / n));
  return pts;
}

/** The snow cap hugging the crest, gently lumpy, its points relative to the crown (0, rise). */
function snowOutline(span: number, rise: number, belly: number, snow: number, cover: number, lump: number, phase: number): Vec2[] {
  const outer = circle(span, rise);
  const inset = Math.min(0.05, belly * 0.3);
  const half = outer.phi * cover;
  const m = 20;
  const out: Vec2[] = [];
  const inn: Vec2[] = [];
  for (let k = 0; k <= m; k++) {
    const t = -1 + (2 * k) / m;
    const a = t * half;
    const taper = Math.sqrt(Math.max(0, 1 - t * t));
    const wave = 0.45 * Math.sin(3.4 * a + phase) + 0.3 * Math.sin(6.7 * a - 1.7 * phase) + 0.2 * Math.sin(11.3 * a + 0.5 * phase);
    const thick = snow * (0.07 + 0.93 * taper) * Math.max(0.22, 1 + lump * wave);
    const ro = outer.r + thick;
    const ri = outer.r - inset;
    out.push([ro * Math.sin(a), outer.c + ro * Math.cos(a) - rise]);
    inn.push([ri * Math.sin(a), outer.c + ri * Math.cos(a) - rise]);
  }
  const pts: Vec2[] = [];
  for (const p of out) pts.push(p);
  for (let k = m - 1; k >= 1; k--) pts.push(inn[k]!);
  return pts;
}

export default defineEffect({
  id: 'weather.crescent-arch-snow',
  title: 'Snow piling along a crescent arch',
  category: 'weather',
  use: 'Place the origin on the ground under a crescent-shaped arch as fresh snow blows in, settles along its curved crest and piles into a cap.',
  find: {
    en: ['snow piling along crescent arch', 'snow cap on a crescent arch', 'snow settling on a curved arch ridge', 'crescent arch snowdrift', 'winter snow on an arch'],
    zh: ['新月形拱门上积雪', '沿月牙拱堆雪', '弯拱积雪', '拱顶雪帽', '雪花落在月牙拱上'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.15],
  extent: 2.4,
  extentMax: 2.9,
  kind: 'growth',
  objects: ['arch'],
  elemental: true,
  params: {
    span: { default: 1.35, min: 1.05, max: 1.75, about: 'Half-width of the arch between its two feet.' },
    rise: { default: 1.85, min: 1.35, max: 2.35, about: 'Height of the arch crown above the ground.' },
    belly: { default: 0.42, min: 0.26, max: 0.6, about: 'Thickness of the crescent band at its crown.' },
    snow: { default: 0.34, min: 0.18, max: 0.56, about: 'Thickness of the settled snow cap at its crown.' },
    cover: { default: 0.72, min: 0.42, max: 0.92, about: 'Share of the arch flanks the snow reaches.' },
    lump: { default: 0.45, min: 0.1, max: 0.85, about: 'Irregularity of the piled snow lumps along the ridge.' },
    buildTime: { default: 1.9, min: 1.0, max: 2.6, about: 'Seconds the snow takes to pile up to its full cap.' },
    flakes: { default: 220, min: 60, max: 380, about: 'Number of falling snowflakes.' },
    flakeSize: { default: 0.045, min: 0.028, max: 0.072, about: 'Radius of the largest falling flake.' },
    fall: { default: 1, min: 0.6, max: 1.6, about: 'How quickly the flakes fall.' },
    powder: { default: 28, min: 8, max: 44, about: 'Number of powder puffs lifted off the ridge.' },
    apron: { default: 1, min: 0.55, max: 1.4, about: 'Reach of the settled snow apron around the feet.' },
  },
  variants: {
    deepWinter: {
      about: 'A deep blue-white blanket piles thick across the whole arch under dense slow snow.',
      colors: ['#e8f4ff', '#5a8fd0', '#a9d8ff', '#ffffff'],
      params: { snow: 0.54, cover: 0.9, lump: 0.55, buildTime: 1.35, flakes: 340, flakeSize: 0.06, fall: 1.25, powder: 36, apron: 1.25 },
    },
    firstDusting: {
      about: 'A thin patchy dusting barely caps the crest under a few slow flakes.',
      params: { snow: 0.18, cover: 0.44, lump: 0.15, buildTime: 1.05, flakes: 68, flakeSize: 0.032, fall: 0.85, powder: 8, apron: 0.58 },
    },
    blizzard: {
      about: 'A cold gale drives heavy fast snow over a slim arch and whips powder off the ridge.',
      colors: ['#f2f8ff', '#7d8fb0', '#b9d2f2', '#ffffff'],
      speed: 1.1,
      params: { span: 1.3, rise: 1.85, belly: 0.4, snow: 0.42, cover: 0.8, lump: 0.7, buildTime: 1.9, flakes: 360, flakeSize: 0.05, fall: 1.55, powder: 40, apron: 1.25 },
    },
    lowWide: {
      about: 'A low broad crescent in warm sunset tones catches big soft lumps of snow.',
      colors: ['#ffe7c4', '#c2744f', '#ffb98a', '#fff6e8'],
      params: { span: 1.75, rise: 1.38, belly: 0.58, snow: 0.5, cover: 0.88, lump: 0.62, buildTime: 1.3, flakes: 150, flakeSize: 0.06, fall: 0.95, powder: 30, apron: 1.35 },
    },
  },
  build(fx) {
    const { span, rise, belly, snow, cover, lump, buildTime, flakes, flakeSize, fall, powder, apron } = fx.p;
    const D = DURATION;
    const depth = Math.max(0.34, span * 0.46);
    const phase = fx.rand.angle();
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;

    const appear = (t: number) => ease.outCubic(clamp01(t / 0.32));
    const vanish = (t: number) => ease.smooth(clamp01((D - 0.12 - t) / 0.66));
    const show = (t: number) => appear(t) * vanish(t);
    const pile = (t: number) => 0.07 + 0.93 * ease.outCubic(clamp01((t - 0.2) / buildTime));
    const driftK = (t: number) => (0.28 + 0.72 * ease.outCubic(clamp01((t - 0.24) / buildTime))) * show(t);

    // The crescent arch itself: a solid extruded lune with an open underside and real depth through the scene.
    const archGeom: MeshSpec['geometry'] = { kind: 'extrude', outline: archOutline(span, rise, belly), depth };
    fx.mesh({
      name: 'arch', dur: D, geometry: archGeom, size: (u) => show(u * D),
      pos: [0, 0, 0], rot: 0, tilt: 0, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.75, emissive: flat ? 0.08 : 0.16,
      fallback: 'none',
    });

    // The snow piling along the crest: a second extruded solid that grows out from the crown down both flanks and
    // wraps over the front and back of the arch.
    const snowGeom: MeshSpec['geometry'] = {
      kind: 'extrude', outline: snowOutline(span, rise, belly, snow, cover, lump, phase), depth: depth + 0.14,
    };
    fx.mesh({
      name: 'snowCap', dur: D, geometry: snowGeom,
      size: (u) => pile(u * D) * show(u * D),
      pos: (u): Vec3 => [0, 0, rise * show(u * D)],
      rot: 0, tilt: 0, variation: 0,
      color: 'core', color2: 'accent', color3: 'primary', rim: 0.55, emissive: flat ? 0.1 : 0.18,
      fallback: 'none',
    });

    // Falling snow: flakes born in a box of real space above the arch, drifting and falling under gravity.
    fx.field({
      name: 'flakes', sprite: 'mote', at: 0, emit: D - 1.35,
      count: Math.round(flakes * fx.intensity), life: [0.65, 1.15],
      from3d: { shape: 'box', w: 2 * span + 1.0, h: 1.0, d: depth + 1.15, at: [0, rise + 0.25, 0] },
      dir: -Math.PI / 2, spread: 1.25, speed: [0.06, 0.36], tilt: -1.25, gravity: 1.55 * fall, drag: 0.45,
      flow: { strength: 0.14, scale: 0.9, scroll: 1.3, z: 0.07 },
      size: [flakeSize * 0.55, flakeSize], spin: [-2.5, 2.5],
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.12, 0.35), glow: soft ? 0.55 : 0,
    });

    // Powder lifted off the growing cap: spatial puffs that billow off the crown and settle back.
    fx.field({
      name: 'powder', sprite: 'puff', at: 0.5, emit: D - 2.7,
      count: Math.round(powder * fx.intensity), life: [0.75, 1.35],
      from3d: { shape: 'sphere', at: [0, rise + snow * 0.75, 0], r: snow * 0.7 },
      dir: -Math.PI / 2, spread: 2.5, speed: [0.35, 0.95], tilt: 0.25, gravity: 0.55 * fall, drag: 1.6,
      flow: { strength: 0.14, scale: 0.8, scroll: 1.0, z: 0.08 },
      size: [0.07, 0.18], sizeOver: keys([0, 0.45], [0.18, 1], [0.6, 0.85], [1, 0.15]),
      alphaOver: fade(0.12, 0.38),
      color: ['accent', 'secondary', 'primary'], glow: soft ? 0.25 : 0,
    });

    // Contact mark on the ground: the snow apron gathered at the two feet of the arch.
    fx.shape(archDrift, {
      name: 'drift', space: 'ground', dur: D, pos: [0, 0], facing: 'floor',
      size: [
        (u) => (span + 0.24 + apron * 0.36) * driftK(u * D),
        (u) => (depth * 0.5 + 0.5 + apron * 0.22) * driftK(u * D),
      ],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      alpha: keys([0, 0], [0.08, 0.72], [0.82, 0.72], [1, 0]),
      p: { rough: 0.2 + 0.35 * lump, phase },
    });

    fx.sound('wind', { volume: 0.22, pitch: 1.2 });
    fx.sound('hiss', { at: 0.55, volume: 0.14, pitch: 0.9 });
  },
});
