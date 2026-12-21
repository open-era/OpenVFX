import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { tileSolid } from '../../shapes/tile-tumble.ts';

type Controls = 'count' | 'run' | 'rise' | 'size' | 'thickness' | 'hop' | 'stagger' | 'mark';
const duration = 2.8;

function build(fx: Fx<Controls>) {
  const { count, run, rise, size, thickness, hop, stagger, mark } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const n = Math.min(4, Math.max(1, Math.round(count * Math.sqrt(fx.intensity))));
  const depth = 1.14;
  const beat = 0.46;
  const finish = keys([0, 1], [0.83, 1], [0.9, 0.8], [0.97, 0]);
  const stepSpan = run * 0.5 + 0.58 * depth + 0.065;
  const tileDepth = Math.min(size * 0.82, 0.91 / n);
  const tileSpan = Math.hypot(size, thickness) + tileDepth * 0.58 + 0.06;
  const startX = -1.5 * run;
  const fallRate = Math.sqrt(Math.max(0, fx.look.gravity));
  const wind = fx.look.wind;

  // Each centre is projected along the same oblique viewing ray as its box.
  for (let j = 0; j < 4; j++) {
    const x = startX + j * run;
    const y = (3 - j) * rise;
    fx.shape(tileSolid, {
      name: 'steps', pos: [x, y - rise * 0.5], size: u => stepSpan * finish(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { halfRun: run * 0.5 / stepSpan, halfRise: rise * 0.5 / stepSpan, halfDepth: depth / stepSpan, tread: 1 },
    });
  }

  for (let i = 0; i < n; i++) {
    const z = (n - 1 - 2 * i) * (1.04 / n) + fx.rand.range(-0.035, 0.035);
    const delay = 0.13 + stagger * i / Math.max(1, n - 1);
    const bias = fx.rand.range(-0.075, 0.075);
    const lift = hop * fx.rand.range(0.91, 1.09);
    const phase = (u: number) => Math.min(3, Math.max(0, (u * duration - delay) * fallRate / beat));
    const angle = (u: number) => {
      const p = phase(u);
      if (calm) return Math.PI * ease.smooth(clamp01(p / 3));
      const f = p % 1;
      return Math.PI * (Math.floor(p) + f + 0.055 * Math.sin(f * Math.PI * 2));
    };
    const xAt = (j: number) => startX + j * run + bias + 0.58 * z;
    const yAt = (j: number) => (3 - j) * rise + 0.56 * z;
    fx.shape(tileSolid, {
      name: 'tiles', size: u => tileSpan * finish(u),
      pos: u => {
        const p = phase(u);
        const j = Math.floor(p), f = p - j;
        const arc = 4 * f * (1 - f);
        const support = Math.abs(Math.sin(angle(u))) * size + Math.abs(Math.cos(angle(u))) * thickness;
        const x = xAt(p) + arc * Math.tanh(wind * 0.014) * run * 0.21;
        const y = yAt(j + f * f) + support + arc * lift * (calm ? 0.12 : 1);
        const k = finish(u);
        return [startX + p * run + k * (x - startX - p * run),
          (3 - p) * rise - rise * 0.5 + k * (y - (3 - p) * rise + rise * 0.5)];
      },
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { turn: angle, halfRun: size / tileSpan, halfDepth: tileDepth / tileSpan, halfRise: thickness / tileSpan, mark },
    });
    const impacts = Math.min(3, Math.floor((duration - delay - 0.26) * fallRate / beat));
    for (let j = 1; j <= impacts; j++) {
      const at = delay + j * beat / fallRate;
      const x = xAt(j), y = yAt(j);
      fx.sound('hit', { at, pitch: 1.5 - 0.11 * j + bias, volume: (j === 3 ? 0.26 : 0.16) / Math.sqrt(n) });
      fx.field({
        name: 'flecks', at, count: Math.ceil(5 * fx.intensity), sprite: 'shard',
        from3d: { shape: 'box', at: [x, y, z], w: size * 1.6, h: 0.04, d: tileDepth },
        life: [0.14, 0.25], dir: Math.PI / 2, spread: 2.8, speed: calm ? 0.65 : [1.2, 2.6], gravity: 12,
        size: [0.04, 0.075], sizeOver: u => 1 - u * u, spin: [-5, 5], color: ['core', 'accent'], glow: 0.24,
      });
      if (j === 3) {
        fx.shape(ring, {
          name: 'landing', at, dur: 0.26, space: 'ground', pos: [x, y],
          size: [u => size * (0.9 + ease.outCubic(u) * (calm ? 0.48 : 1.12)),
            u => size * (0.45 + ease.outCubic(u) * (calm ? 0.24 : 0.56))],
          color: 'accent', color2: 'core', alpha: u => 1 - u * u, glow: 0.18,
          p: { radius: 0.81, width: u => 0.13 * (1 - u), bloom: 0.1 },
        });
      }
    }
  }
}

export default defineEffect({
  id: 'ambient.tile-tumble', title: 'Tiles tumbling facedown down steps', category: 'ambient',
  use: 'Place at the foot of a stair flight to send marked tiles clacking down three drops and landing face down.',
  find: {
    en: ['tiles tumbling facedown down steps', 'flat tiles flipping down stairs', 'game pieces landing face down', 'ceramic tiles clattering downstairs'],
    zh: ['牌块翻滚下台阶后正面朝下', '瓷砖翻落楼梯', '骨牌沿阶梯翻面落地'],
  },
  events: ['hit.light'], timing: 'once', duration, center: [0, 1.13], extent: 3.16, extentMax: 3.65,
  kind: 'debris', objects: ['steps'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of tiles falling in separate lanes.' },
    run: { default: 1.18, min: 1.04, max: 1.42, about: 'Distance between tread centres.' },
    rise: { default: 0.72, min: 0.53, max: 0.88, about: 'Vertical drop at each step.' },
    size: { default: 0.4, min: 0.29, max: 0.44, about: 'Half length of the glazed tiles.' },
    thickness: { default: 0.084, min: 0.048, max: 0.14, about: 'Half thickness of the contrasting tile edge.' },
    hop: { default: 0.4, min: 0.2, max: 0.68, about: 'Extra clearance during a turn above the tread.' },
    stagger: { default: 0.52, min: 0.23, max: 0.67, about: 'Seconds between the first and last launch.' },
    mark: { default: 1, min: 0.61, max: 1.38, about: 'Size of the diamond stamped on each front.' },
  },
  variants: {
    ivoryPair: { about: 'Two chunky ivory pieces take slow high hops down dark stone stairs.', colors: ['#547595', '#182338', '#f6c876', '#fff3da'], speed: 0.8, params: { count: 2, thickness: 0.135, hop: 0.64, size: 0.44 } },
    slateRain: { about: 'Four thin blue slates skitter down steep steps in quick succession.', colors: ['#72638f', '#29253c', '#5adce4', '#d0f8ff'], speed: 1.24, params: { count: 4, size: 0.32, thickness: 0.052, stagger: 0.35, rise: 0.87 } },
    solo: { about: 'A single red tile turns over on a broad shallow flight.', colors: ['#ac8966', '#392d41', '#ed4233', '#fff0b1'], params: { count: 1, run: 1.4, rise: 0.54, mark: 1.35, size: 0.44 } },
  },
  build, reduced: build,
});
