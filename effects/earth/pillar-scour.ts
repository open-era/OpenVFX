import { defineEffect } from '../../core/index.ts';
import { scouredStack } from '../../shapes/pillar-scour.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'earth.pillar-scour', title: 'Sand eroding a rock pillar', category: 'earth',
  use: 'Play at the foot of a stone pillar when blowing sand gradually carves a notch under the harder rock.',
  find: {
    en: ['sand eroding rock pillar base', 'windblown grit wearing away stone', 'sandblasted sandstone pedestal', 'wind erosion undercutting a hoodoo'],
    zh: ['风沙侵蚀石柱底部', '沙粒磨蚀岩石', '风蚀蘑菇岩', '砂岩柱底部逐渐变细'],
  },
  events: ['hit.heavy'], elemental: true, kind: 'debris', objects: ['pillar'],
  timing: 'once', duration: 4, extent: 2.25, extentMax: 2.75, center: [0, 1.22],
  params: {
    width: { default: 0.94, min: 0.66, max: 1.22, about: 'Half-width of the rock before abrasion.' },
    height: { default: 3, min: 2.25, max: 3.55, about: 'Height from the foot to the cap.' },
    cut: { default: 0.55, min: 0.21, max: 0.66, about: 'Depth worn into the windward face as a fraction of the width.' },
    seam: { default: 0.216, min: 0.17, max: 0.29, about: 'Height of the soft stone bed as a fraction of the pillar height.' },
    grains: { default: 510, min: 170, max: 950, about: 'Number of grains carried across the stone.' },
    radius: { default: 0.035, min: 0.021, max: 0.052, about: 'Radius of the largest windblown grains.' },
    speed: { default: 5.1, min: 4, max: 6.3, about: 'Speed of the sand crossing the pillar in units per second.' },
    chips: { default: 64, min: 24, max: 120, about: 'Number of larger flakes dislodged by the sand.' },
  },
  variants: {
    hoodoo: { about: 'A slender red desert spire wears down to a narrow stem.', colors: ['#d88a49', '#763e32', '#ffcb77', '#fff1c7'], params: { width: 0.76, height: 3.5, cut: 0.65, seam: 0.27 } },
    sandstorm: { about: 'A dense blast of coarse sand strips a broad, low outcrop.', params: { width: 1.21, height: 2.38, grains: 890, radius: 0.045, speed: 6.2, chips: 108 }, speed: 1.23 },
    weathering: { about: 'A slow trickle of fine grit leaves only a shallow groove in hard stone.', params: { grains: 230, radius: 0.026, speed: 4.1, chips: 30, cut: 0.26 }, speed: 0.72 },
  },
  build(fx) {
    const { width, height, cut, seam, grains, radius, speed, chips } = fx.p as Record<'width' | 'height' | 'cut' | 'seam' | 'grains' | 'radius' | 'speed' | 'chips', number>;
    const k = Math.sqrt(fx.intensity);
    const w = width * k, h = height * k, y = (seam - 0.025) * h;
    const phase = fx.rand.angle();
    const dur = 3.94;
    const scale = (u: number) => smooth(u / 0.059) * (1 - smooth((u - 0.858) / 0.136));
    const worn = (t: number) => cut * (0.33 * smooth((t - 0.36) / 0.92) + 0.4 * smooth((t - 1.11) / 1.06) + 0.27 * smooth((t - 2.09) / 0.98));
    const grain = radius * k / Math.sqrt(fx.look.chunk) * (fx.look.theme.pixel > 0 ? 0.74 : 1);
    const drift = speed * k * (fx.reduced ? 0.76 : 1);
    const travel = 3.82 / speed * (fx.reduced ? 1.25 : 1);

    fx.ribbon({
      name: 'footprint', space: 'ground', dur, segments: 20, color: 'secondary', glow: 0,
      path: (s, u) => [(2*s-1) * w * scale(u), 0.025 * w * Math.sin(7*s + phase) * scale(u)],
      width: u => 0.33 * w * scale(u), taper: s => Math.sqrt(Math.max(0, 4*s*(1-s))),
    });
    for (let i = 0; i < 7; i++) {
      const slip = Math.sin(fx.rand.angle());
      const bank = (i % 2 ? -1 : 1) * (0.55 + i * 0.1);
      fx.ribbon({
        name: 'drifts', space: 'ground', dur, segments: 12, glow: 0,
        path: (s, u) => [w * (bank + (s-0.5) * (0.82 + 0.26*slip) + 0.16*worn(u*dur)) * scale(u),
          w * (0.21*slip + 0.065*Math.sin(s*4 + i) - 0.1) * scale(u)],
        width: u => w * (0.065 + 0.12*worn(u*dur)) * scale(u), taper: s => Math.sin(s*Math.PI),
        color: ['secondary', 'primary', 'accent'],
      });
    }
    fx.shape(scouredStack, {
      name: 'pillar', dur, pos: u => [0, 0.475 * h * scale(u)],
      size: [u => w * scale(u), u => 0.5 * h * scale(u)], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { seam, cut: u => worn(u * dur), grain: phase },
    });

    // Three gusts at different heights wrap around the soft bed, leaving gaps to see the cut.
    for (let i = 0; i < 3; i++) {
      const at = 0.08 + 0.86 * i;
      const level = y * (0.82 + 0.14 * i);
      fx.field({
        name: 'sand', sprite: 'mote', at, count: grains * fx.intensity / 3, emit: 0.76, life: [travel * 0.88, travel],
        from3d: { shape: 'box', at: [-1.88*k, level, 0], w: 0.48*k, h: 0.8*y, d: 1.6*w },
        dir: 0.045, spread: 0.21, tilt: (i - 1) * 0.09, speed: [drift * 0.89, drift], gravity: 0.68*k,
        flow: { strength: 0.23*k, scale: 0.56*k, scroll: 1.6, z: 0.19*k },
        size: [0.74*grain, 1.35*grain], aspect: [1, 2.3], rot: 0, sizeOver: u => smooth(u*7) * (1-smooth((u-0.71)/0.29)),
        color: ['accent', 'core', 'primary'], glow: 0.12,
      });
      fx.sound('whoosh', { at, volume: 0.23, pitch: 0.68 + 0.07*i });
    }

    // Flakes detach at the current radius rather than the original wall. The heavier ones bounce back into the wind.
    for (let j = 0; j < 8; j++) {
      const at = 0.4 + 0.326*j;
      const face = -0.78 + worn(at + 0.12);
      const kick = 0.8 + 0.22 * Math.cos(phase + j * 2.3);
      fx.field({
        name: 'flakes', sprite: 'shard', at, emit: 0.23, count: chips * fx.intensity / 8, life: [0.32, 0.54],
        from3d: { shape: 'box', at: [face*w, y, 0], w: 0.1*w, h: 0.34*y, d: 0.72*w },
        dir: 2.58, spread: 1.2, speed: [0.6*k, 1.48*k*kick], tilt: 0.32*Math.sin(phase+j), gravity: 5.5*k, drag: 0.9,
        size: [0.036*k, 0.078*k], spin: [-8, 8], sizeOver: u => 1-smooth((u-0.42)/0.58), color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.sound('hit', { at: 1.39, volume: 0.14, pitch: 0.85 });
  },
});
