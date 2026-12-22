import { defineEffect, fall, keys } from '../../core/index.ts';
import { clearingRow } from '../../shapes/clearing-row.ts';

type RowBuilder = Parameters<typeof defineEffect>[0]['build'];

function clearRow(fx: Parameters<RowBuilder>[0], calm: boolean) {
  const { width, columns, gap, grain, delay, sweep, scatter, chips } = fx.p as Record<'width' | 'columns' | 'gap' | 'grain' | 'delay' | 'sweep' | 'scatter' | 'chips', number>;
  const cells = Math.round(columns);
  const span = width * 0.5;
  const pitch = width / cells;
  const life = delay + sweep;
  const pulse = calm ? keys([0, 0], [0.36, 0.58], [0.72, 0], [1, 0])
    : keys([0, 0], [0.09 / life, 1], [0.19 / life, 0], [(delay - 0.09) / life, 0],
      [delay / life, 1], [(delay + 0.11) / life, 0], [1, 0]);
  const front = (u: number) => (u * life - delay) / sweep * 1.8 - 0.16;
  const tile = { cells, gap, grain: Math.round(grain), front };
  fx.shape(clearingRow, {
    name: 'tiles', size: span / 0.96, dur: life, facing: 'upright', pos: [0, 0, -0.02],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: tile,
  });
  fx.shape(clearingRow, {
    name: 'blink', size: span / 0.96, dur: life, facing: 'upright', pos: u => [0, 0, 0.04 + 0.1 * pulse(u)],
    color: 'core', color2: 'accent',
    glow: 0.4, p: { ...tile, pulse, overlay: 1 },
  });

  // A pair of rails brackets the winning line. Their inner ends follow the last intact tiles.
  const railWidth = fx.look.theme.pixel > 0 ? 0.16 : 0.09;
  for (const side of [-1, 1]) {
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'rails', dur: life,
        path: (s, u) => [side * span * s, sign * pitch * (0.6 + (calm ? 0 : 0.1 * pulse(u))), 0.12 + 0.08 * pulse(u)],
        tail: u => Math.max(0, Math.min(1, front(u) - 0.13)), head: 1,
        width: u => pitch * (railWidth + 0.105 * pulse(u)) * Math.max(0, 1 - Math.max(0, front(u) - 0.75) * 2),
        color: ['accent', 'primary', 'core'], glow: 0.45,
      });
    }
  }
  for (let i = 0; i < cells; i++) {
    const x = (i + 0.5) * pitch - span;
    const at = delay + sweep * (0.31 + Math.abs(x) / span) / 1.8;
    fx.sprites({
      name: 'chips', at, sprite: 'shard', from: { shape: 'point', at: [x, 0] },
      count: chips * fx.intensity, emit: 0.045, life: [0.16, 0.32],
      dir: Math.PI / 2, spread: Math.PI * 2, speed: [0.55 * scatter, scatter * (calm ? 0.65 : 1.6)],
      gravity: calm ? 0.6 : 3, drag: 2, size: [pitch * 0.13, pitch * 0.23], sizeOver: fall(0.32),
      depthOffset: p => (p.r[3] - 0.5) * 1.15 * (0.2 + 0.8 * p.u),
      color: ['core', 'accent', 'primary'], glow: 0.4,
    });
  }
  fx.sound('hit', { at: delay, pitch: 1.5, volume: 0.34 });
  fx.signal('cleared', life);
}

export default defineEffect({
  id: 'ui.blinking-line-clear',
  title: 'Blinking line clear',
  category: 'ui',
  use: 'Center on a completed puzzle row to blink twice and dissolve the blocks from the middle out.',
  find: {
    en: ['blinking line clear dissolve', 'completed row flash', 'puzzle block removal', 'tile row disappears', 'pixel line wipe'],
    zh: ['闪烁消行', '方块整行消除', '拼图行闪烁溶解', '从中间向两边消散'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.26, extent: 2.8, extentMax: 3.9,
  kind: 'wave', objects: ['tiles'],
  params: {
    width: { default: 4.6, min: 3.2, max: 6.4, about: 'Full span of the completed row in game units.' },
    columns: { default: 10, min: 5, max: 12, about: 'Number of square blocks across the line.' },
    gap: { default: 0.07, min: 0.02, max: 0.24, about: 'Space between adjacent blocks as a fraction of their pitch.' },
    grain: { default: 4, min: 2, max: 7, about: 'Squares across each block in the dissolving mosaic.' },
    delay: { default: 0.46, min: 0.38, max: 0.54, about: 'Seconds from row completion to the second blink.' },
    sweep: { default: 0.41, min: 0.26, max: 0.48, about: 'Seconds for the dissolve to open out to the ends.' },
    scatter: { default: 1.65, min: 0.6, max: 2.4, about: 'Launch speed of the loose chips in units per second.' },
    chips: { default: 4, min: 2, max: 8, about: 'Number of loose chips released per block.' },
  },
  variants: {
    compact: { about: 'A quick six-block clear for a small puzzle tray.', params: { columns: 6, width: 3.2, sweep: 0.26, chips: 2 }, speed: 1.15 },
    jackpot: { about: 'A broad gold row breaks into a shower of bright chips for a high score.', colors: ['#ffad22', '#ae4224', '#fff181'], params: { width: 5.8, chips: 8, scatter: 2.4, grain: 3 } },
    frost: { about: 'A slow fine-grained icy dissolve without the framing rails.', colors: ['#56cbff', '#3053a8', '#8cfff2'], parts: { rails: { off: true } }, params: { delay: 0.54, sweep: 0.48, grain: 7, scatter: 0.7 } },
    lightWipe: { about: 'A bright white-cyan light front sweeps a wide, finely split row away in a clean wipe.', colors: ['#aef8ff', '#1fa4ff', '#ffffff'], glow: 2, saturation: 1.15, brightness: 1.1, params: { width: 6.0, columns: 12, gap: 0.02, grain: 2, delay: 0.46, sweep: 0.36, scatter: 0.6, chips: 2 } },
  },
  build(fx) { clearRow(fx, false); },
  reduced(fx) { clearRow(fx, true); },
});
