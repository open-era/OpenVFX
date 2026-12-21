import { defineEffect, ease } from '../../core/index.ts';
import { floodBore, marketBooth } from '../../shapes/market-flood.ts';

const time = 2.8;
const unit = (x: number) => Math.max(0, Math.min(x, 1));

export default defineEffect({
  id: 'water.market-stalls-swept-downstream',
  title: 'Market stalls swept downstream',
  category: 'water',
  use: 'Place at street level in a flooded bazaar with the current pointing downstream along positive X.',
  find: {
    en: ['market stalls swept downstream', 'flash flood washes away market booths', 'bazaar swept away', 'flood current carrying vendor stands', 'river surge through a street market'],
    zh: ['洪水冲走集市摊位', '市场摊档顺流漂走', '山洪冲毁街市', '摊棚被水冲走'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: time, extent: 4.45, extentMax: 5.3,
  kind: 'liquid', objects: ['stalls'], elemental: true,
  params: {
    booths: { default: 3, min: 2, max: 4, about: 'Number of stalls torn from their footings.' },
    size: { default: 1, min: 0.76, max: 1.16, about: 'Relative scale of the booths and their bow waves.' },
    reach: { default: 4.1, min: 3.4, max: 4.95, about: 'Half the length of the flooded street in units.' },
    depth: { default: 1.16, min: 0.72, max: 1.48, about: 'Height of the incoming wall of water.' },
    rush: { default: 1, min: 0.82, max: 1.35, about: 'Speed of the leading surge and the streaks on the water.' },
    roll: { default: 0.54, min: 0.14, max: 0.97, about: 'How far each booth heels over as it breaks free, in radians.' },
    spray: { default: 16, min: 6, max: 30, about: 'Droplets kicked up at each impact.' },
    stripes: { default: 7, min: 4, max: 10, about: 'Panels across each scalloped awning.' },
  },
  variants: {
    monsoon: { about: 'A deep blue torrent throws the awnings sideways amid heavy spray.', colors: ['#159fd9', '#164698', '#ff814b', '#e2ffff'], params: { depth: 1.48, roll: 0.93, spray: 28, rush: 1.3 }, speed: 1.12 },
    canal: { about: 'Two broad striped booths drift slowly along a shallow canal.', params: { booths: 2, size: 1.15, depth: 0.77, spray: 7, stripes: 5, roll: 0.22 }, speed: 0.8 },
    mudslide: { about: 'A swift muddy surge sweeps through a crowded row of small stalls.', colors: ['#c27b45', '#633542', '#86e3b9', '#ffebbc'], params: { booths: 4, size: 0.92, rush: 1.24, stripes: 4 }, speed: 1.23 },
  },
  build(fx) {
    const { booths, size, reach, depth, rush, roll, spray, stripes } = fx.p as Record<
      'booths' | 'size' | 'reach' | 'depth' | 'rush' | 'roll' | 'spray' | 'stripes', number>;
    const calm = fx.reduced ? 0.3 : 1;
    const count = Math.round(booths);
    const scale = size * Math.min(1.12, reach / 4.1) * 3.5 / (count + 0.5);
    const phase = fx.rand.angle();
    const water = fx.look.solid > 0 ? 'accent' : 'primary';
    const rise = (u: number) => unit((u - 0.045) * rush / 0.52);
    const drain = (u: number) => ease.smooth(unit((u - (fx.reduced ? 0.82 : 0.75)) / (fx.reduced ? 0.14 : 0.21)));
    const height = (u: number) => depth * ease.outCubic(unit(3 * rise(u))) * (1 - drain(u));
    fx.shape(floodBore, {
      name: 'current', dur: time, color: water, color2: 'core', color3: fx.look.solid > 0 ? 'accent' : 'secondary',
      pos: u => [reach * (rise(u) + drain(u) - 1), -0.62],
      size: [u => reach * (rise(u) - drain(u)), height],
      p: { scroll: u => 29 * u * rush * calm, chop: calm, phase },
    });

    // Each footing holds until the front reaches it. The downstream stall leaves first.
    for (let i = 0; i < count; i++) {
      const row = i / (count - 1);
      const start = (-0.64 + row * 1.01) * reach;
      const hit = 0.045 + 0.52 * (start + reach - 0.5 * scale) / (2 * reach * rush);
      const exit = (fx.reduced ? 0.875 : 0.94) - 0.25 * row;
      const wave = phase + i * 2.3;
      const radius = scale * (0.96 + 0.045 * Math.sin(wave));
      const age = (u: number) => unit((u - hit) / (exit - hit));
      const lift = (u: number) => ease.outCubic(unit(age(u) * 5));
      const afloat = (u: number) => 1 - ease.smooth(unit((u - exit + 0.16) / 0.16));
      const x = (u: number) => start + (reach * 0.94 - start) * age(u) ** (2.05 - row * 0.95) * calm;
      const waterline = (u: number) => -0.62 + lift(u) * depth * (0.28 + calm * 0.14 * Math.sin(wave + 16 * age(u)));
      fx.shape(marketBooth, {
        name: 'stalls', dur: time, color: i % 2 ? 'primary' : 'accent', color2: i % 2 ? 'secondary' : 'core', color3: 'secondary',
        size: u => radius * afloat(u),
        pos: u => [x(u), waterline(u) + radius * (0.8 - 0.34 * lift(u)) * afloat(u)],
        rot: u => -roll * calm * lift(u) * (0.62 + 0.46 * Math.sin(12 * age(u) + 0.6) + 0.22 * Math.sin(wave)),
        p: { panels: Math.round(stripes), flutter: u => lift(u) * calm * 0.16 * Math.sin(wave + 23 * age(u)) },
      });
      const wakeTime = (u: number) => hit + u * (exit - hit);
      fx.ribbon({
        name: 'wake', at: hit * time, dur: (exit - hit) * time, color: [water, 'core', water],
        path: (s, u) => {
          const t = wakeTime(u);
          return [x(t) + (s * 2 - 1.28) * radius * afloat(t),
            waterline(t) + 0.12 * radius * afloat(t) * Math.sin(6.28 * s + 13 * u * calm + wave)];
        },
        width: u => 0.23 * radius * lift(wakeTime(u)) * afloat(wakeTime(u)), taper: s => 4 * s * (1 - s),
      });
      fx.sprites({
        name: 'spray', at: hit * time, emit: 0.14, count: spray * fx.intensity, life: [0.26, 0.6],
        from: { shape: 'point', at: [start - 0.48 * radius, -0.48] }, sprite: 'mote',
        speed: [2.1 * calm, 5.9 * calm], dir: 1.08, spread: 1.42, gravity: 11 * calm, drag: 1.15,
        size: [0.052, 0.116], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.25,
      });
      fx.sound('hit', { at: hit * time, volume: 0.34, pitch: 0.78 + 0.17 * i });
    }
    fx.feel({ shake: 0.13 });
  },
});
