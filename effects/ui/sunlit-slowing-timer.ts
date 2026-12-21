import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { sunlitCase, sunlitSweep, sunlitWindow } from '../../shapes/sunlit-slowing-timer.ts';

export default defineEffect({
  id: 'ui.sunlit-slowing-timer',
  title: 'Sunlit slowing timer',
  category: 'ui',
  use: 'Place over a player or countdown slot when time starts slowing and the last few ticks stretch out in the sun.',
  find: {
    en: ['slowing timer in pale sunlight', 'decelerating stopwatch', 'sunbeam countdown', 'clock ticks slowing down', 'time dilation dial'],
    zh: ['淡淡阳光下逐渐变慢的计时器', '减速秒表', '阳光倒计时', '时钟走慢', '时间减缓'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 3.6, extent: 2.05, extentMax: 2.65,
  kind: 'hud', objects: ['casework'],
  params: {
    radius: { default: 0.93, min: 0.62, max: 1.15, about: 'Radius of the stopwatch case in game units.' },
    ticks: { default: 12, min: 6, max: 18, about: 'Number of divisions and audible steps in a full turn.' },
    brake: { default: 2.2, min: 0.45, max: 4, about: 'Extra time spent on later ticks relative to a uniform sweep.' },
    rim: { default: 0.09, min: 0.05, max: 0.15, about: 'Thickness of the metal bezel as a share of the dial box.' },
    band: { default: 0.083, min: 0.042, max: 0.13, about: 'Width of the remaining time arc inside the graduations.' },
    tilt: { default: 0.61, min: 0.32, max: 0.96, about: 'Angle of the sun shafts from the vertical in radians.' },
    spread: { default: 1, min: 0.62, max: 1.45, about: 'Width of the openings casting light behind the dial.' },
    dust: { default: 19, min: 5, max: 42, about: 'Number of dust motes catching sunlight around the watch.' },
  },
  variants: {
    lastSecond: { about: 'A red warning dial with a wide arc that nearly stalls on the last tick.',
      colors: ['#ffc65e', '#852748', '#fb533b', '#fff7dc'], params: { ticks: 9, brake: 4, band: 0.13, spread: 0.7 } },
    winter: { about: 'Cold slanting daylight with a fine silver case and slow, even steps.',
      colors: ['#93cfff', '#213579', '#74f2dc', '#f5ffff'], params: { rim: 0.05, tilt: 0.94, brake: 0.68, ticks: 15 }, speed: 0.78 },
    pocket: { about: 'A compact six-step timer with a heavy rim and only a few motes.',
      params: { radius: 0.65, ticks: 6, rim: 0.14, dust: 6, spread: 0.75 }, parts: { sunlight: { opacity: 0.65 } } },
  },
  build(fx) {
    const { radius, ticks, brake, rim, band, tilt, spread, dust } = fx.p as Record<
      'radius' | 'ticks' | 'brake' | 'rim' | 'band' | 'tilt' | 'spread' | 'dust', number>;
    const n = Math.round(ticks);
    const scale = radius / 0.76 * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.16, 0.16);
    const arrive = 0.065, finish = 0.855;
    // Increasing cubic intervals put each click at the instant the hand reaches its mark.
    const landing = (i: number) => {
      const x = i / n;
      return arrive + (finish - arrive) * (x + brake * x ** 3) / (1 + brake);
    };
    const turn = (u: number) => {
      if (u <= arrive) return 0;
      if (u >= finish) return 1;
      let i = 1;
      while (i < n && landing(i) < u) i++;
      const t = (u - landing(i - 1)) / (landing(i) - landing(i - 1));
      const slide = clamp01((t - 0.43) / 0.57);
      return (i - 1 + (calm ? t : slide * slide * (3 - 2 * slide))) / n;
    };
    const open = keys([0, 0], [0.047, calm ? 1 : 1.04], [0.08, 1], [0.89, 1], [0.97, 0], [1, 0]);
    const size = (u: number) => open(u) * scale;
    const daylight = keys([0, 0], [0.078, 1], [0.83, 1], [0.98, 0], [1, 0]);
    fx.shape(sunlitWindow, {
      name: 'sunlight', dur: fx.duration, size: u => daylight(u) * scale * 1.6,
      color: fx.recoloured('sunlight') ? 'accent' : 'gold', color2: fx.recoloured('sunlight') ? 'core' : 'light', glow: 0.38,
      p: { tilt, spread, shift: u => phase + (calm ? 0 : 0.24 * (u - 0.5)) },
    });
    fx.sprites({
      name: 'dust', sprite: 'mote', count: dust * fx.intensity, at: 0.08, emit: 2.12, life: [0.64, 1.22],
      from: { shape: 'disc', r: scale * 1.14 }, speed: [0.02, 0.12], gravity: calm ? 0 : -0.16,
      size: [0.033 * scale, 0.066 * scale], sizeOver: keys([0, 0], [0.28, 1], [0.64, 0.82], [1, 0]),
      color: ['gold', 'core', 'accent'], glow: 0.65,
    });
    fx.shape(sunlitCase, {
      name: 'casework', dur: fx.duration, size, color: 'primary', color2: 'secondary', color3: 'gold',
      glow: 0, p: { ticks: n, rim },
    });
    fx.shape(sunlitSweep, {
      name: 'hand', dur: fx.duration, size, color: 'accent', color2: 'primary', color3: 'gold',
      glow: 0.12, p: { turn, width: band, length: 0.705 - rim, rim },
    });
    for (let i = 1; i <= n; i++) {
      fx.sound('tick', { at: fx.duration * landing(i), volume: 0.32, pitch: 1.25 - 0.52 * i / n });
    }
    fx.signal('expired', fx.duration * finish);
  },
});
