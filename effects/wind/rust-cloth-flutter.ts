import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { rustPatch } from '../../shapes/wind-rust-cloth-flutter.ts';

type Controls = 'count' | 'size' | 'spread' | 'length' | 'flutter' | 'curl' | 'fray';

function flutter(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(4, Math.round(p.count * k));
  const drift = calm ? 0.16 : 1;
  const start = fx.rand.next() * TAU;
  for (let i = n - 1; i >= 0; --i) {
    const main = i === 0;
    const name = main ? 'strip' : i % 3 === 0 ? 'flecks' : 'scraps';
    const dyed = fx.recoloured(name);
    const t = i / n;
    const angle = i * 2.4 + start;
    const bias = fx.rand.next() - 0.5;
    const phase = angle + bias * 1.2;
    const wave = (u: number) => phase + TAU * u;
    const sway = (u: number) => Math.sin(wave(u)) * drift;
    const scale = p.size * k * (main ? 1.18 : (name === 'flecks' ? 0.48 : 0.8) + bias * 0.32);
    const trail = Math.max(0, (p.length - 1.3) / 2.5);
    const width = scale * (main ? p.length * (1 - 0.12 * trail) : 1 + t * 0.27);
    const reach = Math.sqrt(t) * p.spread;
    const x = reach * Math.cos(angle) * (1 - 0.72 * trail) - (main ? 0 : trail * (0.56 + 1.27 * t));
    const y = reach * Math.sin(angle) * (1 - 0.25 * trail);
    const tilt = main ? 0.11 : bias * 1.46 + 0.23 * Math.sin(angle);
    // Each patch stands in space on its own yawed and tilted plane, staggered in depth around the
    // leading strip and fluttering toward and away from the viewer with the gust.
    const facing: Vec3 = main
      ? [-0.34, 0.17, 0.93]
      : [Math.sin(angle * 1.3 + bias * 2.0) * 0.85 + bias * 0.6,
        0.4 * Math.sin(angle * 1.1 + bias * 3.0) + 0.18 * bias, 1];
    const lane = main ? 0.32 : (0.34 + 0.42 * t) * Math.sin(angle * 1.17 + bias * 2.4) + 0.14 * Math.cos(2 * angle);
    const depth = main ? 0.36 : 0.12 + 0.12 * t;
    const lift = main ? 0.55 : bias * 2.6;
    const z = (u: number) => k * (lane + depth * Math.sin(wave(u) + lift));
    fx.shape(rustPatch, {
      name, dur: fx.duration,
      pos: u => [k * (x + 0.14 * sway(u)), k * (y + 0.16 * Math.sin(2 * wave(u)) * drift), z(u)],
      facing,
      size: [1.28 * width, u => 1.28 * scale * (0.86 + 0.15 * sway(u))],
      rot: u => tilt + (main ? 0.12 : 0.45) * sway(u),
      color: dyed ? 'primary' : 'bad', color2: dyed ? 'secondary' : 'bad', color3: dyed ? 'accent' : 'gold',
      glow: 0, close: { size: u => Math.pow(Math.max(0, 1 - u * (1.16 + 0.6 * t)), 1.5) },
      p: {
        phase: u => phase + (calm ? 0.18 * Math.sin(wave(u)) : TAU * 2 * u + p.flutter * Math.sin(wave(u))),
        bend: p.curl, folds: 3.5 + bias + (main ? 1.3 * (p.length - 1) : 0),
        fray: p.fray, grain: angle,
      },
    });
  }
  fx.sound('sweep', { pitch: 1.35, volume: 0.2 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.68, volume: 0.13 });
}

export default defineEffect({
  id: 'wind.rust-cloth-flutter',
  title: 'Fluttering rust cloth spots',
  category: 'wind',
  use: 'Place at a windblown seam or behind a moving character to show flecks of rust-coloured fabric twisting in the air.',
  find: {
    en: ['fluttering rust cloth spots', 'tattered fabric scraps', 'windblown copper rags', 'fluttering red cloth trail'],
    zh: ['飘动的铁锈色碎布', '风中翻卷的布片', '红布拖尾'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 2, release: 0.52, attack: 0.24,
  extent: 2.15, extentMax: 3.4,
  kind: 'motes', objects: [],
  params: {
    count: { default: 10, min: 5, max: 16, about: 'Number of independently twisting pieces of cloth.' },
    size: { default: 0.47, min: 0.34, max: 0.62, about: 'Half length of a loose cloth patch in units.' },
    spread: { default: 1.45, min: 0.4, max: 1.95, about: 'Radius of the scattered scraps around the largest strip.' },
    length: { default: 1.22, min: 0.85, max: 3.8, about: 'Stretch the leading piece and pull the smaller scraps into its wake.' },
    flutter: { default: 0.85, min: 0.1, max: 1.8, about: 'How sharply each travelling fold accelerates in a gust.' },
    curl: { default: 0.31, min: 0.12, max: 0.42, about: 'Depth of the ripples across each patch.' },
    fray: { default: 0.25, min: 0.04, max: 0.54, about: 'Depth of the torn notches in the loose ends.' },
  },
  variants: {
    redTrail: {
      about: 'A long scarlet cloth ripples behind a runner with torn pieces streaming off its end.',
      colors: ['#db251c', '#851027', '#ff6744'], params: { length: 3.8, size: 0.56, spread: 0.4, count: 7, curl: 0.4 },
    },
    indigoRags: {
      about: 'Broad, deeply torn indigo remnants turn slowly in a gentle breeze.',
      colors: ['#495bb7', '#312565', '#98c8ec'], speed: 0.66, params: { count: 6, size: 0.62, fray: 0.53, curl: 0.2 },
    },
    chaff: {
      about: 'A wide spray of tiny ochre cloth flecks whips about in a squall.',
      colors: ['#cb7624', '#874224', '#ffd874'], speed: 1.35, params: { count: 16, size: 0.35, spread: 1.82, flutter: 1.6 },
    },
    dyeSort: {
      about: 'Red, gold and blue cloth scraps drift apart into three separate colour groups, as if sorted by dye.',
      params: { count: 16, spread: 0.48, size: 0.52, flutter: 0.55 },
      parts: {
        strip: { colors: ['#d8342a', '#e86a4a', '#ffc09a'], offset: [1.25, 0.1] },
        flecks: { colors: ['#e0a020', '#f2cd5a', '#fff0a8'], offset: [-0.5, 1.55] },
        scraps: { colors: ['#2f75a8', '#63b3d6', '#c4ecf6'], offset: [-0.5, -1.35] },
      },
    },
  },
  build: fx => flutter(fx, false),
  reduced: fx => flutter(fx, true),
});
