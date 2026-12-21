import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'weather.backlit-downpour',
  title: 'Lightning behind heavy rain',
  category: 'weather',
  use: 'Place at ground level behind the action when a lightning strike briefly lights up a curtain of rain.',
  find: {
    en: ['lightning backlights heavy rain', 'backlit downpour', 'thunderstorm flash behind rain', 'lightning through sheets of rain'],
    zh: ['闪电照亮暴雨', '逆光雨幕', '雷雨闪光', '雨幕后的闪电'],
  },
  events: ['weather.thunder', 'strike.lightning'],
  timing: 'once', duration: 1.6, center: [0, 2.2], extent: 3.35, extentMax: 4.1,
  kind: 'drops', objects: [], elemental: true,
  params: {
    count: { default: 610, min: 200, max: 940, about: 'Number of falling streaks across both depths of the shower.' },
    width: { default: 4.6, min: 3, max: 5.6, about: 'Width of the curtain at mid fall.' },
    slant: { default: -0.19, min: -0.38, max: 0.38, about: 'Sideways travel per unit of fall, positive to the right.' },
    length: { default: 1, min: 0.55, max: 1.45, about: 'Length of the rain trails relative to their width.' },
    channel: { default: 0.052, min: 0.028, max: 0.085, about: 'Width of the hot lightning channel.' },
    forks: { default: 3, min: 1, max: 5, about: 'Number of side branches on the bolt.' },
    delay: { default: 0.41, min: 0.25, max: 0.7, about: 'Seconds of rain before the sky lights up.' },
    radiance: { default: 1, min: 0.45, max: 1.3, about: 'Strength of the backlight and the silver edges on the drops.' },
  },
  variants: {
    crosswind: { about: 'A broad squall blows long streaks hard to the right.', params: { width: 5.5, slant: 0.37, length: 1.35, count: 510 } },
    distant: { about: 'A thin distant fork shines through a lighter shower after a long wait.', params: { count: 200, channel: 0.03, forks: 1, delay: 0.68, radiance: 0.55 }, speed: 0.85 },
    cloudburst: { about: 'A dense vertical deluge lights up under a thick, many-branched strike.', params: { count: 910, slant: 0, length: 0.73, channel: 0.08, forks: 5, delay: 0.28 } },
  },
  build(fx) {
    const { count, width, slant, length, channel, forks, delay, radiance } = fx.p as Record<
      'count' | 'width' | 'slant' | 'length' | 'channel' | 'forks' | 'delay' | 'radiance', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const strike = fx.rand.range(-0.14, 0.14) * width;
    const shine = calm ? keys([0, 0], [0.4, 0.42], [1, 0]) : keys([0, 0], [0.12, 1], [0.29, 0.58], [1, 0]);
    const span = calm ? 0.65 : 0.47;
    if (!flat) {
      fx.shape(glow, { name: 'backlight', at: delay, dur: span, pos: [strike, 2.45],
        size: [width * 0.56, 2.6], color: 'primary', color2: 'core', glow: 0.82,
        alpha: u => shine(u) * 0.72 * radiance, p: { power: 1.35 } });
    }
    fx.light({ name: 'backlight', at: delay, dur: span, pos: [strike, 2.45], radius: width,
      color: 'primary', intensity: u => 1.9 * shine(u) * radiance });
    // A cloud-to-cloud discharge behind the sheet, tapering away in the air.
    // Its branches start on actual channel vertices, not on the rain plane.
    const spine: Vec2[] = [];
    const phase = fx.rand.angle();
    for (let i = 0; i <= 20; i++) {
      const x = strike + 0.29 * Math.sin(i * 0.62 + phase) + fx.rand.range(-0.16, 0.16);
      spine.push([x, 4.52 - 0.201 * i + fx.rand.range(-0.06, 0.06)]);
    }
    const trace = (nodes: Vec2[]) => (s: number): Vec2 => {
      const t = s * (nodes.length - 1);
      const i = Math.min(Math.floor(t), nodes.length - 2);
      const [x, y] = nodes[i]!;
      const [endX, endY] = nodes[i + 1]!;
      return [x + (endX - x) * (t - i), y + (endY - y) * (t - i)];
    };
    const hot = channel * Math.sqrt(fx.intensity) * (flat ? 1.6 : 1.18);
    const advance = calm ? 0.37 : 0.13;
    for (let j = 0; j < Math.round(forks); j++) {
      const root = 3 + 3 * j;
      const [x, y] = spine[root]!;
      const side = j % 2 ? 1 : -1;
      const run = side * fx.rand.range(0.7, 1.18);
      const fall = Math.min(y * 0.74, fx.rand.range(0.64, 1.46));
      const branch: Vec2[] = [[x, y]];
      for (let n = 1; n <= 7; n++) {
        branch.push([x + run * n / 7 + fx.rand.range(-0.1, 0.1), y - fall * n / 7 + fx.rand.range(-0.09, 0.09)]);
      }
      fx.ribbon({ name: 'forks', at: delay + span * advance * root / 20, dur: span * 0.67,
        path: trace(branch), segments: 7, head: u => Math.min(1, u / advance), taper: s => 1 - s,
        width: u => hot * 0.9 * (1 - u * u), color: ['core', 'primary', 'secondary'], glow: 0.9 });
    }
    const path = trace(spine);
    const bolt = { name: 'bolt', at: delay, dur: span, path, segments: 20,
      head: (u: number) => Math.min(1, u / advance), taper: (s: number) => 1 - s ** 4 };
    const current = keys([0, 0.34], [advance, 1], [0.63, 0.67], [1, 0]);
    fx.ribbon({ ...bolt, width: u => 2.3 * hot * current(u), color: 'primary', glow: 0.75, alpha: flat ? 1 : 0.52 });
    fx.ribbon({ ...bolt, width: u => hot * current(u), color: 'core', glow: 1 });

    // Both curtains start at terminal speed. Give the nearer drops more depth,
    // a faster transit and a longer exposure than the fine rain at the rear.
    const pull = fx.look.gravity;
    const dir = Math.atan2(-pull, slant);
    const drag = 4;
    const lean = Math.hypot(pull, slant);
    const pixel = fx.look.theme.pixel > 0;
    const weight = (pixel ? 1 : flat ? 1.68 : 1.85) / Math.sqrt(fx.look.chunk);
    const drops = count * fx.intensity * (pixel ? 0.26 : flat ? 0.7 : 1);
    for (const near of [false, true]) {
      const life = (near ? 0.34 : 0.46) * (calm ? 1.52 : 1);
      const speed = 4.35 / life;
      const size = (near ? 0.037 : 0.024) * weight;
      const y = pull < 0 ? 0 : 4.35;
      const strip = width / 6;
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * strip - 2.18 * slant;
        fx.sprites({ name: near ? 'nearRain' : 'farRain', sprite: flat ? 'disc' : 'spark',
          count: drops * (near ? 0.38 : 0.62) / 6, emit: 1.49 - life, life,
          from: { shape: 'box', w: strip, h: 0.32, at: [x, y] },
          flight: { from3d: { shape: 'sphere', at: [x, y, near ? 1.52 : 0.53], r: 0.58 * strip } },
          depth: near ? 0.55 : 0.32, dir, spread: 0.035, speed: [speed * lean * 0.95, speed * lean * 1.05],
          gravity: [drag * speed * slant, -drag * speed], drag,
          size: [0.78 * size, 1.33 * size], aspect: [7 * length, 12 * length], rot: 'velocity', sizeOver: fade(0.09, 0.16),
          color: near ? ['primary', 'accent', 'primary'] : ['primary', 'secondary', 'secondary'],
          alpha: near ? 0.76 : 0.62, glow: near ? 0.36 : 0.15 });
      }
    }

    // At peak current, the flash picks out droplets already part-way down the column.
    // The lit slivers die before they travel beyond the base of the curtain.
    const glintLife = calm ? 0.32 : 0.18;
    const drift = 1.25 / glintLife;
    const litX = strike * 0.54 - 0.65 * slant;
    fx.sprites({ name: 'silverRain', at: delay + (calm ? 0.08 : 0.025), emit: 0.12, life: glintLife,
      sprite: flat ? 'disc' : 'spark', count: (pixel ? 0.15 : 0.25) * drops,
      from: { shape: 'box', at: [litX, 2.86], w: 0.78 * width, h: 2.94 },
      flight: { from3d: { shape: 'sphere', at: [litX, 2.86, 1.3], r: 1.45 } },
      dir, speed: drift * lean, spread: 0.04, drag,
      gravity: [drag * drift * slant, -drag * drift], size: [0.023 * weight, 0.043 * weight],
      aspect: [6 * length, 11 * length], rot: 'velocity', color: ['accent', 'core', 'primary'],
      sizeOver: fade(calm ? 0.4 : 0.1, 0.48), glow: 0.82, alpha: (calm ? 0.36 : 0.76) * radiance });
    fx.sound('rain', { volume: 0.44 });
    fx.sound('thunder', { at: delay + 0.24, volume: 0.68 });
  },
});
