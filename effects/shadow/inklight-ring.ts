import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { inkBrush, inkSpatter } from '../../shapes/inklight-ring.ts';

type Params = 'radius' | 'width' | 'tooth' | 'rim' | 'turns' | 'drops' | 'spread' | 'bead';

function build(fx: Fx<Params>): void {
  const { radius, width, tooth, rim, turns, drops, spread, bead } = fx.p as Record<Params, number>;
  const phase = TAU * fx.rand.next();
  const drift = TAU * fx.rand.next();
  const spin = fx.reduced ? 0 : Math.round(turns);
  const turn = (u: number) => phase + TAU * spin * u;
  const flow = (u: number) => drift + (fx.reduced ? 0 : TAU * u);
  const size = radius / 0.655;
  const weight = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.15, 0.95], [0.57, 0.21], [0.76, 0]) };
  // 3D-first: the halo is three inked rings standing in intersecting planes around the target
  // and breathing through depth as they spin: the luminous rim ring faces the front, the dark
  // wash ring leans out to the three-quarter side (so the 45 degree view looks through it) and
  // the droplet ring tilts over the top, letting its beads orbit in depth. Flat 2D hosts
  // project every ring at z = 0 and ignore facing, so the 2D sheet keeps the exact drawing.
  const sway = fx.reduced ? 0.35 : 1;
  const tilt = (z: number, amp: number, shift: number) => (u: number): Vec3 =>
    [0, 0, z + amp * sway * Math.sin(TAU * u + phase + shift)];
  const stroke = { turn, flow, width: width * (0.76 + 0.24 * weight), tooth,
    lip: rim * (0.83 + 0.17 * weight) * (fx.look.theme.pixel > 0 ? 1.18 : 1) };

  fx.shape(inkBrush, {
    name: 'wash', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...stroke, depth: fx.recoloured('wash') ? 1 : 0.095 }, close,
    pos: tilt(-0.28, 0.10, 0), facing: [0.86, 0.08, 0.50],
  });
  fx.shape(inkBrush, {
    name: 'rim', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.66,
    p: { ...stroke, edgePass: 1 }, close,
    pos: tilt(0.05, 0.12, 2.1), facing: 'upright',
  });
  fx.shape(inkSpatter, {
    name: 'droplets', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.18,
    p: { turn, flow, count: Math.max(2, Math.round(drops * fx.intensity)), spread, bead },
    close: { ...close, p: { bead: keys([0, 1], [0.31, 0]) } },
    pos: tilt(0.30, 0.10, 4.2), facing: [0.12, 0.86, 0.50],
  });
  fx.sound('portal', { loop: true, volume: 0.24, pitch: 0.76 });
  fx.sound('whoosh', { when: 'stop', volume: 0.28, pitch: 0.86 });
}

export default defineEffect({
  id: 'shadow.inklight-ring', title: 'Rotating ring of inky light', category: 'shadow',
  use: 'Centre this spinning brushstroke on a cursed target to frame it in wet ink edged with light.',
  find: {
    en: ['rotating ring of inky light', 'spinning ink halo', 'luminous black brush circle', 'shadow ring with glowing edges'],
    zh: ['旋转墨光环', '发光墨圈', '水墨光环', '暗影光圈'],
  },
  events: ['debuff.curse', 'ui.target'], timing: 'loop', duration: 3, release: 0.48,
  extent: 1.85, extentMax: 2.6, kind: 'orbit', objects: [], elemental: true,
  params: {
    radius: { default: 1.2, min: 0.75, max: 1.7, about: 'Radius to the centre of the brush stroke.' },
    width: { default: 0.105, min: 0.065, max: 0.14, about: 'Half-width of the pools of ink relative to the drawing.' },
    tooth: { default: 1, min: 0.2, max: 1.5, about: 'Roughness left by the split bristles.' },
    rim: { default: 0.021, min: 0.012, max: 0.033, about: 'Thickness of the luminous edges.' },
    turns: { default: 1, min: -2, max: 2, about: 'Whole turns in three seconds, negative for clockwise and zero for drifting pigment alone.' },
    drops: { default: 13, min: 5, max: 21, about: 'Number of orbiting ink spatters.' },
    spread: { default: 0.205, min: 0.15, max: 0.24, about: 'Distance of the spatters from the brush path.' },
    bead: { default: 0.032, min: 0.02, max: 0.044, about: 'Size of the scattered beads of ink.' },
  },
  variants: {
    dryBrush: { about: 'A narrow, ragged stroke for a subtle target mark.', params: { width: 0.066, tooth: 1.5, drops: 6, rim: 0.014 }, speed: 0.68 },
    whirlpool: { about: 'A broad clockwise swirl with a spray of bright ink for a gathering curse.', params: { turns: -2, drops: 21, width: 0.14, bead: 0.042 }, colors: ['#5635ce', '#130e39', '#78e4ff'] },
    redSeal: { about: 'A small ring of lacquer traced in hot gold for marking a priority target.', params: { radius: 0.8, rim: 0.031, tooth: 0.35 }, colors: ['#ee3821', '#380b25', '#ffbc4b'], parts: { droplets: { off: true } } },
  },
  build,
  reduced: build,
});
