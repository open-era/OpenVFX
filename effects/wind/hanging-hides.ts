import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { hangingHide } from '../../shapes/hanging-hides.ts';

type Controls = 'count' | 'span' | 'drop' | 'bulk' | 'sway' | 'billow' | 'fringe' | 'gusts' | 'shed';

const RAIL = 1.5;
const FLOOR = -1.48;
const HIDE_TOP = 0.946;
const HIDE_LEN = 1.8;

function dryingYard(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, span, drop, bulk, sway, billow, fringe, gusts, shed } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const wind = (calm ? 0.16 : 1) * Math.min(1.2, Math.sqrt(fx.intensity));
    const cycles = calm ? 1 : Math.round(gusts);
    const phase = fx.rand.angle();
    const halfSpan = span * 0.5;
    const Hnom = drop / HIDE_LEN;
    const Wnom = 1.38 * Hnom * bulk * Math.min(1, 3 / n) * 1.05;
    const halfNom = 0.611 * Wnom;
    const swayNom = 0.42 / 1.6 * Wnom;
    const ruffleNom = 0.07 / 1.6 * Wnom;
    const reach = Math.max(
      span * 0.2 / Math.max(1, n - 1),
      halfSpan - halfNom - swayNom - ruffleNom - 0.06,
    );
    const closeHide = { size: keys([0, 1], [0.24, 0.93], [0.68, 0]) };
    const closeRack = { size: keys([0, 1], [0.3, 0.8], [0.66, 0]), alpha: keys([0, 1], [0.35, 0]) };
    const closeTie = { size: keys([0, 1], [0.3, 0.86], [0.6, 0]), alpha: keys([0, 1], [0.35, 0]) };
    const closeWind = { size: keys([0, 1], [0.3, 0.7], [0.68, 0]), alpha: keys([0, 1], [0.35, 0]) };
    const dyes: readonly Role[] = ['primary', 'accent', 'secondary'];
    const postTop = RAIL + 0.24;

    // Wooden drying frame: two posts, diagonal braces, a sagging crossbar and a low rail.
    for (let side = -1; side <= 1; side += 2) {
      const px = side * halfSpan;
      fx.ribbon({
        name: 'rack', segments: 8, color: 'secondary', glow: 0,
        path: (s, u) => [
          px + 0.02 * Math.sin(s * 3.0) + 0.02 * wind * Math.sin(TAU * cycles * u + phase + side) * s,
          FLOOR + (postTop - FLOOR) * s,
        ],
        width: 0.165, taper: () => 1, head: 1, tail: 0, close: closeRack,
      });
      fx.ribbon({
        name: 'rack', segments: 4, color: 'secondary', glow: 0,
        path: (s, u) => [
          px * (1 - 0.28 * s) + 0.015 * wind * Math.sin(TAU * cycles * u + phase + side) * s,
          RAIL - 0.82 + 0.76 * s + 0.015 * wind * Math.sin(TAU * cycles * u + phase) * s,
        ],
        width: 0.095, taper: () => 1, head: 1, tail: 0, close: closeRack,
      });
    }
    fx.ribbon({
      name: 'rack', segments: 28, color: 'secondary', glow: 0,
      path: (s, u) => [
        halfSpan * (2 * s - 1) * 1.06,
        RAIL - 0.035 * (1 - (2 * s - 1) ** 2) + 0.02 * Math.sin(s * 9 + phase)
          + 0.025 * wind * Math.sin(TAU * cycles * u + phase + s * 4),
      ],
      width: 0.155, taper: () => 1, head: 1, tail: 0, close: closeRack,
    });
    fx.ribbon({
      name: 'rack', segments: 20, color: 'secondary', glow: 0,
      path: (s, u) => [halfSpan * (2 * s - 1) * 0.92, FLOOR + 0.22 + 0.01 * wind * Math.sin(TAU * cycles * u + phase + s * 3)],
      width: 0.11, taper: () => 1, head: 1, tail: 0, close: closeRack,
    });

    // Passing gusts show in the air even when the game provides its own hides.
    for (let j = 0; j < 3; j++) {
      const lane = j === 0 ? 0.62 : j === 1 ? 0.06 : -0.62;
      fx.ribbon({
        name: 'breeze', segments: 36, color: ['secondary', 'primary', 'accent'], glow: 0.16,
        path: (s, u) => {
          const a = TAU * cycles * u + phase + j * 2.6;
          const x = halfSpan * ((s - 0.5) * 0.96 + 0.4 * wind * Math.sin(a + 1.1 * s));
          return [x, lane + 0.42 * Math.sin(TAU * 0.62 * s - a + j * 1.9) + 0.1 * Math.sin(2 * a + j)];
        },
        width: (u) => (0.075 + billow * 0.3) * (0.72 + 0.28 * Math.sin(TAU * u + j * 2.6 + phase)),
        taper: (s) => Math.sin(Math.PI * s),
        head: 1, tail: 0, close: closeWind,
      });
    }

    for (let i = 0; i < n; i++) {
      const x = n > 1 ? reach * (i - (n - 1) * 0.5) * 2 / (n - 1) : 0;
      const tall = drop * (i % 2 === 0 ? 1 : 0.83) * fx.rand.range(0.92, 1.05);
      const H = tall / HIDE_LEN;
      const W = 1.38 * H * bulk * Math.min(1, 3 / n) * fx.rand.range(0.94, 1.05);
      const lag = phase - x * 0.2 + fx.rand.range(0, 0.16);
      const beat = (u: number) => TAU * cycles * u + lag;
      const amp = wind * sway * (0.9 + fx.rand.range(0, 0.12));
      const pattern = fx.rand.next();
      const flare = fx.rand.range(0.93, 1.07);
      const hang = RAIL - HIDE_TOP * H;
      const yBottom = RAIL - 1.68 * H;

      fx.shape(hangingHide, {
        name: 'hides',
        pos: [x, hang],
        size: [W, H],
        close: closeHide,
        color: dyes[i % 3]!,
        color2: dyes[(i + 1) % 3]!,
        color3: 'core',
        glow: 0,
        p: {
          lean: (u) => amp * (0.74 * Math.sin(beat(u)) + 0.26 * Math.sin(2 * beat(u) + 0.7)),
          wave: (u) => wind * billow * 1.5 * (Math.sin(2 * beat(u) + 0.9) + 0.45 * Math.cos(3 * beat(u))),
          flare,
          fur: fringe,
          pattern,
        },
      });

      // Ropes lash each hide's shoulders to the crossbar.
      for (let side = -1; side <= 1; side += 2) {
        const tx = x + side * 0.25 * W;
        const ty = hang + 0.47 * H;
        fx.ribbon({
          name: 'ties', segments: 3, color: dyes[(i + 2) % 3]!, glow: 0,
          path: (s, u) => [
            tx + side * 0.03 * W * s + 0.02 * W * wind * sway * Math.sin(beat(u)) * s,
            RAIL + 0.1 - (RAIL + 0.1 - ty) * s,
          ],
          width: 0.08, taper: () => 1, head: 1, tail: 0, close: closeTie,
        });
      }

      fx.sprites({
        name: 'fur', sprite: 'mote', rate: (shed * fx.intensity) / n, life: [0.7, 1],
        from: { shape: 'line', from: [x - 0.42 * W, yBottom], to: [x + 0.4 * W, yBottom + 0.16 * H] },
        dir: 0.16, spread: 0.42, speed: [0.35 + 0.5 * wind, 0.8 + 1.9 * wind],
        gravity: 0.85, drag: 0.85, size: [0.06, 0.105], aspect: [1.5, 2.8], rot: 'velocity',
        color: ['core', 'primary', 'secondary'], glow: 0.2,
        sizeOver: keys([0, 0.35], [0.22, 1], [0.66, 0.8], [1, 0]),
        close: { size: keys([0, 1], [0.34, 0]) },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.92 });
  };
}

export default defineEffect({
  id: 'wind.hanging-hides',
  title: 'Hanging hides in a breeze',
  category: 'wind',
  use: 'Place at the middle of a drying rack in a camp or yard to show stretched animal hides swaying and shedding loose fur in a passing breeze.',
  find: {
    en: ['hanging hides swaying in breeze', 'pelts drying on a rack in the wind', 'stretched skins flapping in a breeze', 'animal hides hung to dry', 'fur shed on the wind'],
    zh: ['微风中摇摆的晾晒兽皮', '挂在木架上随风摆动的兽皮', '风吹晾晒的皮毛', '兽皮晾晒随风飘动'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 4, release: 0.62, attack: 0.2,
  extent: 3.65, extentMax: 4.25,
  kind: 'strips', objects: ['rack', 'ties', 'hides'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of hides hung on the drying rack.' },
    span: { default: 6.6, min: 5.6, max: 7.6, about: 'Distance between the two rack posts in effect units.' },
    drop: { default: 2.3, min: 1.7, max: 2.8, about: 'Hanging length of the longest hide from the crossbar to its tail.' },
    bulk: { default: 0.95, min: 0.72, max: 1.16, about: 'Breadth of each stretched pelt.' },
    sway: { default: 0.32, min: 0.1, max: 0.48, about: 'Sideways swing of the lower end of each hide.' },
    billow: { default: 0.32, min: 0.1, max: 0.56, about: 'Depth of the ripples and folds running through each pelt.' },
    fringe: { default: 0.55, min: 0.15, max: 1, about: 'Roughness of the fringed, furry outline.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Passing gusts across the rack per four-second loop.' },
    shed: { default: 30, min: 8, max: 70, about: 'Loose fur wisps shed from the hides per second.' },
  },
  variants: {
    curing: {
      about: 'Two broad long pelts hang low on a compact frame and stir slowly in a light draft.',
      colors: ['#b57a4c', '#5d3523', '#efd6a8'],
      params: { count: 2, span: 7, drop: 2.5, bulk: 1.06, sway: 0.16, billow: 0.22, gusts: 1, shed: 14, fringe: 0.45 },
    },
    squall: {
      about: 'Four narrow hides whip sharply in fast gusting wind and shed a storm of fluff.',
      colors: ['#9fb0ac', '#31494e', '#e6f1dd'], speed: 1.2,
      params: { count: 4, span: 7.5, drop: 1.9, bulk: 0.78, sway: 0.46, billow: 0.52, gusts: 4, shed: 66, fringe: 0.85 },
    },
    windOnly: {
      about: 'An empty drying frame left in a steady breeze with only gusts and drifting fluff.',
      colors: ['#d9a45f', '#6b4630', '#fff0c9'],
      params: { count: 2, span: 7.3, drop: 1.9, gusts: 3, shed: 58, sway: 0.2 },
      parts: { hides: { off: true }, ties: { off: true } },
    },
  },
  build: dryingYard(false),
  reduced: dryingYard(true),
});
