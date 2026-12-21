import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { graveMarker, vigilFire, vigilLamp, vigilShine } from '../../shapes/grave-lamps.ts';

const duration = 3.4;

export default defineEffect({
  id: 'light.grave-lamps',
  title: 'Grave lamps ignite in sequence',
  category: 'light',
  use: 'Place at the midpoint of a cemetery row when a vigil begins and each lamp catches beside its headstone.',
  find: {
    en: ['grave lamps ignite in sequence', 'cemetery lanterns light one by one', 'votive candles at headstones', 'graveyard lights kindle in a row', 'memorial vigil'],
    zh: ['墓灯依次点燃', '墓地灯笼逐盏亮起', '墓碑前的长明灯', '守夜烛火'],
  },
  events: ['checkpoint'],
  timing: 'once', duration, extent: 3.75, extentMax: 5.3,
  kind: 'lamprow', objects: ['headstones', 'lanterns'], elemental: true,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of graves in the procession.' },
    spacing: { default: 1.56, min: 1.38, max: 1.88, about: 'Distance between neighbouring graves.' },
    height: { default: 1.05, min: 0.85, max: 1.31, about: 'Height scale of the carved tablets.' },
    arch: { default: 0.53, min: 0.08, max: 1.04, about: 'Rise of the middle of the row above the ends.' },
    lamp: { default: 0.56, min: 0.38, max: 0.61, about: 'Half-height of each glass lamp and its fittings.' },
    sweep: { default: 1.74, min: 0.85, max: 2.02, about: 'Seconds from the first ignition to the last.' },
    spread: { default: 0.91, min: 0.58, max: 1.1, about: 'Width of the light reflected beneath each wick.' },
    sparks: { default: 6, min: 2, max: 10, about: 'Embers lifted from each cap as the flame catches.' },
  },
  variants: {
    candlelight: { about: 'Three tall stones and large honey-coloured lamps for a quiet vigil.', colors: ['#ffa537', '#654535', '#ffdd80'], params: { count: 3, height: 1.29, lamp: 0.56, sparks: 2, sweep: 1.98 }, speed: 0.83 },
    ghostFire: { about: 'Pale green fires run quickly along a low row of five graves.', colors: ['#34f9a1', '#28415e', '#b5ffdf'], params: { count: 5, sweep: 0.88, arch: 0.14, sparks: 10, height: 0.9 } },
    hillside: { about: 'A high arc of small blue lanterns reveals the crest of a burial hill.', colors: ['#62adff', '#523986', '#acbaff'], params: { spacing: 1.83, arch: 1.03, lamp: 0.39, spread: 1.1 }, mirror: true },
    counterCandles: { about: 'Five small pale candles in a tight flat row catch one after another like candles on an inn counter.', colors: ['#ffc46b', '#7a563a', '#fff1c9'], params: { count: 5, spacing: 1.38, arch: 0.08, lamp: 0.44, sweep: 1.34, spread: 0.72, sparks: 2 }, parts: { headstones: { off: true } } },
    mushroomLamp: { about: 'Three uncovered dome-capped lamps stand in a low cluster and fill with a pale mint glow like mushroom lamps lighting up.', colors: ['#86ffca', '#d6c69a', '#f2fff6'], params: { count: 3, spacing: 1.38, arch: 0.08, lamp: 0.61, sweep: 1.12, spread: 1.1, sparks: 4 }, glow: 1.2, parts: { headstones: { off: true }, lanterns: { stretch: [1.18, 0.94] }, flames: { stretch: [1.12, 0.94] } } },
  },
  build(fx) {
    const { count, spacing, height, arch, lamp, sweep, spread, sparks } = fx.p as Record<
      'count' | 'spacing' | 'height' | 'arch' | 'lamp' | 'sweep' | 'spread' | 'sparks', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const brightness = Math.sqrt(fx.intensity);
    const arrival = (t: number) => ease.outCubic(clamp01(t / 0.28));
    const leave = (t: number) => ease.smooth(clamp01((3.29 - t) / 0.56));
    const graves = Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      const x = (i - (n - 1) / 2) * spacing;
      const floor = arch * (0.5 - (2*f - 1)**2) - 0.96;
      const h = height * (0.91 + fx.rand.next()*0.18);
      const r = lamp * (0.97 + fx.rand.next()*0.06);
      const phase = TAU * fx.rand.next();
      const at = 0.31 + f * sweep;
      const heat = (u: number) => ease.smooth(clamp01((u*duration-at) / (calm ? 0.29 : 0.14)));
      const flame = (u: number) => {
        const t = Math.max(0, u*duration-at);
        const pulse = calm ? 1 : 1 + 0.08*Math.sin(16*t+phase) + 0.16*Math.exp(-6*t);
        return heat(u)*pulse;
      };
      const flare = (u: number) => calm ? 0 : ease.smooth(clamp01((at+0.5-u*duration)/0.34));
      const lean = (u: number) => calm ? 0 : 0.28*Math.sin(11*(u*duration-at)+phase);
      return { x, floor, h, r, at, f, heat, flame, flare, lean, bevel: 0.068 + fx.rand.next()*0.045 };
    });
    const show = (u: number) => arrival(u*duration)*leave(u*duration);
    for (let j = 0; j < n; j += 2) {
      const a = graves[j]!;
      const b = graves[j+1] ?? a;
      // Shrink around each grave's foot, not the midpoint of the pair.
      const box = (offset: number, ya: number, yb: number, wa: number, ha: number, wb: number, hb: number,
        scaleA: (u: number) => number, scaleB: (u: number) => number) => {
        const dx = (b.x-a.x)/2;
        const dy = (u: number) => (b.floor-a.floor+(yb-ya)*show(u))/2;
        const w = (u: number) => dx+Math.max(wa,wb)*show(u);
        const h = (u: number) => Math.abs(dy(u))+Math.max(ha,hb)*show(u);
        const pos = (u: number) => [(a.x+b.x)/2+offset*show(u), (a.floor+b.floor+(ya+yb)*show(u))/2] as const;
        return { pos, size: [w,h] as const, p: { dx, dy, w, h,
          ax: (u: number) => wa*scaleA(u)*show(u), ay: (u: number) => ha*scaleA(u)*show(u),
          bx: (u: number) => a === b ? 0 : wb*scaleB(u)*show(u), by: (u: number) => hb*scaleB(u)*show(u),
        } };
      };
      const full = () => 1;
      const visible = (u: number) => show(u) > 0.001 ? 1 : 0;
      const burning = (u: number) => a.heat(u) > 0 ? visible(u) : 0;
      const stone = box(-0.12, 0.89*a.h, 0.89*b.h, 0.68,a.h,0.68,b.h,full,full);
      fx.shape(graveMarker, {
        name: 'headstones', dur: duration, ...stone, alpha: visible,
        color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
        p: { ...stone.p, heatA: a.heat, heatB: b.heat, detailA: a.bevel, detailB: b.bevel },
      });
      const shine = box(0.32,0.74*a.r,0.74*b.r,1.92*a.r,1.92*a.r,1.92*b.r,1.92*b.r,a.heat,b.heat);
      fx.shape(vigilShine, {
        name: 'radiance', dur: duration, ...shine, alpha: burning,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.72,
        p: { ...shine.p, heatA: spread, heatB: spread, detailA: a.flare, detailB: b.flare, brightness },
      });
      const glass = box(0.32,0.74*a.r,0.74*b.r,0.78*a.r,a.r,0.78*b.r,b.r,full,full);
      fx.shape(vigilLamp, {
        name: 'lanterns', dur: duration, ...glass, alpha: visible,
        color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
        p: { ...glass.p, heatA: a.heat, heatB: b.heat },
      });
      const fire = box(0.32,0.65*a.r,0.65*b.r,0.48*a.r,0.59*a.r,0.48*b.r,0.59*b.r,a.flame,b.flame);
      fx.shape(vigilFire, {
        name: 'flames', dur: duration, ...fire, alpha: burning,
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.63,
        p: { ...fire.p, detailA: a.lean, detailB: b.lean },
      });
    }
    for (const { x, floor, r, at, f } of graves) {
      const lx = x+0.32, ly = floor+0.74*r;
      if (!calm) fx.sprites({
        name: 'embers', at: at+0.095, emit: 0.13, count: sparks*fx.intensity,
        from: { shape: 'point', at: [lx, ly+0.66*r] }, sprite: 'spark',
        life: [0.36, 0.62], dir: Math.PI/2, spread: 1.7, speed: [0.7, 1.9], gravity: -2.4, drag: 1.5,
        size: [0.05, 0.078], aspect: [1.1, 1.85], sizeOver: u => (1-u*u),
        color: ['core', 'accent', 'primary'], alphaOver: u => 1-u*u, glow: 0.85,
      });
      fx.sound('sparkle', { at, pitch: 0.71 + 0.49*f, volume: 0.21 });
    }
  },
});
