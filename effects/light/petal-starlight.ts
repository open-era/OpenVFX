import { defineEffect } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

const tau = 2 * Math.PI;

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

// A curved petal on a shallow cup, tipped towards the viewer. The rim and its
// star share the xy projection; loose pollen starts at the actual xyz tip.
function cup(a: number, reach: number, flare: number, t: number, side: number): [number, number, number] {
  const radial = (0.12 + 0.88 * t) * reach;
  const across = reach * flare * side * Math.pow(t, 0.82);
  const x = radial * Math.cos(a) - across * Math.sin(a);
  const y = radial * Math.sin(a) + across * Math.cos(a);
  const depth = reach * (0.38 * t * t + 0.12 * side * side * t);
  return [x, 0.96 * y - 0.28 * depth, 0.28 * y + 0.96 * depth];
}

export default defineEffect({
  id: 'light.petal-starlight',
  title: 'Starlight on petal edges',
  category: 'light',
  use: 'Play at the heart of an enchanted flower as repeating pulses of starlight trace its petals.',
  find: {
    en: ['starlight pulses around petal edges', 'stars tracing flower rims', 'twinkling blossom outline', 'petal light chase'],
    zh: ['星光沿花瓣边缘脉动', '花瓣轮廓流光', '星光花朵', '花沿闪烁'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.6, extent: 1.95, extentMax: 2.65,
  kind: 'glow', elemental: true, objects: ['petals', 'heart'],
  params: {
    petals: { default: 6, min: 4, max: 8, about: 'Number of petals traced by stars.' },
    radius: { default: 1.38, min: 0.95, max: 1.85, about: 'Distance from the centre to a petal tip.' },
    breadth: { default: 0.82, min: 0.54, max: 0.98, about: 'How widely the petals flare between their neighbours.' },
    speed: { default: 1.08, min: 0.86, max: 1.45, about: 'Trips around each petal per second.' },
    trail: { default: 0.24, min: 0.13, max: 0.38, about: 'Fraction of the rim illuminated behind each star.' },
    starSize: { default: 0.28, min: 0.18, max: 0.39, about: 'Reach of the four rays at the crest of a pulse.' },
    width: { default: 0.042, min: 0.027, max: 0.068, about: 'Thickness of the luminous rim.' },
  },
  variants: {
    clover: { about: 'Four generous petals carry slow stars for a luck charm.', params: { petals: 4, breadth: 0.95, speed: 0.88, starSize: 0.36 }, hue: 92 },
    frost: { about: 'Eight slim petals leave long icy traces.', params: { petals: 8, breadth: 0.61, trail: 0.36 }, colors: ['#88deff', '#416bc5', '#c4fbff'] },
    firefly: { about: 'Tiny quick stars dart around a compact five-petal bloom.', params: { petals: 5, radius: 1, speed: 1.42, starSize: 0.2, trail: 0.15 }, colors: ['#f7bb35', '#cb5123', '#fded96'] },
  },
  build(fx) {
    const { petals, radius, breadth, speed, trail, starSize, width } = fx.p as Record<
      'petals' | 'radius' | 'breadth' | 'speed' | 'trail' | 'starSize' | 'width', number>;
    const count = Math.round(petals);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const turn = Math.PI / 2 + fx.rand.range(-0.33, 0.33);
    const flare = breadth * Math.PI / count;
    const life = fx.duration - 0.14;
    const show = (u: number) => smooth(u / 0.095) * smooth((0.975 - u) / 0.16);
    const fold = (u: number) => calm ? 1 : (0.035 + 0.965 * smooth((0.975 - u) / 0.16)) * smooth(u / 0.08);
    const line = width * power * (flat ? 1.55 : 1.23);

    const flowers = Array.from({ length: count }, (_, i) => {
      const angle = turn + tau * i / count;
      const reach = radius * fx.rand.range(0.94, 1.04);
      const offset = 0.035 + i / count * 0.74 + fx.rand.range(0, 0.035);
      const phase = (u: number) => calm ? 0.39 + offset * 0.27 : (u * life * speed + offset) % 1;
      const crest = (u: number) => calm ? 0.68 + 0.13 * Math.sin(tau * u) : Math.sin(Math.PI * phase(u)) ** 4;
      const rim = (s: number, u: number): [number, number] => {
        const [x, y] = cup(angle, reach * fold(u), flare, 0.5 - 0.5 * Math.cos(tau * s), Math.sin(tau * s));
        return [x, y];
      };
      const star = (u: number) => rim(phase(u), u);
      const rays = (u: number) => starSize * power * show(u) * (0.31 + 1.05 * crest(u));

      fx.ribbon({ name: 'petals', dur: life, segments: 12, color: ['primary', 'secondary', 'secondary'],
        path: (s, u) => {
          const [x, y] = cup(angle, reach * fold(u), flare, s, 0);
          return [x, y];
        }, width: u => reach * flare * 1.7 * show(u),
        taper: s => Math.pow(s, 0.82) * 2 * Math.sqrt(s * (1 - s)), alpha: flat ? 1 : 0.42, glow: 0.15 });
      fx.ribbon({ name: 'rim', dur: life, segments: 32, path: rim, taper: () => 1,
        width: u => line * show(u) * (0.83 + 0.44 * crest(u)),
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.58 });
      fx.ribbon({ name: 'pulse', dur: life, segments: 12,
        path: (s, u) => rim((1 + phase(u) - trail * (1 - s)) % 1, u),
        width: u => line * show(u) * (1.55 + 0.8 * crest(u)), taper: s => Math.sqrt(s),
        color: ['primary', 'accent', 'accent', 'core'], glow: 0.95 });
      return { star, rays, crest, offset, tip: cup(angle, reach, flare, 1, 0) };
    });
    for (const { star, rays, crest } of flowers) {
      fx.shape(burst, { name: 'stars', dur: life, pos: star, size: rays, rot: u => 0.12 + 0.2 * crest(u),
        color: flat ? 'primary' : 'core', color2: 'core', glow: 0.95,
        p: { spikes: 4, inner: flat ? 0.32 : 0.24, sharp: 2.4, jitter: 0 } });
    }
    fx.shape(disc, { name: 'heart', dur: life, size: u => radius * 0.29 * show(u), color: 'accent', color2: 'core',
      p: { hole: -0.1, radius: 0.58, bloom: 0.48 }, glow: 0.54 });
    if (!calm) {
      for (const { offset, tip } of flowers) {
        const first = (0.5 - offset) / speed;
        for (let at = first < 0.21 ? first + 1 / speed : first; at < life - 0.51; at += 1 / speed) {
          fx.sprites({ name: 'pollen', at, count: Math.ceil(5 * fx.intensity), sprite: 'mote',
            from: { shape: 'disc', at: [tip[0], tip[1]], r: 0.045 },
            flight: { from3d: { shape: 'sphere', at: tip, r: 0.045 }, dragZ: 2.3 },
            speed: [0.28, 1.08], drag: 2.3, life: [0.26, 0.44], size: [0.035, 0.074],
            sizeOver: u => (1 - u) ** 0.75, color: ['core', 'accent', 'primary'], glow: 0.84 });
        }
      }
    }
    fx.sound('hit', { at: 0.12, pitch: 1.8, volume: 0.12 });
  },
});
