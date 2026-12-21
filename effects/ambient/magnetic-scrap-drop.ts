import { defineEffect } from '../../core/index.ts';
import { scrapHeap, scrapHoist, scrapStock } from '../../shapes/magnetic-scrap-drop.ts';

const unit = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = unit(v);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.magnetic-scrap-drop', category: 'ambient', title: 'Crane magnet dropping scrap onto a pile',
  use: 'Place at the crest of a scrap heap when a lifting magnet switches off and unloads its iron cargo.',
  find: {
    en: ['magnetic load dropping onto pile', 'scrapyard crane releases metal', 'electromagnet dumping scrap iron', 'steel parts clattering onto a heap'],
    zh: ['电磁起重机卸料', '磁铁松开废铁', '金属零件掉落到废料堆', '废钢落堆'],
  },
  events: ['item.drop'], timing: 'once', duration: 1.9,
  center: [0, 1.15], extent: 2.32, extentMax: 2.85, kind: 'debris', objects: ['magnet', 'heap'],
  params: {
    height: { default: 2.1, min: 1.65, max: 2.55, about: 'Clearance between the lifting shoe and the crest of the heap.' },
    radius: { default: 0.96, min: 0.8, max: 1.17, about: 'Half-width of the magnet and its attached bundle.' },
    count: { default: 8, min: 5, max: 12, about: 'Number of loose steel pieces in the load.' },
    gauge: { default: 0.29, min: 0.23, max: 0.35, about: 'Half-length of a typical piece of scrap.' },
    release: { default: 0.32, min: 0.18, max: 0.48, about: 'Seconds the coil holds the load before cutting out.' },
    spread: { default: 1.06, min: 0.65, max: 1.42, about: 'Width to either side that the load scatters across the heap.' },
    bounce: { default: 0.2, min: 0.07, max: 0.33, about: 'Height of the first rebound above the metal pile.' },
    sparks: { default: 16, min: 6, max: 30, about: 'Number of hot streaks kicked up by metal striking metal.' },
  },
  variants: {
    foundry: { about: 'A wide magnet spills a heavy bundle onto hot furnace scrap.', colors: ['#b97b5d', '#452f45', '#ffbd39'], params: { radius: 1.17, count: 12, gauge: 0.34, sparks: 30, bounce: 0.1 } },
    salvage: { about: 'A small blue salvage magnet quickly drops a few loose parts.', colors: ['#69c3cf', '#253758', '#e4faed'], params: { radius: 0.81, height: 1.67, release: 0.19, count: 5, spread: 0.68, gauge: 0.24 }, speed: 1.2 },
    highDrop: { about: 'A long hang and a high release scatter bouncing steel across the pile.', params: { height: 2.55, release: 0.46, bounce: 0.33, spread: 1.4 }, speed: 0.9 },
  },
  build(fx) {
    const { height, radius, count, gauge, release, spread, bounce, sparks } = fx.p as Record<
      'height' | 'radius' | 'count' | 'gauge' | 'release' | 'spread' | 'bounce' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity), dur = fx.duration;
    const calm = fx.reduced ? 0.28 : 1;
    const top = fx.reduced ? height * 0.73 : height;
    const gravity = 19 * fx.look.gravity - fx.look.lift;
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const open = (u: number) => smooth((u - 0.018) / 0.055);
    const clear = (u: number) => 1 - smooth((u - 0.73) / 0.22);
    const weight = (u: number) => open(u) * clear(u);
    const recoil = (u: number) => smooth((dur * u - release) / 0.24);
    const head = (u: number) => open(u) * (1 - smooth((u - 0.56) / 0.22));
    const live = (u: number) => 1 - smooth((dur * u - release + 0.09) / 0.11);

    fx.shape(scrapHeap, { name: 'heap', dur, glow: 0,
      size: [u => k * 2.24 * weight(u), u => k * 0.98 * weight(u)],
      pos: u => [0, k * (0.28 * weight(u) - 0.55)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { twist: phase },
    });

    // Field lines retreat into the pole face as the coil loses power.
    const fieldTime = (release + 0.02) / dur;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        fx.ribbon({ name: 'field', dur: dur * fieldTime, segments: 18, color: ['primary', 'accent', 'core'], glow: 0.65,
          width: u => k * 0.069 * open(u * fieldTime) * live(u * fieldTime), taper: s => 0.47 + 0.53 * Math.sin(Math.PI * s),
          path: (s, age) => {
            const u = age * fieldTime;
            const angle = Math.PI * 1.32 * s;
            const reach = (0.33 + 0.21 * j) * live(u);
            return [k * side * radius * open(u) * (0.75 + reach * Math.sin(angle)),
              k * (top + 0.5 - open(u) * (0.5 + 0.67 * reach * (1 - Math.cos(angle))))];
          },
        });
      }
    }

    let impact = dur;
    for (let i = 0; i < n; i++) {
      const lane = (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 0.45) / Math.ceil(n / 2);
      const r = gauge * fx.rand.range(0.82, 1.2);
      const x0 = lane * radius * 0.82, y0 = top - r * (i % 3 === 1 ? 1.02 : 0.43);
      const x1 = lane * spread, y1 = 0.14 - 0.3 * Math.abs(x1) + fx.rand.range(-0.05, 0.14);
      const cut = release + fx.rand.range(0, 0.105);
      const flight = gravity > 0 ? Math.sqrt(2 * (y0 - y1) / gravity) : Infinity;
      const hit = cut + flight;
      impact = Math.min(impact, hit);
      const leap = bounce * calm * fx.rand.range(0.62, 1.12);
      const hop = Math.sqrt(8 * leap / Math.max(0.01, gravity));
      const angle = fx.rand.range(-0.68, 0.68);
      const spin = (lane < 0 ? 1 : -1) * fx.rand.range(1.7, 4.6) * calm;
      const land = (u: number) => unit((dur * u - hit) / hop);
      const travel = (u: number) => unit((dur * u - cut) / flight);
      fx.shape(scrapStock, { name: 'load', dur, glow: 0,
        color: i % 3 === 0 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'core' : 'accent',
        size: u => 1.38 * r * k * weight(u), p: { profile: i % 3 },
        rot: u => angle + spin * (0.73 * travel(u) + 0.27 * land(u)),
        pos: u => {
          const t = Math.min(flight, Math.max(0, dur * u - cut)), h = land(u);
          const x = x0 + (x1 - x0) * (0.7 * travel(u) + 0.3 * h) + 0.5 * fx.look.wind * t * t;
          const y = top + 0.5 + open(u) * (y0 - top - 0.5) - 0.5 * gravity * t * t + 4 * leap * h * (1 - h);
          return [k * x * weight(u), k * ((y + 0.55) * clear(u) - 0.55)];
        },
      });
    }
    fx.shape(scrapHoist, { name: 'magnet', dur, glow: 0,
      size: [u => 1.28 * k * radius * head(u), u => 1.28 * k * 0.59 * head(u)],
      pos: u => [0, k * (top + 0.5 + calm * recoil(u) * (0.15 + 0.035 * Math.sin(phase + 19 * u)))],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { power: live },
    });
    fx.sound('hit', { at: release, pitch: 1.7, volume: 0.3 });
    if (impact < dur - 0.25) {
      for (const side of [-1, 1]) {
        fx.sprites({ name: 'sparks', sprite: 'spark', at: impact + (side < 0 ? 0.02 : 0.055),
          from: { shape: 'point', at: [side * 0.53 * spread * k, 0.14 * k] },
          count: sparks * 0.5 * fx.intensity, emit: 0.055, life: [0.18, 0.39],
          speed: [3.8 * k * calm, 6.5 * k * calm], gravity: 8, drag: 3.4,
          dir: side > 0 ? 0.76 : Math.PI - 0.76, spread: 1.04,
          size: [0.044, 0.078], aspect: [2.1, 4.5], sizeOver: u => 1 - u * u,
          color: ['core', 'accent', 'primary'], alphaOver: u => 1 - u, glow: 0.86 });
      }
      fx.feel({ at: impact, shake: 0.19, hitstop: 24 });
      fx.sound('hit', { at: impact, pitch: 0.61, volume: 0.93 });
      fx.sound('hit', { at: impact + 0.11, pitch: 1.26, volume: 0.51 });
    }
  },
});
