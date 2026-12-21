import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dockCorridor, dockRails, dockRib, driftHull } from '../../shapes/cosmic-space-trading.ts';

type Param = 'spacing' | 'taper' | 'approach' | 'drift' | 'width' | 'streaks' | 'beats' | 'lampSize';

/** One slow round: the ship drifts to one wall and back, then to the other and back. 4 s is a whole number of drawings at 12 and 15 fps. */
const PERIOD = 4;
const RELEASE = 0.6;
/** The lamps' share of a quad half-width at their furthest drift; the shape draws the same walls. */
const LEAN = 0.15;
/** Depth toward the viewer, in effect units, of the nearest rib, the rails, the port mouth and the ship's hull. */
const Z_NEAR = 0.85;
const Z_RAIL = -0.2;
const Z_MOUTH = -1.25;
const Z_HULL = 1.15;

const fract = (x: number): number => x - Math.floor(x);

function corridor(fx: Fx<Param>, calm: boolean): void {
  const W = fx.p.width;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const pix = fx.look.theme.pixel > 0;
  // Lamps in a row: wider spacing, fewer lamps. Whole lamp spacings flown per round: the loop closes.
  const lamps = Math.max(3, Math.min(8, Math.round(5 / fx.p.spacing)));
  const approach = calm ? 1 : Math.round(fx.p.approach);
  const far = 0.6 - 0.48 * fx.p.taper;
  const beats = Math.round(fx.p.beats);
  const lean = (u: number): number => fx.p.drift * Math.sin(TAU * u);
  const alert = (u: number): number => clamp01((Math.abs(lean(u)) - 0.2) / 0.4);
  const size: [number, number] = [W, 0.75 * W];
  const shrink = { size: keys([0, 1], [1, 0]) };
  const base = {
    count: lamps, far, shift: (u: number) => approach * u, lean, alert, beat: (u: number) => beats * u,
    lampSize: fx.p.lampSize * (1 + 0.15 * (chunk - 1)), line: Math.sqrt(chunk),
  };
  // The rib layer carries the four lamps too, so its shader combines the two original layers' pictures with their
  // exact additive shares, computed the way the layer builder works them out.
  const addOf = (share: number): number => fx.look.blend === undefined ? clamp01(share) * fx.look.glow : fx.look.blend === 'add' ? 1 : 0;
  const addRib = addOf(0.5);
  const addLamp = addOf(1);
  const core = fx.look.rgb.core;
  const zOf = (kk: number): number => Z_MOUTH + (Z_NEAR - Z_MOUTH) * kk;

  if (soft) {
    fx.shape(glow, {
      name: 'mouth', pos: [0, 0, Z_MOUTH - 0.02], facing: 'upright',
      size: [0.9 * W, 0.7 * W], color: 'secondary', color2: 'core', glow: 1,
      alpha: (u) => 0.12 + 0.1 * (1 - Math.abs(lean(u))) * (fx.p.drift > 0 ? 1 : 0.6), p: { power: 2 },
      close: { size: keys([0, 1], [1, 0.5]), alpha: keys([0, 1], [1, 0]) },
    });
  }

  // The four corridor rails, one upright card standing in the middle of the tunnel.
  fx.shape(dockRails, {
    name: 'ribs', pos: [0, 0, Z_RAIL], facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
    p: { far, lean, line: base.line }, close: shrink,
  });
  // The lit port mouth at the far end of the corridor.
  fx.shape(dockCorridor, {
    name: 'mouth', pos: [0, 0, Z_MOUTH], facing: 'upright', size, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.9,
    p: { ...base, lamps: 0, ribs: 0, mouth: 1 }, close: shrink,
  });
  // One upright rib frame with its four lamps per depth: the nearer it is (kk toward 1), the closer to the viewer.
  // The first rib is drawn before the hull and the rest after the streaks, so the streak layer keeps the seed index
  // it had when the whole corridor was three shape layers.
  const rib = (i: number): void => {
    const kk = (u: number): number => fract((i + approach * u) / lamps);
    fx.shape(dockRib, {
      name: 'lamps',
      pos: (u: number): [number, number, number] => [0, 0, zOf(kk(u))],
      facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        count: lamps, shift: base.shift, far, fi: i, line: base.line, lampSize: base.lampSize,
        lean, alert, beat: base.beat, addRib, addLamp,
        coreR: core[0], coreG: core[1], coreB: core[2],
      },
      close: shrink,
    });
  };
  rib(0);

  // The ship's own hull, drifting across the bottom of the picture in front of the corridor.
  fx.shape(driftHull, {
    name: 'hull', pos: (u: number): [number, number, number] => [lean(u) * LEAN * 0.9 * W, -0.45 * W, Z_HULL],
    facing: 'upright', size: 0.13 * W, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.6,
    p: { alert }, close: shrink,
  });

  if (!calm && fx.p.streaks >= 1) {
    fx.sprites({
      name: 'streaks', sprite: 'spark', rate: fx.p.streaks * n, life: [0.5, 1], from: { shape: 'ring', r: far * 0.7 * W },
      speed: [0.5 * W, 1 * W], size: [0.05, 0.08], aspect: [3, 5], sizeOver: keys([0, 0.5], [1, 1.2]),
      alphaOver: pix ? undefined : fade(0.25, 0.3), color: ['core', 'primary', 'accent'], glow: 1, close: shrink,
      // Add depth to each streak without touching its planar motion: sparks flow out of the port toward the viewer.
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u + 0.5 * p.u,
    });
  }
  for (let i = 1; i < lamps; i += 1) rib(i);

  fx.light({ name: 'light', color: 'primary', radius: 2.5 * W, intensity: (u) => 0.6 + 0.8 * alert(u) });
  fx.sound('portal', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'cosmic.space-trading',
  title: 'Docking corridor',
  category: 'cosmic',
  use: 'A ship flies down a docking corridor toward the port: rows of lamps stream past and flicker amber on the side the ship drifts toward. Play it behind the cockpit or the ship and stop it when docked.',
  find: {
    en: ['docking corridor', 'space dock', 'docking approach', 'hangar lights', 'landing lights', 'tunnel flight', 'warning lights', 'space station', 'flight sim', 'corridor lamps'],
    zh: ['对接走廊', '太空港', '进港灯光', '机库灯', '警示灯', '太空站走廊'],
  },
  events: ['objective', 'portal.open'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  source: 'space-trading/corridor-of-pale-lamps',
  extent: 2,
  extentMax: 3.4,
  params: {
    spacing: { default: 1, min: 0.6, max: 1.8, about: 'Gap between lamps in a row: small packs more lamps in, large leaves them far apart.' },
    taper: { default: 0.6, min: 0.1, max: 0.9, about: 'How sharply the corridor narrows toward the port mouth: low is a wide tunnel, high a long thin one.' },
    approach: { default: 4, min: 2, max: 8, about: 'Lamp spacings flown in each four-second round: how fast the lamps rush past. Rounded to a whole number.' },
    drift: { default: 0.8, min: 0, max: 1.2, about: 'How far the ship wanders toward each wall; the lamps on that side flicker amber. 0 for none.' },
    width: { default: 1.5, min: 0.9, max: 2.2, about: 'Half the width of the corridor picture, in units.' },
    streaks: { default: 10, min: 0, max: 30, about: 'Streaks of light rushing out of the port mouth each second; 0 for none.' },
    beats: { default: 5, min: 2, max: 8, about: 'How many times the warning flickers over in each round. Rounded to a whole number.' },
    lampSize: { default: 1, min: 0.6, max: 2, about: 'Size of each lamp, as a share of the usual size.' },
  },
  variants: {
    hangar: {
      about: 'A cold white hangar approach: dense, steady lamps down a wide bright corridor, with a gentle drift.',
      colors: { primary: '#9fd4ff', secondary: '#2a4f7a', accent: '#ffcf5c', core: '#f2faff' }, params: { spacing: 0.7, taper: 0.4, drift: 0.4 },
    },
    redAlert: {
      about: 'A red alarm: a long narrow corridor, fast lamps and a frantic flicker as the ship veers wall to wall.',
      colors: ['#ff4d3a', '#7a0f1a', '#ffb000', '#fff0e0'], params: { taper: 0.85, approach: 7, drift: 1.2, beats: 8 },
    },
    derelict: {
      about: 'A dead station: a few dim, widely spaced lamps drifting slowly, with no streaks.',
      colors: ['#7f8c8d', '#2c3e50', '#e0b050', '#d9e2e3'], params: { spacing: 1.8, approach: 2, streaks: 0, lampSize: 0.7 }, brightness: 0.8,
    },
    rush: {
      about: 'A fast run: the lamps blur past and a storm of streaks fires out of the port mouth.',
      params: { approach: 8, streaks: 30, taper: 0.8, spacing: 0.8 },
    },
  },
  build(fx) {
    corridor(fx, false);
  },
  reduced(fx) {
    corridor(fx, true);
  },
});
