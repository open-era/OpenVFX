import { defineEffect, fade, keys, ramp, ease, type Fx } from '../../core/index.ts';
import { liftingVeil } from '../../shapes/leaf-fog-reveal.ts';
import { strandWeb } from '../../shapes/fog-web-threads.ts';

type Controls = 'reach' | 'spokes' | 'rings' | 'thickness' | 'sag' | 'clearTime' | 'fogSpread' | 'wisps' | 'drift';

function unveil(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const move = calm ? 0.35 : 1;
  const bank = p.reach * 1.55 * k;
  const thin = keys([0, 0.9], [0.25, 0.7], [0.55, 0.36], [0.85, 0.08], [1, 0]);
  const veil = keys([0, 0], [0.1, 0.85], [0.35, 0.72], [0.7, 0.3], [1, 0]);
  const grow = keys([0, 0], [0.2, 0.05], [0.65, 0.85], [1, 1]);

  // The web sits under the mist, so it shows only where the fog has worn thin.
  fx.shape(strandWeb, {
    name: 'web', at: 0.15, dur: p.clearTime * 1.12, size: p.reach * k,
    pos: [0, 0.05 * k], alpha: flat ? 1 : fade(0.12, 0.2), glow: 0,
    color: 'core', color2: 'secondary', color3: 'accent',
    p: { reveal: u => grow(u), spokes: p.spokes, rings: p.rings, sag: p.sag, thick: p.thickness,
      wobble: u => move * Math.sin(u * 9) },
  });

  // A back bank, wide and pale, that wears away from the middle.
  fx.shape(liftingVeil, {
    name: 'haze', dur: p.clearTime * 1.2, size: [bank * p.fogSpread, bank * 0.8 * p.fogSpread],
    pos: u => [p.drift * move * 0.3 * Math.sin(3 * u) * k, 0.05 * k + 0.2 * move * u * k],
    alpha: veil, glow: 0, color: 'secondary', color2: 'accent', color3: 'core',
    p: { curl: 0.9, phase: u => -move * u * 1.1, fullness: u => (flat ? 0.95 : 1) * (0.5 + 0.5 * thin(u)) },
  });

  // Two front banks slide apart and thin out, letting the threads through.
  for (const side of [-1, 1]) {
    fx.shape(liftingVeil, {
      name: 'fog', dur: p.clearTime * (side > 0 ? 1 : 0.88),
      pos: u => [side * p.drift * k * (0.1 + 0.5 * move * ramp(0, 1, ease.outCubic)(u)), (side > 0 ? 0.12 : -0.18) * k],
      size: [u => bank * 0.76 * p.fogSpread * (0.5 + 0.5 * thin(u)), u => bank * 0.62 * p.fogSpread * (0.5 + 0.5 * thin(u))],
      color: side > 0 ? 'primary' : 'secondary', color2: 'core', color3: 'core', glow: 0,
      alpha: veil,
      p: { curl: 1.1, phase: u => move * side * u * 1.8, fullness: 1 },
    });
  }

  // Beads of dew hang on the threads and glint as the mist goes.
  fx.sprites({
    name: 'dew', sprite: 'glow', at: p.clearTime * 0.3, count: 3 + p.wisps * 0.5 * fx.intensity, emit: p.clearTime * 0.5,
    from: { shape: 'disc', r: 0.8 * p.reach * k },
    life: [0.5, 0.9], size: [0.04, 0.08], sizeOver: keys([0, 0.2], [0.4, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8, alpha: 0.9, alphaOver: fade(0.2, 0.5),
  });

  fx.sprites({
    name: 'wisps', sprite: 'puff', at: 0.1, count: p.wisps * fx.intensity, emit: p.clearTime * 0.45,
    from: { shape: 'line', from: [-0.55 * bank, -0.3 * k], to: [0.55 * bank, 0.1 * k] },
    life: [0.9, 1.5], gravity: -0.6 * move * k, size: [0.08 * bank, 0.16 * bank],
    sizeOver: keys([0, 0.4], [0.4, 1], [1, 0.1]), rot: [-0.3, 0.3], aspect: [1.3, 2],
    color: ['primary', 'core', 'secondary'], glow: 0, alpha: flat ? 0.6 : 0.45, alphaOver: fade(0.19, 0.58),
  });
  fx.sound('whoosh', { volume: 0.2, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.fog-web-threads', title: 'Thinning fog revealing web threads', category: 'ambient',
  use: 'Play over a corner, doorway or tree gap when mist thins away and uncovers a spider web strung beneath it.',
  find: {
    en: ['thinning fog revealing web threads', 'mist clears to show a spider web', 'fog lifting off cobweb strands', 'web emerging from haze'],
    zh: ['薄雾散去显出蛛丝', '雾气变淡露出蜘蛛网', '雾中浮现的蛛网'],
  },
  events: ['spawn'], timing: 'once', duration: 3.4, extent: 2.2, extentMax: 3.5,
  center: [0, 0.1], kind: 'fog', objects: ['web'],
  params: {
    reach: { default: 1.6, min: 1.1, max: 2.1, about: 'Half span of the web and of the mist over it.' },
    spokes: { default: 9, min: 5, max: 14, about: 'Number of straight threads running out from the hub.' },
    rings: { default: 5, min: 3, max: 8, about: 'How many turns the spiral thread makes around the hub.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Width of the threads.' },
    sag: { default: 1, min: 0, max: 1.8, about: 'How far the spiral thread droops between spokes (0 for straight).' },
    clearTime: { default: 2.4, min: 1.4, max: 3, about: 'Seconds the fog takes to thin away.' },
    fogSpread: { default: 1, min: 0.7, max: 1.25, about: 'Breadth of the fog banks.' },
    wisps: { default: 14, min: 4, max: 30, about: 'Number of loose mist wisps peeling off.' },
    drift: { default: 1, min: 0.3, max: 1.4, about: 'How far the fog banks slide apart.' },
  },
  variants: {
    swallowedNest: {
      about: 'Two banks of cool mist roll inward until they hide a dense nest of pale silk.',
      reverse: true,
      colors: ['#97b6bf', '#566e80', '#8fabbc', '#edf4f6'],
      parts: { web: { speed: 0.88 } },
      params: { reach: 1.45, spokes: 12, rings: 6, thickness: 1.45, sag: 1.5,
        clearTime: 3, fogSpread: 1.2, wisps: 24, drift: 0.93 },
    },
    thinFog: {
      about: 'Only a pale fog bank that slowly thins out, with no web showing.',
      colors: ['#c9d3da', '#8e9ba6', '#e6ecef', '#ffffff'],
      parts: { web: { off: true }, dew: { off: true } },
      params: { clearTime: 2.9, wisps: 8 },
    },
    dewyWeb: {
      about: 'Dense beaded web in blue dawn mist, many fine threads.',
      colors: ['#7fb8e8', '#3d6fa0', '#c7ecff', '#f4fbff'],
      params: { spokes: 13, rings: 7, thickness: 0.6, reach: 1.9, wisps: 24 }, speed: 1.15,
    },
    hauntedWeb: {
      about: 'Violet green fog slides off a thick, sagging old web.',
      colors: ['#a574e8', '#4a2a7a', '#8cf2a0', '#e7ffe9'],
      params: { spokes: 6, rings: 4, thickness: 1.8, sag: 1.6, drift: 1.3, fogSpread: 1.2 },
    },
  },
  build(fx) { unveil(fx, false); },
  reduced(fx) { unveil(fx, true); },
});
