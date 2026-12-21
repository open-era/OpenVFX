import { defineEffect, ease, keys } from '../../core/index.ts';
import { ballastTray, fluorescentSocket, phosphor, stripSpill } from '../../shapes/fluorescent-startup.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'light.fluorescent-startup',
  title: 'Fluorescent startup',
  category: 'light',
  use: 'Place at the centre of a horizontal light fitting when power returns; the tubes sputter independently and stay lit until stopped.',
  find: {
    en: ['uneven fluorescent light warm up', 'fluorescent tubes flicker on', 'ceiling light starter', 'ballast sputter then steady light', 'office lights power up'],
    zh: ['荧光灯启动', '日光灯忽闪后常亮', '灯管预热', '办公室顶灯通电', '启辉器闪烁'],
  },
  events: ['charge.gather'],
  timing: 'sustained', duration: 3, attack: 0.09, release: 0.46,
  extent: 2.65, extentMax: 3.4,
  kind: 'glow', objects: ['reflector', 'sockets'],
  params: {
    tubes: { default: 3, min: 1, max: 4, about: 'Number of parallel fluorescent tubes in the fitting.' },
    length: { default: 1.84, min: 1.22, max: 2.38, about: 'Half-length of each tube including the sockets.' },
    thickness: { default: 0.18, min: 0.12, max: 0.23, about: 'Radius of the tube holders and spacing of the glass.' },
    warmup: { default: 1.36, min: 0.85, max: 1.85, about: 'Seconds until the first starter latches.' },
    stagger: { default: 0.55, min: 0.08, max: 0.88, about: 'Extra seconds before the slowest tube catches.' },
    sputter: { default: 0.81, min: 0.25, max: 1, about: 'Strength of the brief discharges before the final strike.' },
    spill: { default: 1.38, min: 0.85, max: 1.94, about: 'Reach of reflected light beyond each side of the tubes.' },
  },
  variants: {
    serviceLamp: {
      about: 'One short, thick amber tube comes on quickly over a workbench.',
      colors: ['#ffb449', '#84491e', '#ffe086', '#fffcea'],
      params: { tubes: 1, length: 1.3, thickness: 0.22, warmup: 0.9, spill: 0.91 },
    },
    coldStart: {
      about: 'Two long tubes struggle to start in an icy loading bay.',
      colors: ['#91dcff', '#375795', '#c4abff', '#f6ffff'],
      params: { tubes: 2, length: 2.26, warmup: 1.82, stagger: 0.86, sputter: 1 },
    },
    cleanRoom: {
      about: 'Four slim green-white strips light almost in unison for a sterile corridor.',
      colors: ['#64e3cf', '#266b7e', '#b5fcab', '#eeffff'],
      params: { tubes: 4, thickness: 0.14, warmup: 1.02, stagger: 0.12, sputter: 0.3, spill: 1.8 },
    },
  },
  build(fx) {
    const { tubes, length, thickness, warmup, stagger, sputter, spill } = fx.p as Record<
      'tubes' | 'length' | 'thickness' | 'warmup' | 'stagger' | 'sputter' | 'spill', number>;
    const n = Math.round(tubes);
    const gap = thickness * 2.36;
    const depth = (n - 1) * gap * 0.5;
    const close = { size: (e: number) => 1 - smooth(e / 0.8) };
    const plane = { space: 'ground' as const, close };
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const order = fx.rand.next() < 0.5 ? -1 : 1;
    const screw = fx.rand.range(0, Math.PI);
    const settled = warmup + (n > 1 ? stagger : 0);

    const lamps = Array.from({ length: n }, (_, i) => {
      const y = gap * (i - (n - 1) / 2);
      const slot = order > 0 ? i : n - 1 - i;
      const lag = slot / Math.max(1, n - 1) * stagger;
      const latch = warmup + lag;
      const bias = fx.rand.range(-0.16, 0.16);
      const first = fx.rand.range(0.19, 0.31);
      const second = fx.rand.range(0.54, 0.64);
      const flick = keys([0, 0], [first - 0.06, 0.06], [first, 0.87], [first + 0.085, 0.14],
        [second - 0.055, 0.24], [second, 1], [second + 0.1, 0.19], [0.77, 0.3], [0.88, 0]);
      const clock = (u: number) => (u * latch - lag) / warmup;
      const strike = (u: number) => {
        const t = clock(u);
        return calm ? smooth(t) : Math.max(sputter * flick(t), smooth((t - 0.73) / 0.27));
      };
      return { y, lag, latch, bias, first, clock, strike };
    });
    // Each opening layer hands off to constant light. A held fitting never replays the starter.
    for (const steady of [false, true]) {
      const phase = steady ? { at: settled } : { dur: settled, loop: false };
      const energy = (u: number) => steady ? 1 : Math.sqrt(lamps.reduce((sum, lamp) =>
        sum + lamp.strike(u * settled / lamp.latch), 0) / n);
      fx.shape(stripSpill, {
        ...plane, ...phase, name: 'wash', size: [1.4 * length, depth + spill],
        close: { size: (e: number) => 1 - smooth(e / 0.44) },
        color: 'primary', color2: 'accent', glow: 0.86, p: { energy, span: 0.55 },
      });
    }
    fx.shape(ballastTray, {
      ...plane, name: 'reflector', size: [length * 1.1, (depth + thickness * 1.32) * 1.38],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { screw, bevel: 0.2 },
    });
    for (const { y, lag, latch, bias, first, clock, strike } of lamps) {
      const tube = {
        ...plane, pos: [0, y] as const, size: [length, thickness] as const,
        close: { size: (e: number) => 1 - smooth(e / 0.51) },
      };
      fx.shape(fluorescentSocket, {
        ...tube, size: [length * 1.17, thickness * 1.17],
        name: 'sockets', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      });
      for (const steady of [false, true]) {
        const phase = steady ? { at: latch } : { dur: latch, loop: false };
        const power = steady ? () => 1 : strike;
        fx.shape(phosphor, {
          ...tube, ...phase, name: 'discharge', color: 'primary', color2: 'accent', color3: 'core', glow: 0.46,
          p: { strike: power, heat: steady ? 1 : u => smooth(clock(u) * 5), bias },
        });
        fx.light({
          ...phase, name: 'wash', pos: [0, y], color: 'primary', radius: length + spill,
          intensity: u => power(u) * 1.4 * strength / n,
        });
      }
      fx.sound('hit', { at: lag + first * warmup, volume: 0.13 / Math.sqrt(n), pitch: 1.6 + bias });
    }
    // Dust occupies a shallow volume above the reflector rather than moving with the glass.
    fx.field({
      name: 'dust', space: 'ground', at: warmup * 0.56, sprite: 'mote',
      from3d: { shape: 'box', at: [0, 0, 0.24], w: length * 1.8, h: 2 * depth + spill, d: 0.42 },
      count: Math.round(15 * fx.intensity), emit: 1.5, life: [0.65, 1.5], speed: [0.03, 0.15],
      size: [0.018, 0.044], sizeOver: u => Math.sin(Math.PI * u), color: ['accent', 'core', 'primary'],
      glow: 0.62, close: { size: e => 1 - smooth(e / 0.36) },
    });
    fx.signal('steady', settled);
  },
});
