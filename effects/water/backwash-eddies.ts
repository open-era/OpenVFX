import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import { backwash } from '../../shapes/backwash-eddies.ts';

type Controls = 'span' | 'retreat' | 'curl' | 'radius' | 'foam' | 'bubbles' | 'pull';

export default defineEffect({
  id: 'water.backwash-eddies', title: 'Backwash eddies', category: 'water',
  use: 'Place across the wet sand as a wave turns, with the sea toward positive Y and the strandline passing through the origin.',
  find: {
    en: ['sea foam swirling in backwash', 'receding wave with foam curls', 'shoreline eddies', 'surf pulling back off sand', 'retreating whitewater'],
    zh: ['海浪退去时的泡沫漩涡', '回流海沫', '退潮浪花打旋', '沙滩回浪', '海水回卷'],
  },
  events: ['water.splash'], elemental: true, kind: 'sweep', objects: [],
  timing: 'once', duration: 2.2, extent: 2.55, extentMax: 3.35,
  params: {
    span: { default: 2.4, min: 1.65, max: 3.15, about: 'Half the width of the returning breaker in units.' },
    retreat: { default: 2.1, min: 1.1, max: 2.85, about: 'Distance the waterline travels back out to sea.' },
    curl: { default: 6.9, min: 4.5, max: 9, about: 'Angle in radians through which the foam winds around each eye.' },
    radius: { default: 1, min: 0.75, max: 1.13, about: 'Reach of each eddy relative to its stretch of shoreline.' },
    foam: { default: 0.9, min: 0.5, max: 1.32, about: 'Thickness of the frothy lip of the wave.' },
    bubbles: { default: 0.84, min: 0.5, max: 1.28, about: 'Number of bubble cells across each patch of froth.' },
    pull: { default: 1.1, min: 0.65, max: 1.75, about: 'How soon the withdrawing water picks up speed.' },
  },
  variants: {
    ripCurrent: { about: 'A fast narrow rip cuts deep coils into a long retreat.', speed: 1.35,
      params: { span: 1.8, retreat: 2.8, curl: 8.8, pull: 1.65, foam: 0.56 } },
    lowTide: { about: 'A shallow sheet of water leaves delicate lace on a wide beach.', speed: 0.74,
      params: { span: 3.1, retreat: 1.3, curl: 5.6, radius: 0.8, foam: 0.54, bubbles: 1.2 } },
    whitewater: { about: 'Thick foaming surf rolls back in large pockets after a heavy breaker.',
      colors: ['#36bbcf', '#145282', '#95f3e4', '#f4ffff'], params: { foam: 1.28, radius: 1.1, bubbles: 0.56, curl: 7.8 } },
  },
  build(fx) {
    const { span, retreat, curl, radius, foam, bubbles, pull } = fx.p as Record<Controls, number>;
    const phase = fx.rand.next() * TAU;
    const scale = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const wet = keys([0, 0.03], [0.12, 1], [0.56, 0.96], [0.78, 0.56], [0.94, 0]);
    const flow = (u: number) => 1 - Math.pow(1 - u * u * (3 - 2 * u), pull);
    const wash = {
      space: 'ground' as const,
      pos: (u: number): [number, number] => [0, scale * retreat * (flow(u) - 0.51) * (calm ? 0.24 : 1)],
      size: [(u: number) => span * scale * (0.8 + 0.2 * wet(u)) * (1 - 0.47 * clamp01((u - 0.77) / 0.17) ** 2),
             (u: number) => 1.95 * scale * Math.sqrt(wet(u))] as const,
      alpha: (u: number) => fx.look.solid ? 1 : Math.sqrt(wet(u)),
    };
    const field = {
      phase, swell: radius, froth: foam, grain: bubbles, wet,
      drift: (u: number) => (calm ? 0.3 : 2.2) * flow(u),
      turn: (u: number) => curl * (calm ? 0.7 + 0.1 * u : 0.045 + 1.035 * Math.sin(clamp01(u * 1.19) * 1.57)),
    };
    fx.shape(backwash, { ...wash, name: 'undertow', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...field, layer: 0 }, glow: 0.05 });
    fx.shape(backwash, { ...wash, name: 'foam', color: 'accent', color2: 'core', color3: 'primary',
      p: { ...field, layer: 1 }, glow: 0.32 });
    fx.shape(backwash, { ...wash, name: 'bubbles', color: 'accent', color2: 'core',
      p: { ...field, layer: 2 }, glow: 0.25 });
    fx.sound('water', { volume: 0.54 });
    fx.sound('bubble', { at: 0.76, volume: 0.18 });
  },
});
