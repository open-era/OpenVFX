import { defineEffect, keys, TAU } from '../../core/index.ts';
import { fishingGlass, harbourLamp, harbourLine, tideMirror } from '../../shapes/lanterns-over-glass-buoys.ts';

export default defineEffect({
  id: 'light.lanterns-over-glass-buoys',
  title: 'Swaying lanterns over glass buoys',
  category: 'light',
  use: 'Place at the waterline below a harbour rope to hang rocking lights above bobbing glass fishing floats.',
  find: {
    en: ['swaying lanterns over glass buoys', 'harbour lamps above bobbing floats', 'netted glass fishing floats', 'dock lantern reflections'],
    zh: ['玻璃浮球上方摇曳的灯笼', '渔港吊灯', '网兜玻璃浮子', '码头灯影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  center: [0, 1.4], extent: 2.65, extentMax: 3.9,
  kind: 'lamprow', objects: ['rigging', 'lanterns', 'buoys'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of lanterns paired with glass floats.' },
    spacing: { default: 1.56, min: 1.36, max: 1.85, about: 'Distance between adjacent suspension points.' },
    lamp: { default: 0.83, min: 0.63, max: 0.96, about: 'Size of the ribbed lanterns and their halos.' },
    swing: { default: 0.31, min: 0.07, max: 0.44, about: 'Maximum pendulum angle in radians.' },
    drop: { default: 1.36, min: 1.09, max: 1.5, about: 'Length from the rope to the centre of each lamp.' },
    radius: { default: 0.41, min: 0.29, max: 0.48, about: 'Radius of the glass fishing floats.' },
    swell: { default: 0.106, min: 0.025, max: 0.15, about: 'Height of each passing wave above still water.' },
    wake: { default: 0.87, min: 0.65, max: 1.04, about: 'Reach of the broken reflections on the water.' },
  },
  variants: {
    stillCove: { about: 'Two low lanterns rock gently above still jade water.', speed: 0.7, colors: ['#ffbd62', '#176278', '#39ddbb'], params: { count: 2, drop: 1.5, swing: 0.12, swell: 0.035, radius: 0.48 } },
    squall: { about: 'Small storm lamps swing hard over a restless line of whitecaps.', speed: 1.35, colors: ['#9be9ff', '#244cc6', '#7acfff'], params: { count: 4, lamp: 0.65, swing: 0.44, swell: 0.15, wake: 1.04 } },
    nightMarket: { about: 'Large crimson lanterns hang high above small jewel-like floats.', colors: ['#ff562f', '#9b1d61', '#27cbda', '#ffeb9b'], params: { lamp: 0.96, drop: 1.1, spacing: 1.76, radius: 0.31 } },
  },
  build(fx) {
    const { count, spacing, lamp, swing, drop, radius, swell, wake } = fx.p as Record<
      'count' | 'spacing' | 'lamp' | 'swing' | 'drop' | 'radius' | 'swell' | 'wake', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.2 : 1;
    const span = (n - 1) * spacing * 0.5 + 0.54;
    const line = (x: number) => 3.19 + 0.39 * (x / span) ** 2;
    // In a close row the lamps catch the same gust, keeping neighbouring hoods apart.
    const lag = Math.min(0.83, (spacing - lamp * 1.08) / (drop * swing * 1.35));
    const phase = fx.rand.angle();
    const close = { size: keys([0, 1], [0.43, 0.72], [0.84, 0]) };
    const cut = { size: keys([0, 1], [0.32, 0]) };
    const pendulums = Array.from({ length: 4 }, (_, i) => {
      const length = drop * fx.rand.range(0.93, 1.04);
      const beat = phase - lag * (i + fx.rand.range(-0.08, 0.08));
      const wave = (u: number) => 2 * TAU * u + beat * 1.47;
      const turn = (u: number) => motion * swing * (0.87 * Math.sin(TAU*u + beat) + 0.13 * Math.sin(wave(u)));
      return { length, beat, wave, turn };
    });
    fx.shape(harbourLine, { name: 'rigging', size: [span + 0.18, 1.05], pos: [0, 2.74],
      color: 'primary', color2: 'secondary', close: { p: { width: cut.size }, alpha: cut.size },
      p: { span, spacing, count: n, lamp, width: 0.037,
        a: pendulums[0]!.turn, b: pendulums[1]!.turn, c: pendulums[2]!.turn, d: pendulums[3]!.turn,
        la: pendulums[0]!.length, lb: pendulums[1]!.length, lc: pendulums[2]!.length, ld: pendulums[3]!.length } });

    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * spacing;
      const pivot = line(x);
      const { length, beat, wave, turn } = pendulums[i]!;
      const lampPos = (u: number): [number, number] => [x + length * Math.sin(turn(u)), pivot - length * Math.cos(turn(u))];
      const floatX = (u: number) => x + swell * motion * Math.cos(wave(u));
      const waterline = (u: number) => swell * motion * Math.sin(wave(u));
      const power = (u: number) => 0.5 + 0.5 * motion * Math.sin(3 * TAU*u + beat);
      const r = radius * fx.rand.range(0.89, 1.04);

      // A wake lives in the water plane. The hanging glass and its reflection share the swing.
      fx.shape(tideMirror, { name: 'reflections', space: 'ground', close,
        pos: u => [floatX(u), waterline(u)], size: [wake, wake * 0.58], color: 'primary', color2: 'secondary', color3: 'core',
        p: { phase: u => fx.reduced ? beat : wave(u), drift: u => 0.55 * (lampPos(u)[0] - floatX(u)) / wake }, glow: 0.26 });
      fx.shape(fishingGlass, { name: 'buoys', close, size: 1.25 * r / 0.76,
        pos: u => [floatX(u), 0.67*r + waterline(u)],
        rot: u => motion * 0.16 * Math.cos(wave(u)), color: 'accent', color2: 'secondary', color3: 'core',
        p: { glint: u => 0.56 * Math.sin(turn(u)) } });
      fx.shape(harbourLamp, { name: 'lanterns', close, pos: lampPos, size: lamp, rot: turn,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.18,
        p: { wick: power, radiance: fx.look.solid > 0 ? 0 : Math.min(0.75, 0.42*k) } });
    }
    fx.field({ name: 'spray', sprite: 'mote', rate: 6 * n * fx.intensity, life: [0.46, 1],
      from3d: { shape: 'box', w: 2 * span, h: 0.12, d: wake, at: [0, 0.13, 0] },
      dir: 1.57, spread: 1.8, tilt: 0.25, speed: [0.36, 0.84], gravity: 1.45, dragZ: 0.7,
      size: [0.026, 0.055], sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent', 'secondary'], glow: 0.55, close: cut });
    fx.sound('wind', { loop: true, volume: 0.12, pitch: 0.88 });
  },
});
