import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { cuppedPetal } from '../../shapes/cupped-petal.ts';

type Controls = 'count' | 'spread' | 'height' | 'size' | 'flutter' | 'wobble' | 'frequency' | 'damping' | 'pollen';
const smooth = (x: number) => ease.smooth(clamp01(x));

function landing(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, spread, height, size, flutter, wobble, frequency, damping, pollen } = fx.p as Record<Controls, number>;
    const { wind, lift, gravity } = fx.look;
    const motion = calm ? 0.32 : 1;
    const n = Math.max(3, Math.min(10, Math.round(count * Math.sqrt(fx.intensity))));
    const shadows: ((u: number) => [number, number, number])[] = [];
    const grains: (() => void)[] = [];
    const faces: (() => void)[] = [];
    const duration = fx.duration;
    for (let i = 0; i < n; i++) {
      const lane = i / (n - 1) * 2 - 1;
      const x = spread * lane + fx.rand.range(-0.06, 0.06);
      const row = 0.2 + Math.max(0, size - spread / n) * 0.42;
      const ground = 0.06 + (i % 2 ? row : -row) + fx.rand.range(-0.065, 0.065);
      const side = fx.rand.sign();
      const phase = fx.rand.angle();
      const radius = size * fx.rand.range(0.84, 1.09) * Math.pow(fx.intensity, 0.16);
      const delay = fx.rand.range(0, 0.08) + 0.26 * ((i * 3) % 5) / 4;
      const h = height * (calm ? 0.38 : 1) * fx.rand.range(0.68, 1.08);
      const acceleration = 7.6 * (calm ? 0.38 : 1) * gravity - lift;
      const flight = acceleration > 0 ? Math.sqrt(2 * h / acceleration) : duration + 1;
      const hit = delay + flight;
      const rate = TAU * frequency * fx.rand.range(0.88, 1.1) * (calm ? 0.66 : 1);
      const rest = side * fx.rand.range(-0.12, 0.17);
      const tilt = side * motion * wobble * fx.rand.range(0.78, 1.08);
      const age = (u: number) => Math.max(0, u * duration - delay);
      const air = (u: number) => Math.min(flight, age(u));
      const landed = (u: number) => Math.max(0, u * duration - hit);
      const sway = (u: number) => motion * flutter * Math.sin(phase + air(u) * 8) * (1 - air(u) / flight);
      const rock = (u: number) => tilt * Math.exp(-damping * landed(u)) * Math.cos(rate * landed(u));
      const angle = (u: number) => rest + rock(u) + sway(u);
      const centre = (u: number) => x + 0.42 * sway(u) + 0.5 * wind * air(u) ** 2;
      const altitude = (u: number) => Math.max(0, h - 0.5 * acceleration * air(u) ** 2);
      const end = fx.rand.range(0.85, 0.98);
      const span = (u: number) => radius * ease.outCubic(clamp01(age(u) / 0.15)) * smooth((end - u) / 0.22);
      // Turn edge-on in the air, then compress on the first two reversals.
      const width = (u: number) => 0.74 + 0.2 * smooth(altitude(u) / h) + 0.095 * Math.cos(phase + 9 * air(u))
        - 0.16 * Math.sin(rate * landed(u)) * Math.exp(-damping * landed(u)) * motion;
      // Lift the centre by the projected radius so the lower edge stays planted while rocking.
      const pos = (u: number): Vec2 => {
        const a = angle(u);
        const foot = Math.hypot(0.83 * Math.sin(a), 0.59 * width(u) * Math.cos(a));
        return [centre(u) + span(u) * 0.18 * (rock(u) - tilt), ground + altitude(u) + span(u) * foot];
      };
      const contact = (u: number) => span(u) * (1 - smooth(altitude(u) / 0.85));
      shadows.push(u => [pos(u)[0], ground, contact(u)]);
      // Only near-row impacts toss grains toward the viewer.
      if (i % 2 === 0 && hit < duration - 0.48) {
        grains.push(() => fx.sprites({
          name: 'pollen', sprite: 'mote', at: hit, count: pollen * fx.intensity,
          from: { shape: 'point', at: [centre(hit / duration) - side * radius * 0.42, ground + radius * 0.18] },
          dir: Math.PI / 2 + side * 0.48, spread: 1.86, speed: [1.35 * motion, 2.78 * motion], gravity: 7 * motion,
          life: [0.28, 0.46], size: [0.046, 0.078], sizeOver: u => 1 - u * u,
          color: ['accent', 'core', 'primary'], glow: 0.24,
        }));
      }
      faces.push(() => fx.shape(cuppedPetal, {
        name: 'petals', dur: duration, pos, rot: angle, size: [span, u => span(u) * width(u)],
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
        p: { side, cup: u => 0.22 + 0.15 * rock(u) * side },
      }));
    }
    // A single batch of contact marks follows the same projected centres as the petals.
    fx.sim({
      name: 'shadows', init: () => null, step() {},
      draw(_, pen, t) {
        for (const shadow of shadows) {
          const [x, y, r] = shadow(t / duration);
          if (r > 0) pen.mark({ x, y, sprite: 'disc', color: 'secondary', size: r * 0.11, aspect: 6.8, rot: 0, glow: 0 });
        }
      },
    });
    for (const grain of grains) grain();
    for (const face of faces) face();
    fx.sound('sweep', { at: 0.08, pitch: 1.24, volume: 0.16 });
  };
}

export default defineEffect({
  id: 'nature.petal-landing', title: 'Petals wobbling on landing', category: 'nature',
  use: 'Play at ground level when loose flower petals touch down, rock on their curled edges and settle.',
  find: {
    en: ['flower petals wobbling from landing', 'petals rocking on the ground', 'blossom petals settling', 'petal flutter and bounce'],
    zh: ['花瓣落地摇晃', '花瓣着地轻颤', '落英飘落', '花瓣落地回弹'],
  },
  events: ['land'], timing: 'once', duration: 2.4, center: [0, 0.92], extent: 2.1, extentMax: 2.85,
  kind: 'motes', objects: [], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of loose petals in the fall.' },
    spread: { default: 1.42, min: 0.9, max: 1.88, about: 'Half the width of the landing patch.' },
    height: { default: 1.68, min: 0.9, max: 2.32, about: 'Release height above the ground in units.' },
    size: { default: 0.44, min: 0.29, max: 0.57, about: 'Half the length of a petal in units.' },
    flutter: { default: 0.66, min: 0.16, max: 1.12, about: 'Side-to-side tumble during the fall in radians.' },
    wobble: { default: 0.97, min: 0.38, max: 1.28, about: 'First tilt on contact in radians.' },
    frequency: { default: 2.08, min: 1.4, max: 3.3, about: 'Rocking cycles per second after contact.' },
    damping: { default: 1.78, min: 1.25, max: 4.4, about: 'How quickly the rocking loses energy per second.' },
    pollen: { default: 5, min: 2, max: 9, about: 'Pollen grains shaken free by each foreground landing.' },
  },
  variants: {
    cherryBlossom: { about: 'A shower of small pink petals trembles briefly on the ground.',
      colors: ['#ff95bc', '#c44480', '#ffdfed'], params: { count: 8, size: 0.33, frequency: 3.1, spread: 1.78 } },
    magnolia: { about: 'Three broad creamy petals tip slowly from side to side.',
      colors: ['#ffecca', '#ab6570', '#fff8ef'], params: { count: 3, size: 0.56, frequency: 1.48, damping: 1.6, pollen: 2 } },
    windfall: { about: 'A high tumbling fall ends in a long wobble and a spray of pollen.',
      params: { height: 2.27, flutter: 1.1, wobble: 1.26, damping: 1.32, pollen: 9 }, speed: 1.18 },
    spilledPile: { about: 'Large petals drop close together into an overlapping heap that rocks and resettles slowly.',
      params: { count: 8, spread: 0.9, size: 0.57, height: 0.9, flutter: 0.2, wobble: 1.28, frequency: 1.4, damping: 1.25, pollen: 9 }, speed: 0.85 },
  },
  build: landing(false), reduced: landing(true),
});
