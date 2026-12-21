import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { brassPinion, brassRace } from '../../shapes/brass-cog-ring.ts';
import { brassRaceShadow } from '../../shapes/impact-brass-cog-ring-depth.ts';

// The clockwork ward hangs above the floor: local y = 0 is that floor, where the race casts its shadow. The
// effect's centre is raised with it, so the 2D framing stays the square the ring filled before.
const FLOOR = 2.3;
const CENTER_Y = 1.92;
const SHADOW_SQUASH = 0.6;

export default defineEffect({
  id: 'impact.brass-cog-ring',
  title: 'Brass cogs flaking from a ring',
  category: 'impact',
  use: 'Play at the centre of a clockwork lock or mechanical ward when its brass rim breaks apart.',
  find: {
    en: ['brass cogs flaking from ring', 'clockwork ring breaking apart', 'gears peeling off a circle', 'brass gear burst', 'mechanical seal shatters'],
    zh: ['黄铜齿轮从圆环剥落', '机械圆环碎裂', '齿轮飞散', '发条封印破碎'],
  },
  events: ['hit.heavy', 'hit.crit'],
  timing: 'once', duration: 1.18, extent: 2.8, extentMax: 3.15, center: [0, CENTER_Y],
  kind: 'debris', objects: ['rim'],
  params: {
    radius: { default: 1.04, min: 0.8, max: 1.35, about: 'Radius of the brass race before it splits.' },
    width: { default: 0.23, min: 0.14, max: 0.33, about: 'Width of the engraved band in units.' },
    count: { default: 8, min: 5, max: 11, about: 'Number of plates that break free as cogs.' },
    cogSize: { default: 0.39, min: 0.24, max: 0.46, about: 'Radius of the largest pinions as they spring free.' },
    teeth: { default: 8, min: 6, max: 10, about: 'Number of teeth on each wheel.' },
    throw: { default: 0.98, min: 0.52, max: 1.42, about: 'How far the cogs peel away from their sockets.' },
    spin: { default: 2.8, min: 0.5, max: 5.6, about: 'Angle each released wheel turns in radians.' },
    filings: { default: 4, min: 1, max: 7, about: 'Average number of metal flecks chipped off each joint.' },
  },
  variants: {
    pocketWatch: { about: 'A close, quick spray of tiny gears for a watch casing.', scale: 0.74, speed: 1.25,
      params: { radius: 0.86, count: 10, cogSize: 0.24, throw: 0.6, filings: 2 } },
    ironGate: { about: 'Five heavy steel wheels wrench slowly out of a thick band.', speed: 0.8,
      colors: ['#9caac3', '#3c475e', '#eefaff'], params: { count: 5, cogSize: 0.43, width: 0.32, teeth: 6, spin: 1.4 } },
    overdrive: { about: 'Hot copper gears spin far out of the race in a shower of filings.',
      colors: ['#f0823a', '#8f3022', '#ffe479'], params: { spin: 5.5, throw: 1.39, filings: 7, count: 9 } },
  },
  build(fx) {
    const { radius, width, count, cogSize, teeth, throw: reach, spin, filings } = fx.p as
      Record<'radius' | 'width' | 'count' | 'cogSize' | 'teeth' | 'throw' | 'spin' | 'filings', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.angle();
    const R = radius * k;
    const calm = fx.reduced;
    const first = 0.09, sweep = 0.43;
    const crack = sweep / n;
    const rimTime = first + sweep;
    // The race's floor shadow: a soft dark band on the ground below the floating ward whose plates open in step
    // with the race itself, then dissolve as each plate peels away.
    const shadowHw = R * 1.15 + width * 0.5 + 0.1;
    fx.shape(brassRaceShadow, {
      name: 'rim', space: 'ground', pos: [0, 0], dur: rimTime,
      size: [shadowHw, shadowHw * SHADOW_SQUASH],
      color: fx.recoloured('rim') ? 'primary' : 'secondary',
      color2: fx.recoloured('rim') ? 'accent' : 'primary', glow: 0,
      p: { count: n, width, radius: R, first, crack, phase, hw: shadowHw, ratio: SHADOW_SQUASH },
    });
    fx.shape(brassRace, {
      name: 'rim', pos: [0, FLOOR], size: R / 0.79, dur: rimTime, rot: phase,
      color: fx.recoloured('rim') ? 'primary' : 'gold', color2: 'secondary', color3: fx.recoloured('rim') ? 'accent' : 'core',
      p: { count: n, width: width * 0.79 / radius, release: u => (u * rimTime - first) / crack },
    });
    for (let i = 0; i < n; i++) {
      const angle = phase + TAU * i / n;
      const x = Math.cos(angle), y = Math.sin(angle);
      const at = first + i * crack;
      const size = 1.22 * k * cogSize * (0.75 + 0.25 * Math.cos(fx.rand.angle()) ** 2);
      const travel = k * reach * (calm ? 0.23 : 0.89 + 0.13 * Math.sin(fx.rand.angle()));
      const turn = spin * (i % 2 ? -1 : 1) * (calm ? 0.08 : 0.86 + 0.14 * Math.cos(fx.rand.angle()));
      const drift = calm ? 0 : 0.24 * Math.sin(fx.rand.angle());
      const dur = 0.59 + 0.046 * Math.cos(fx.rand.angle());
      // Each cog uncouples at the cut in its plate, then coasts on a tangent.
      fx.shape(brassPinion, {
        name: 'cogs', at, dur,
        pos: u => {
          const r = R + travel * ease.out(u);
          const tangent = travel * drift * u;
          return [r * x - tangent * y, FLOOR + r * y + tangent * x];
        },
        rot: u => angle + turn * ease.out(u),
        size: keys([0, size * 0.3], [0.13, size * 1.09], [0.34, size], [0.62, size * 0.86], [0.93, 0]),
        color: fx.recoloured('cogs') ? (i % 2 ? 'primary' : 'secondary') : 'gold',
        color2: 'secondary', color3: fx.recoloured('cogs') ? 'accent' : 'core',
        p: { teeth: Math.round(teeth), key: u => 2 * (angle + turn * ease.out(u)) + 0.8 },
      });
    }
    // Scatter filings in three advancing arcs along the splitting rim.
    for (let group = 0; group < 3; group++) {
      const a0 = phase + TAU * (group / 3 - 0.5 / n);
      const am = a0 + TAU / 6;
      const travel = reach * k * (calm ? 0.23 : 0.9);
      fx.sprites({
        name: 'filings', at: first + group * sweep / 3,
        from: { shape: 'arc', r: R, a0, a1: a0 + TAU / 3, at: [0, FLOOR] },
        // In three.js the flecks leave a small ball around each arc's midpoint on the rim, kicked out into depth
        // and dragged back by the air, while the 2D projection keeps its arc.
        flight: {
          from3d: { shape: 'sphere', at: [R * Math.cos(am), FLOOR + R * Math.sin(am), 0], r: 0.42 * R },
          tilt: 0.18, dragZ: 2.0, flowZ: 0.24 * k,
        },
        sprite: 'shard', count: filings * n * fx.intensity / 3, emit: sweep / 3, spread: 2.6,
        speed: [1.9 * travel, 4.2 * travel], drag: 3.6, gravity: 3.8 * k, life: [0.29, 0.49],
        size: [0.054 * k, 0.084 * k], aspect: [1.25, 2.1], sizeOver: u => 1 - u * u,
        color: ['core', 'gold', 'secondary'], glow: 0.16,
      });
    }
    fx.feel({ shake: 0.07 });
    fx.sound('hit', { at: first, volume: 0.54, pitch: 1.35 });
  },
});
