import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { panelCast } from '../../shapes/swinging-panel.ts';

type Controls = 'span' | 'reach' | 'slant' | 'opening' | 'shut' | 'slots' | 'gauge';

function swing(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, reach, slant, opening, shut, slots, gauge } = fx.p as Record<Controls, number>;
    const scale = span * Math.sqrt(fx.intensity);
    const latch = fx.rand.range(0.35, 0.53);
    const throwAngle = opening * fx.rand.range(0.96, 1.04) * (calm ? 0.29 : 1);
    const angle = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.1) / (shut - 0.1)));
      const bounce = Math.min(1, Math.max(0, (u - shut) / 0.115));
      return throwAngle * (calm ? 1 - ease.smooth(t) : Math.cos(1.57079632679 * t) + 0.065 * Math.sin(Math.PI * bounce));
    };
    const release = Math.max(0.74, shut + 0.115);
    const size = (u: number) => 1.38 * scale * ease.outCubic(Math.min(1, u / 0.14))
      * ease.smooth(Math.min(1, Math.max(0, (0.96 - u) / (0.96 - release))));
    const projection = { angle, reach, slant, latch, gauge, slots: Math.round(slots) };
    fx.shape(panelCast, {
      name: 'spill', space: 'ground', dur: fx.duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...projection, pass: 0 }, glow: 0.12,
    });
    fx.shape(panelCast, {
      name: 'shadow', space: 'ground', dur: fx.duration, size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...projection, pass: 1, tone: fx.recoloured('shadow') ? 0.55 : 0.17 }, glow: 0,
    });
    fx.shape(panelCast, {
      name: 'panel', space: 'ground', dur: fx.duration, size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...projection, pass: 2 }, glow: 0,
    });
    fx.sound('whoosh', { at: fx.duration * (shut - 0.26), volume: 0.26, pitch: 0.65 });
    fx.sound('hit', { at: fx.duration * shut, volume: 0.38, pitch: 0.76 });
    fx.signal('closed', fx.duration * shut);
  };
}

export default defineEffect({
  id: 'shadow.swinging-panel', title: 'Swinging panel closing shadow', category: 'shadow',
  use: 'Place midway across a doorway at floor level as a hinged panel swings shut across the light.',
  find: {
    en: ['swinging panel closing shadow', 'door swings shut', 'hinged shutter cutting off light', 'closing door shadow on floor'],
    zh: ['摆动门板闭合阴影', '关门投影', '百叶门合拢', '门缝光消失'],
  },
  events: ['hit.heavy'], kind: 'shadow', objects: ['panel'],
  timing: 'once', duration: 1.45, extent: 2.76, extentMax: 3.59,
  params: {
    span: { default: 2, min: 1.4, max: 2.6, about: 'Scale of the swinging leaf in world units.' },
    reach: { default: 1.06, min: 0.7, max: 1.23, about: 'Length of the cast shadow relative to the panel span.' },
    slant: { default: 0.27, min: 0.08, max: 0.45, about: 'Sideways travel of the light per unit of floor depth.' },
    opening: { default: 1.32, min: 0.76, max: 1.49, about: 'Initial opening angle in radians.' },
    shut: { default: 0.61, min: 0.42, max: 0.7, about: 'Fraction of the play when the latch strikes the frame.' },
    slots: { default: 3, min: 1, max: 5, about: 'Number of vent slits that let light through the shadow.' },
    gauge: { default: 0.055, min: 0.035, max: 0.09, about: 'Half thickness of the panel and its hinge relative to the span.' },
  },
  variants: {
    slam: { about: 'A heavy shutter slams quickly over a short pool of light.', speed: 1.35, params: { shut: 0.43, gauge: 0.09, reach: 0.72, slots: 1 } },
    dusk: { about: 'Long amber light streams through a closing louvred door at dusk.', colors: ['#ef8129', '#563255', '#ffda80'], params: { reach: 1.22, slant: 0.43, slots: 5 }, speed: 0.82 },
    ajar: { about: 'A thin panel left slightly ajar slips gently into its catch.', params: { opening: 0.77, gauge: 0.036, shut: 0.69, span: 1.55 }, volume: 0.45 },
  },
  build: swing(false), reduced: swing(true),
});
