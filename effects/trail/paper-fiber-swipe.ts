import { clamp01, defineEffect, ease, type Fx, type Vec3 } from '../../core/index.ts';
import { swipeFinger } from '../../shapes/swipe-finger.ts';

type Controls = 'reach' | 'bend' | 'count' | 'length' | 'width' | 'splay' | 'curl' | 'memory' | 'fingerSize';

function gesture(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { reach, bend, count, length, width, splay, curl, memory, fingerSize } = fx.p as Record<Controls, number>;
    const dur = fx.duration;
    const weight = Math.sqrt(fx.intensity);
    const slant = fx.rand.range(-0.12, 0.12);
    const travel = (u: number) => ease.smooth(clamp01((u - 0.04) / 0.68));
    const lift = (t: number) => (calm ? 0.25 : 1) * (bend * Math.sin(t * Math.PI) + slant * (t - 0.5));
    const pressure = (u: number) => ease.outCubic(clamp01(u / 0.13)) * (1 - ease.smooth(clamp01((u - 0.69) / 0.22)));
    const stroke = reach * (calm ? 0.35 : 1);
    fx.motion(age => {
      const t = travel(age / dur);
      return [stroke * (t - 0.5), lift(t)];
    });
    fx.sound('whoosh', { at: dur * 0.14, pitch: 1.65, volume: 0.19 });

    // The compressed pulp stays on the sampled touch path, even around a corner.
    const contact = 0.91;
    const retention = memory * Math.min(1, length / (0.62 * reach));
    fx.trail({ name: 'pulp', dur: dur * contact, length: retention, segments: 24, glow: 0,
      width: u => width * 3.2 * weight * pressure(u * contact), color: ['secondary', 'primary', 'accent'] });

    // Torn bundles: a flat strip unravels into two unequal, crimped tips at a common root.
    const tufts = Math.max(3, Math.round(count * weight * (calm ? 0.65 : 1)));
    for (let i = 0; i < tufts; i++) {
      const lane = (i + fx.rand.range(0.1, 0.9)) * 2 / tufts - 1;
      const phase = fx.rand.range(0, Math.PI * 2);
      const grain = fx.rand.range(0.52, 1.04);
      const span = length * grain * (calm ? 0.65 : 1);
      const kink = fx.rand.range(-0.5, 0.5);
      const gauge = width * weight * fx.rand.range(0.72, 1.24);
      const split = fx.rand.range(0.33, 0.64);
      const color = i % 3 === 0 ? 'secondary' : i % 3 === 1 ? 'primary' : 'accent';
      for (let j = 0; j < 2; j++) {
        const tip = j ? fx.rand.range(0.66, 0.94) : 1;
        const fork = j ? fx.rand.range(0.12, 0.25) * (i % 2 ? -1 : 1) : 0;
        const zLane = Math.sin(phase) * 0.72 + (i % 2 ? 0.28 : -0.28);
        const zKink = kink * Math.cos(phase);
        const zFork = j ? (i % 2 ? 0.24 : -0.24) : 0;
        const unwind = (u: number) => ease.smooth(clamp01((u - 0.55 - 0.13 * grain) / 0.25));
        const path = (s: number, u: number): Vec3 => {
          const t = travel(u);
          const d = (1 - s) * tip;
          const pull = Math.min(span, (stroke * t + 0.08) * (0.4 + grain * 0.6)) * (1 - unwind(u));
          const wake = d * pull;
          const wave = Math.sin(phase + d * 8 - (calm ? 0 : u * 7));
          const waveZ = Math.cos(phase * 1.3 + d * 7 - (calm ? 0 : u * 6));
          const comb = lane * splay * (0.2 + 0.8 * d) + curl * (wave * 0.35 + kink * d) * d;
          const combZ = zLane * splay * (0.22 + 0.88 * d) + curl * (waveZ * 0.38 + zKink * d) * d;
          const fray = fork * ease.smooth(clamp01((d - split) / (1 - split)));
          const frayZ = zFork * ease.smooth(clamp01((d - split) / (1 - split)));
          const opened = ease.out(clamp01(pull / (0.48 + 0.92 * splay)));
          const tooth = Math.sin(d * 43 + phase) * width * d * 0.32;
          const toothZ = Math.cos(d * 37 + phase) * width * d * 0.24;
          return [-wake, lift(clamp01(t - wake / stroke)) - lift(t) + (comb + fray + tooth) * opened * pressure(u), (combZ + frayZ + toothZ) * opened * pressure(u)];
        };
        fx.ribbon({ name: j ? 'fuzz' : 'fibers', dur: dur * contact, path: (s, u) => path(s, u * contact), segments: 15, glow: 0,
          width: u => gauge * (j ? 0.53 : 1.28) * pressure(u * contact) * (1 - unwind(u * contact)),
          taper: s => (j ? 0.15 + 0.85 * s : 0.68 + 0.48 * s) * (0.89 + 0.21 * Math.sin(s * 29 + phase)),
          color: j ? 'core' : color });
      }
    }

    fx.sprites({ name: 'flakes', sprite: 'shard', world: true, at: dur * 0.13, emit: dur * 0.47,
      count: count * 2.4 * fx.intensity, from: { shape: 'disc', r: splay * 0.38 },
      dir: Math.PI, spread: 3.1, speed: [0.35, calm ? 0.52 : 1.75], drag: 2.5, gravity: 3.8,
      life: [memory * 0.55, memory], size: [width * 0.65, width * 1.18], aspect: [1.3, 2.2],
      spin: calm ? 0 : [-5, 5], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'secondary'], glow: 0,
      depthOffset: p => Math.sin(p.i * 2.39996 + p.r[1] * 6.283) * splay * (0.28 + 0.62 * p.u) });

    const size = (u: number) => fingerSize * (0.85 + 0.15 * weight) * pressure(u);
    fx.shape(swipeFinger, { name: 'finger', dur, size, facing: 'upright',
      pos: u => [0.24 * size(u), -0.68 * size(u), -0.045 * size(u)],
      color: 'secondary', color2: 'secondary', color3: 'primary', glow: 0 });
    fx.shape(swipeFinger, { name: 'finger', dur, size, facing: 'upright',
      pos: u => [0.24 * size(u), -0.68 * size(u), 0.025 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0 });
  };
}

export default defineEffect({
  id: 'trail.paper-fiber-swipe', title: 'Paper fiber swipe', category: 'trail',
  use: 'Play at the midpoint of a swipe hint or move the anchor with a fingertip to pull loose fibers from paper.',
  find: {
    en: ['paper fibers follow finger swipe', 'fingertip dragging paper fibres', 'frayed paper touch trail', 'swipe shedding paper lint'],
    zh: ['纸纤维跟随手指滑动', '指尖撕纸拖尾', '滑动纸屑', '纸张起毛'],
  },
  events: ['ui.select'], timing: 'once', duration: 1.08, extent: 2.05, extentMax: 2.75,
  kind: 'sweep', objects: ['finger'],
  params: {
    reach: { default: 2.72, min: 1.9, max: 3.65, about: 'Distance of the built-in swipe in units.' },
    bend: { default: 0.32, min: -0.42, max: 0.66, about: 'Height of the arc above the swipe midpoint.' },
    count: { default: 9, min: 5, max: 15, about: 'Number of split fiber bundles under the fingertip.' },
    length: { default: 1.58, min: 0.72, max: 2.25, about: 'Length of the longest pulled strands.' },
    width: { default: 0.076, min: 0.046, max: 0.115, about: 'Thickness of a strip before it splits.' },
    splay: { default: 0.52, min: 0.26, max: 0.84, about: 'How far the loose tips fan to either side.' },
    curl: { default: 0.27, min: 0.06, max: 0.54, about: 'Crimp and curl of the free ends.' },
    memory: { default: 0.31, min: 0.16, max: 0.4, about: 'Seconds that displaced pulp and flakes remain.' },
    fingerSize: { default: 0.55, min: 0.36, max: 0.72, about: 'Size of the pointing hand in the swipe hint.' },
  },
  variants: {
    tissue: { about: 'Fine pale strands follow a light, fluttering swipe.', colors: ['#ebcfaa', '#aa7351', '#fff6dc'], params: { width: 0.048, count: 13, curl: 0.48, splay: 0.72 } },
    cardboard: { about: 'A slow drag pulls a few broad strips of brown board.', speed: 0.78, colors: ['#cd8c4f', '#824323', '#f7cd89'], params: { count: 5, width: 0.114, length: 1.12, curl: 0.09, bend: -0.22 } },
    touch: { about: 'A dense fan of fibers rides a real touch without a drawn hand.', objects: false, params: { count: 12, width: 0.096, length: 1.82, splay: 0.65, memory: 0.28 } },
  },
  build: gesture(false), reduced: gesture(true),
});
