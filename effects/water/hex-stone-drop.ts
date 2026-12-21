import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { splash as splashCrown } from '../../shapes/matter.ts';
import { ring } from '../../shapes/basic.ts';
import { basaltHex, seaSwell } from '../../shapes/hex-stone-drop.ts';

export default defineEffect({
  id: 'water.hex-stone-drop',
  category: 'water',
  title: 'Hexagonal stones dropping into the sea',
  use: 'Play at the waterline when a basalt causeway breaks apart and its stones plunge into the sea.',
  find: {
    en: ['hexagonal stones dropping into sea', 'basalt columns falling into water', 'six sided rocks sinking', 'ocean rockfall splashes'],
    zh: ['六角石块落海', '玄武岩柱坠入海中', '石头落水溅起浪花', '六边形岩石下沉'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.85, center: [0, 1.06], extent: 2.75, extentMax: 3.65,
  kind: 'spray', objects: ['stones', 'sea'], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of separate basalt blocks.' },
    radius: { default: 0.64, min: 0.36, max: 0.75, about: 'Half size of the largest falling block.' },
    spread: { default: 1.18, min: 0.86, max: 1.55, about: 'Distance to the outer landing sites from the centre.' },
    height: { default: 2.52, min: 1.7, max: 3.35, about: 'Release height of the highest stone above the water.' },
    stagger: { default: 0.49, min: 0.21, max: 0.62, about: 'Time in seconds between the first and last releases.' },
    swell: { default: 0.59, min: 0.38, max: 0.85, about: 'Depth of the visible patch of rolling sea.' },
    splash: { default: 0.78, min: 0.48, max: 1.05, about: 'Reach of the splash crowns and their foam rings.' },
    spray: { default: 12, min: 5, max: 22, about: 'Droplets shaken loose at each impact.' },
  },
  variants: {
    twins: { about: 'Two heavy blocks plunge side by side in close succession.', params: { count: 2, radius: 0.65, stagger: 0.21, splash: 1.02 } },
    scree: { about: 'A shower of smaller broken stones patters across a wide patch of water.', params: { count: 5, radius: 0.37, spread: 1.5, stagger: 0.62, spray: 6, splash: 0.52 } },
    lagoon: { about: 'A short slow drop into a shallow turquoise lagoon.', speed: 0.82, colors: ['#21b9b6', '#18517b', '#9395a2', '#dbfff9'], params: { height: 1.7, swell: 0.4, splash: 0.54, spray: 7 } },
  },
  build(fx) {
    const { count, radius, spread, height, stagger, swell, splash, spray } = fx.p as Record<
      'count' | 'radius' | 'spread' | 'height' | 'stagger' | 'swell' | 'splash' | 'spray', number>;
    const calm = fx.reduced === true;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 6.28;
    const width = spread + 1.1 * splash + 0.26;
    const gravity = fx.look.gravity;
    const travel = 0.5 / Math.sqrt(Math.max(0.001, gravity));
    const end = Math.min(fx.duration - 0.06, travel + stagger + 0.72);
    const tide = keys([0, 0.35], [0.12, 1], [0.7, 1], [0.89, 0.55], [1, 0]);
    fx.shape(seaSwell, {
      name: 'sea', dur: end, pos: [0, -0.08],
      size: [u => width * tide(u) ** 0.78, u => swell * tide(u) ** 0.84],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { phase: u => phase + (calm ? 1 : 4) * u, chop: swell * 1.7 },
    });

    // Strike alternating sides of the channel, leaving the largest stone for the last beat.
    const mirror = fx.rand.next() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const lane = i % 2 === 0 ? Math.floor(i / 2) : n - 1 - Math.floor(i / 2);
      const start = stagger * i / (n - 1);
      const x = mirror * (2 * lane / (n - 1) - 1) * spread;
      const y = swell * (0.23 * (1 - i % 2) - 0.13) + 0.05 * fx.rand.next();
      const r = radius * (i === n - 1 ? 1 : 0.86 + 0.13 * fx.rand.next());
      const h = height * (calm ? 0.5 : 1) * (0.82 + 0.18 * fx.rand.next());
      const angle = (fx.rand.next() - 0.5) * 0.58;
      const turn = (calm ? 0.07 : 0.58) * (i % 2 ? -1 : 1);
      const drift = (t: number) => 0.035 * fx.look.wind * t * t;
      const contact = start + travel;
      const lands = contact < fx.duration - 0.22;
      const sink = 0.14;
      const life = lands ? travel + sink : fx.duration - start - 0.08;
      const dive = (t: number) => Math.max(0, (t - travel) / sink);
      const altitude = (t: number) => h * (1 - Math.min(1, gravity * (t / 0.5) ** 2)) + r * (0.7 - 1.66 * dive(t));
      fx.shape(basaltHex, {
        name: 'stones', at: start, dur: life,
        pos: u => [x + drift(Math.min(travel, u * life)), y + altitude(u * life)],
        size: u => r * ease.out(Math.min(1, u * 6)) * (lands ? 1 : Math.min(1, 6 * (1 - u))),
        color: 'accent', color2: 'secondary', color3: 'core',
        p: { turn: u => angle + turn * u, cut: u => -altitude(u * life) / r, depth: 0.26, grain: fx.rand.next() * 11 },
      });
      if (lands) {
        const pos: [number, number] = [x + drift(travel), y];
        const reach = splash * (0.6 + 0.4 * r / radius) * k;
        const duration = Math.min(0.63, fx.duration - contact - 0.06);
        fx.shape(ring, {
          name: 'ripples', at: contact, dur: duration, pos, size: [reach * 1.32, reach * 0.42],
          color: 'core', color2: 'secondary', alpha: keys([0, 1], [0.55, 1], [1, 0]),
          p: { radius: ramp(0.24, 0.91, ease.out), width: ramp(0.24, 0.035, ease.out), bloom: 0.2 },
        });
        // A low crown hides the cut edge while the droplets follow the game's forces.
        const lift = calm ? 0.56 : 1;
        fx.shape(splashCrown, {
          name: 'crown', at: contact, dur: duration * 0.78, pos: [pos[0], y + 0.72 * reach * lift],
          size: [reach * 1.08, reach * 1.22 * lift],
          color: 'core', color2: 'primary', color3: 'secondary',
          p: { age: u => u }, alpha: keys([0, 1], [0.72, 1], [1, 0]),
        });
        fx.sprites({
          name: 'droplets', at: contact + 0.025, count: spray * fx.intensity,
          from: { shape: 'line', from: [pos[0] - 0.32 * reach, y], to: [pos[0] + 0.32 * reach, y] },
          sprite: 'drop', dir: Math.PI / 2, spread: 1.76, speed: [2.9 * reach * lift, 5.2 * reach * lift],
          gravity: 17 * reach * lift, drag: 1.15, life: [duration * 0.46, duration * 0.83],
          size: [0.032 * reach, 0.072 * reach], sizeOver: keys([0, 0.5], [0.22, 1], [0.69, 0.78], [1, 0]),
          color: ['core', 'primary', 'secondary'], velocityStretch: 0.22,
        });
        fx.sound('splash', { at: contact, volume: 0.62, pitch: 1.34 - r * 0.86 });
        fx.sound('hit', { at: contact, volume: 0.28, pitch: 0.72 });
      }
    }
  },
});
