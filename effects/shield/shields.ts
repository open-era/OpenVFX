import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { hexField } from '../../shapes/shield-hexfield.ts';

type Param = 'cell' | 'pulse' | 'waves' | 'glow' | 'width' | 'radius' | 'height' | 'band' | 'grid' | 'motes';

/** One period: 2 s is a whole number of drawings in both stepped themes, so the loop closes exactly. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;

/**
 * A honeycomb barrier panel that a slow wave of light runs through from its middle outward. `calm` is the
 * reduced-motion version: one slow wave, no source flare and no motes.
 */
function field(fx: Fx<Param>, calm: boolean): void {
  const rx = fx.p.radius;
  const ry = fx.p.height;
  const cell = fx.p.cell;
  const k = Math.sqrt(fx.intensity);
  const hw = rx + cell * 1.2;
  const hh = ry + cell * 1.2;
  const waves = calm ? 1 : Math.round(fx.p.waves);
  // How far a front travels in one period: speed times the period, so a faster pulse crosses the panel and rests.
  const reach = fx.p.pulse * PERIOD;
  const chunk = Math.sqrt(fx.look.chunk);

  // The panel closes by shrinking shut over the release: solid to the end, so flat styles show no ghost.
  const closing = { size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.9)) };
  const common = {
    hw, hh, rx, ry, cell, width: fx.p.width * chunk, waves, reach, band: fx.p.band, grid: fx.p.grid, glow: fx.p.glow,
  };
  // The lit cells' wash under, then the outlines over it: so a game can colour the bodies and the lines apart.
  fx.shape(hexField, {
    name: 'cells', dur: PERIOD, size: [hw, hh], color: 'core', color2: 'accent', color3: 'secondary', glow: 0.7, close: closing,
    p: { ...common, show: 2 },
  });
  fx.shape(hexField, {
    name: 'lattice', dur: PERIOD, size: [hw, hh], color: 'core', color2: 'primary', color3: 'secondary', glow: 0.9, close: closing,
    p: { ...common, show: 1 },
  });

  // Where each front starts: a flare in the middle that swells as a wave leaves it and dies down before the next.
  const source = (u: number): number => {
    let m = 0;
    for (let i = 0; i < waves; i += 1) {
      const fu = (u + i / waves) % 1;
      const rise = Math.min(1, fu / 0.08);
      const fallOff = 1 - Math.min(1, Math.max(0, (fu - 0.08) / 0.32));
      m = Math.max(m, rise * fallOff);
    }
    return m;
  };
  const flare = 0.45 + 0.35 * Math.min(1.5, cell / 0.5);
  if (!calm) {
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'source', dur: PERIOD, size: flare * k, color: 'accent', color2: 'primary', alpha: (u) => 0.85 * source(u), glow: 1, p: { power: 1.5 },
        close: { size: closing.size },
      });
    } else {
      fx.shape(disc, {
        name: 'source', dur: PERIOD, size: (u) => flare * 0.5 * k * (0.4 + 0.6 * source(u)), color: 'accent', color2: 'core', alpha: 1, glow: 0.6,
        p: { radius: 0.8, bloom: 0 }, close: { size: closing.size },
      });
    }
  }

  // Slow motes drifting up off the panel. Their longest life is half the period, so the stream closes.
  if (!calm) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [0.5, 1], from: { shape: 'box', w: rx * 1.6, h: ry * 1.6 },
      dir: Math.PI / 2, spread: 1, speed: [0.2, 0.7], drag: 1, gravity: -0.3, size: [0.06, 0.11], sizeOver: keys([0, 0.3], [0.25, 1], [0.8, 0.8], [1, 0.1]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.light({ name: 'light', dur: PERIOD, color: 'primary', intensity: (u) => 0.7 + 0.5 * source(u), radius: 2.5 + rx, pos: [0, 0] });
  fx.sound('shield', { loop: true, volume: 0.4 });
}

export default defineEffect({
  id: 'shield.shields',
  title: 'Hex barrier',
  category: 'shield',
  kind: 'wave',
  objects: [],
  use: 'An energy barrier made of hexagon cells: a force-field wall, a gate or a forcefield panel that stays up while it protects. Place it where the barrier stands; stop it when the barrier drops.',
  find: {
    en: ['hex shield', 'hexagon barrier', 'force field', 'honeycomb', 'energy wall', 'barrier', 'forcefield panel', 'hex lattice', 'shield wave'],
    zh: ['六边形护盾', '蜂巢屏障', '力场', '能量墙', '护盾', '屏障'],
  },
  events: ['shield.on'],
  source: 'shields/hex-lattice-pulse',
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.9,
  // At the widest panel with the biggest cells the quad reaches 3.5 + 1.2 units.
  extentMax: 4.7,
  params: {
    cell: { default: 0.5, min: 0.25, max: 1, about: 'Size of one hexagon, flat side to flat side, in units: 0.25 a fine mesh, 1 big cells.' },
    pulse: { default: 1.3, min: 0.9, max: 3, about: 'How fast the wave of light runs out from the middle, in units a second; fast waves cross the panel and rest.' },
    waves: { default: 1, min: 1, max: 3, about: 'How many waves are on the panel at once. Rounded to a whole number.' },
    glow: { default: 1, min: 0, max: 2, about: 'Glow hugging the outline of lit cells in soft styles; 0 for none.' },
    width: { default: 0.035, min: 0.02, max: 0.08, about: 'Thickness of the cell outlines in units; they swell as the wave passes.' },
    radius: { default: 2.2, min: 1.2, max: 3.5, about: 'Half the width of the panel, in units.' },
    height: { default: 1.5, min: 0.8, max: 2.6, about: 'Half the height of the panel, in units.' },
    band: { default: 0.45, min: 0.25, max: 1, about: 'Thickness of the wave of light, in units: wide waves light several rings of cells.' },
    grid: { default: 0.3, min: 0.1, max: 0.7, about: 'How bright the faint grid is between waves, in soft styles.' },
    motes: { default: 8, min: 0, max: 30, about: 'Motes drifting up from the panel each second; 0 for none.' },
  },
  variants: {
    hive: {
      about: 'A large amber honeycomb of tiny cells with two waves running at once.',
      colors: ['#ffb02e', '#ff6a1a', '#fff0b0'],
      params: { cell: 0.3, radius: 3.2, height: 2.2, waves: 2, width: 0.025, band: 0.35 },
    },
    heavy: {
      about: 'A thick armoured barrier: big cells, heavy outlines and one slow, wide wave.',
      params: { cell: 0.9, width: 0.07, pulse: 1, band: 0.9, waves: 1, grid: 0.55, radius: 2.4 },
    },
    ripple: {
      about: 'A restless green field: three quick waves with a strong glow and plenty of motes.',
      colors: ['#5cff9a', '#1fb86a', '#d8ffe6'],
      params: { waves: 3, pulse: 2.6, glow: 1.8, motes: 24, band: 0.3 },
    },
    hexSelection: {
      about: 'A compact cluster of cyan hexes pulses around a selected tile.',
      colors: ['#28deff', '#1689be', '#51ffd5'],
      params: { cell: 0.94, radius: 1.3, height: 1.3, width: 0.04, grid: 0.7, glow: 0.85, band: 0.59, pulse: 0.9, waves: 2, motes: 0 },
      parts: { source: { off: true }, light: { off: true } },
    },
    dormant: {
      about: 'A barrier at rest: a faint cold grid with a narrow wave and no motes.',
      colors: ['#7aa8ff', '#3a5fd0', '#dbe6ff'],
      params: { glow: 0.2, grid: 0.15, band: 0.25, motes: 0, width: 0.025, pulse: 0.9 },
    },
    shieldBar: {
      about: 'A wide, low bar of glowing hex cells that fast bright waves rebuild from the middle out.',
      colors: ['#4dffd9', '#1a8cff', '#e6fffb'],
      params: { cell: 0.34, radius: 3.5, height: 0.8, width: 0.04, pulse: 3, waves: 2, band: 0.34, glow: 1.9, grid: 0.65, motes: 0 },
    },
  },
  build(fx) {
    field(fx, false);
  },
  reduced(fx) {
    field(fx, true);
  },
});
