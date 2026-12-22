import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { laidRope, seaMist } from '../../shapes/rope-in-mist.ts';

function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'weather.rope-in-mist',
  title: 'Rope in mist',
  category: 'weather',
  use: 'Centre on a mooring line or bridge handrail as rolling fog hides the far end and then swallows the whole span.',
  find: {
    en: ['mist obscures rope gradually', 'rope disappearing into fog', 'mist rolls over a mooring line', 'fog swallows a braided rope', 'hazy bridge handrail'],
    zh: ['雾气逐渐遮住绳索', '缆绳消失在雾中', '薄雾漫过吊桥扶绳', '海雾吞没系泊绳'],
  },
  events: ['enemy.lost'],
  timing: 'once',
  duration: 3.6,
  extent: 3.35,
  extentMax: 4.35,
  kind: 'fog',
  objects: ['rope'],
  params: {
    span: { default: 3.1, min: 2.15, max: 4, about: 'Half the span of the rope and its fog bank.' },
    sag: { default: 0.88, min: 0.24, max: 1.45, about: 'Drop from the raised ends of the line to the belly.' },
    gauge: { default: 0.16, min: 0.1, max: 0.24, about: 'Radius of the twisted rope before the bindings.' },
    turns: { default: 18, min: 10, max: 26, about: 'Number of twists showing along the rope.' },
    height: { default: 1.65, min: 1.15, max: 2.15, about: 'Vertical spread of the rolling mist.' },
    curl: { default: 0.95, min: 0.4, max: 1.3, about: 'How deeply the mist folds into uneven crests.' },
    crossing: { default: 0.58, min: 0.4, max: 0.68, about: 'Share of the play the fog takes to cross the line.' },
    drift: { default: 1.6, min: 0.55, max: 2.6, about: 'Distance the eddies travel inside each bank.' },
  },
  variants: {
    harbour: { about: 'A heavy salt-stained hawser vanishes slowly under a low blue haze.', params: { gauge: 0.23, sag: 1.23, turns: 13, height: 1.25, crossing: 0.67 }, colors: ['#92c9db', '#374760', '#dc9757'], speed: 0.82 },
    ridge: { about: 'Fast white mountain mist overtakes a taut narrow guide line.', params: { gauge: 0.11, sag: 0.29, span: 3.75, drift: 2.45, crossing: 0.42 }, colors: ['#a2c7ca', '#50667d', '#ed764b'], speed: 1.32 },
    bog: { about: 'Tall curling marsh vapour swallows a short loose line.', params: { span: 2.3, height: 2.1, curl: 1.28, sag: 1.32, turns: 11 }, colors: ['#76b39b', '#285567', '#e5bc64'] },
    wellRope: { about: 'Cold damp vapour coils down a heavy draw rope hanging into a well.', params: { span: 2.55, sag: 0.24, gauge: 0.22, turns: 12, height: 1.5, curl: 1.3, crossing: 0.68, drift: 2.55 }, colors: ['#a9c6c9', '#263640', '#d9b071'], speed: 0.84, parts: { haze: { rotation: Math.PI / 2 }, rope: { rotation: Math.PI / 2 }, bank: { rotation: Math.PI / 2 }, wisps: { rotation: Math.PI / 2 } } },
    glowReveal: { about: 'A bright golden rope emerges glowing as the cool mist rolls back and clears away from it.', params: { gauge: 0.19, sag: 0.78, turns: 16, crossing: 0.62 }, colors: ['#8fb8cc', '#2f4257', '#cfe4ef'], speed: 0.88, reverse: true, parts: { rope: { colors: ['#e8962b', '#ffd45e', '#fff3c2'], brightness: 1.15, saturation: 1.2 } } },
  },
  build(fx) {
    const { span, sag, gauge, turns, height, curl, crossing, drift } = fx.p as Record<'span' | 'sag' | 'gauge' | 'turns' | 'height' | 'curl' | 'crossing' | 'drift', number>;
    const k = Math.sqrt(fx.intensity);
    const reach = span * k;
    const loft = height * k;
    const end = keys([0, 1], [0.75, 1], [0.84, 0.81], [0.95, 0], [1, 0]);
    const release = (u: number) => 1 - smooth((u - 0.95) / 0.04);
    const thinning = (u: number) => 1 - smooth((u - 0.72) / 0.2);
    const lastWisp = (u: number) => 1 - smooth((u - 0.8) / 0.15);
    const front = (u: number) => smooth((u - 0.08) / crossing);
    const offset = fx.rand.int(1000) / 1000;
    const ropeBox = 1.85;

    fx.shape(seaMist, {
      name: 'haze', dur: 3.32, size: [reach * 1.06, u => loft * (0.47 + 0.6 * front(u * 0.92))],
      pos: u => [-0.08 * reach * (1 - thinning(u * 0.92)), (0.21 + 0.12 * offset) * loft],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { progress: u => smooth((u * 0.92 + 0.04) / crossing), drift: u => u * drift, curl, depth: 0.72, dissolve: u => 1 - thinning(u * 0.92) },
    });
    fx.shape(laidRope, {
      name: 'rope', size: [reach, u => ropeBox * k * (1 - smooth((u - 0.78) / 0.13))],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { radius: gauge / ropeBox, sag: sag / ropeBox, turns, cover: u => smooth((u - 0.14) / crossing) },
    });
    fx.shape(seaMist, {
      name: 'bank', size: [u => reach * 1.07 * release(u), u => loft * (0.55 + 0.62 * front(u)) * release(u)],
      pos: u => [0, -0.11 * loft * end(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { progress: front, drift: u => u * drift * 1.36, curl, depth: 1, dissolve: u => 1 - end(u) },
    });
    fx.shape(seaMist, {
      name: 'wisps', size: [u => reach * 0.92 * release(u), u => loft * 0.44 * release(u)],
      pos: u => [reach * (0.11 * lastWisp(u) - 0.2), -loft * (0.33 + 0.08 * offset)],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      p: { progress: u => smooth((u - 0.17) / crossing), drift: u => u * drift * 1.78, curl, depth: 0.68, dissolve: u => 1 - lastWisp(u) },
    });
    fx.sound('whoosh', { at: 0.3, pitch: 0.62, volume: 0.22 });
  },
});
