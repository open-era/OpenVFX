import { defineEffect } from '../../core/index.ts';
import { digBrush, dugMedallion, siftedEarth } from '../../shapes/buried-metal-brush.ts';

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function uncover(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p as Record<'radius' | 'stroke' | 'stamp' | 'depth' | 'texture' | 'fan' | 'throw' | 'count', number>;
  const r = p.radius * Math.sqrt(fx.intensity);
  const pass = p.stroke!;
  const first = 0.16;
  const second = first + pass + 0.065;
  const free = second + pass;
  const front = (u: number) => 1.62 * smooth((u - 0.06) / 0.88) - 0.81;
  const size = (u: number) => r * smooth(u / 0.094) * smooth((0.98 - u) / 0.195);
  const dur = 1.9;
  const scatter = fx.rand.range(0.84, 1.16);
  fx.mesh({ name: 'metal', dur, size, fallback: 'none',
    geometry: { kind: 'lathe', segments: 56, profile: [[0.69, 0], [0.735, 0.016], [0.735, 0.07], [0.71, 0.085]] },
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.18, emissive: 0,
    alpha: u => smooth((u * dur - second) / pass),
  });
  fx.shape(dugMedallion, {
    name: 'metal', dur, size, space: 'ground', pos: u => [0, 0, 0.086 * size(u)], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { shine: u => 2.1 * smooth((u * dur - free + 0.08) / 0.39) - 1.05, stamp: p.stamp! },
  });
  fx.shape(siftedEarth, {
    name: 'soil', dur, size, space: 'ground', pos: u => [0, 0, 0.098 * size(u)], color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
    p: {
      top: u => front((u * dur - first) / pass), bottom: u => -front((u * dur - second) / pass),
      depth: p.depth!, grit: p.texture!,
    },
  });
  // One brush makes both passes, dropping out of sight between them.
  const direction = (u: number) => u * dur < second ? 1 : -1;
  const strokeAt = (u: number) => (u * dur - (direction(u) > 0 ? first : second)) / pass;
  const lift = (u: number) => Math.sin(Math.PI * strokeAt(u));
  const reach = (u: number) => r * (calm ? 0.46 : 0.68) * smooth(strokeAt(u) / 0.16) * smooth((1 - strokeAt(u)) / 0.19);
  fx.shape(digBrush, {
    name: 'brush', dur, size: reach, space: 'ground', facing: [0, -0.62, 0.785],
    pos: u => [r * direction(u) * front(strokeAt(u)) * (calm ? 0.65 : 1) + 0.72 * reach(u),
      r * (direction(u) * 0.244 + 0.096 * (1 - lift(u))) + 0.39 * reach(u),
      0.1 * size(u) + 0.25 * reach(u)],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { fan: p.fan, flex: u => -direction(u) * 0.12 * lift(u) },
  });
  for (let i = 0; i < 2; i++) {
    const at = i === 0 ? first : second;
    const sign = i === 0 ? 1 : -1;
    // Release short fans of dirt from the contact line, not from the handle.
    for (let j = 0; j < 6; j++) {
      const t = 0.22 + j * 0.111;
      const x = sign * r * front(t);
      const y = sign * r * 0.225;
      const speed = r * p.throw! * (calm ? 0.35 : 1);
      fx.sprites({
        name: 'grit', space: 'ground', at: at + t * pass, emit: 0.04, count: p.count * fx.intensity / 6,
        depthOffset: grain => 0.1 * r + speed * scatter * grain.life * (0.24 + 0.66 * grain.r[3]) * grain.u * (1 - grain.u),
        from: { shape: 'line', from: [x, y - 0.16 * r], to: [x, y + 0.16 * r] },
        sprite: 'shard', aspect: [1.05, 1.75], life: [0.15, 0.33], dir: i ? Math.PI - 0.34 : 0.58,
        spread: 1.58, speed: [0.72 * speed, 1.38 * speed], gravity: 5.3 * r, drag: 2.6,
        size: [0.024 * r, 0.049 * r], sizeOver: u => 1 - smooth(u),
        color: ['secondary', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.sound('sweep', { at: at + pass * 0.1, volume: 0.27, pitch: i ? 1.32 : 1.15 });
  }
  fx.signal('uncovered', free);
  fx.sound('coin', { at: free, volume: 0.34, pitch: 1.18 });
}

export default defineEffect({
  id: 'earth.buried-metal-brush',
  title: 'Brushing dirt off buried metal',
  category: 'earth',
  use: 'Place at a dig site as two brush strokes uncover a stamped metal disc and light runs across its face.',
  find: {
    en: ['brushing dirt off buried metal', 'dust off a buried coin', 'archaeology brush', 'unearth a metal relic', 'sweep soil off treasure'],
    zh: ['刷去埋藏金属上的泥土', '考古发掘', '清扫古币', '刷开浮土露出宝物'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 1.9, extent: 2.08, extentMax: 2.53, center: [0.36, 0.12],
  kind: 'sweep', objects: ['metal', 'brush'],
  params: {
    radius: { default: 1.42, min: 1.08, max: 1.68, about: 'Scale of the buried disc and the soil surrounding it.' },
    stroke: { default: 0.48, min: 0.33, max: 0.56, about: 'Seconds taken by each pass of the brush.' },
    count: { default: 32, min: 12, max: 60, about: 'Loose grains flicked out by each pass.' },
    throw: { default: 2.65, min: 1.3, max: 3.9, about: 'Speed at which loose dirt leaves the bristles.' },
    fan: { default: 0.43, min: 0.29, max: 0.53, about: 'Width of the splayed bristle tips.' },
    texture: { default: 12, min: 6, max: 21, about: 'Number of soil clumps across one radius.' },
    depth: { default: 0.717, min: 0.54, max: 0.82, about: 'How far out the brush clears the rim of the disc.' },
    stamp: { default: 0.4, min: 0.24, max: 0.5, about: 'Reach of the compass points stamped into the face.' },
  },
  variants: {
    desertGold: { about: 'Dry ochre sand sprays wide to uncover a gold compass.', colors: ['#ffc356', '#663e2a', '#c4894b', '#fff5c4'], params: { count: 54, throw: 3.7, depth: 0.8 } },
    silver: { about: 'A narrow brush carefully frees a silver coin from dark loam.', colors: ['#9db3c6', '#443835', '#996b4c', '#f4fdff'], params: { fan: 0.31, count: 17, stroke: 0.56, stamp: 0.29 }, speed: 0.84 },
    patina: { about: 'A quick shallow swipe exposes tarnished bronze under coarse clay.', colors: ['#57baa3', '#57382c', '#bc6f49', '#ffe2a5'], params: { stroke: 0.36, depth: 0.56, texture: 7, fan: 0.52 }, scale: 0.84 },
  },
  build(fx) { uncover(fx, false); },
  reduced(fx) { uncover(fx, true); },
});
