import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { forkWisp } from '../../shapes/arcane-branching-ghosts.ts';

const duration = 1.65;
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'arcane.branching-ghosts',
  title: 'Ghost copies on branching paths',
  category: 'arcane',
  use: 'Play at the start of a fork to show a spirit splitting into alternate futures, one ghost following each route.',
  find: {
    en: ['ghost copies on branching paths', 'spectral clones diverge', 'spirit splits at a fork', 'alternate timeline ghosts', 'phantom decoys fan out'],
    zh: ['沿分岔路径移动的幽灵分身', '灵魂分裂', '幻影分路', '平行时间线', '幽灵残影'],
  },
  events: ['spell.cast', 'teleport.out'],
  timing: 'once', duration, elemental: true,
  extent: 3.15, center: [0, 1.8], extentMax: 4,
  kind: 'echo', objects: ['spirit', 'copies'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of ghosts that leave the fork.' },
    size: { default: 0.82, min: 0.6, max: 0.98, about: 'Half-size of the original ghost and its copies.' },
    spread: { default: 2.27, min: 1.65, max: 2.93, about: 'Sideways reach of the two outer routes.' },
    rise: { default: 2.75, min: 2, max: 3.38, about: 'Height of the central path above the fork.' },
    bend: { default: 0.67, min: 0.18, max: 1, about: 'How far the branches bow sideways before turning up.' },
    width: { default: 0.23, min: 0.13, max: 0.34, about: 'Thickness of the spectral tracks.' },
    forkTime: { default: 0.21, min: 0.12, max: 0.33, about: 'Fraction of the play before the first split.' },
    flutter: { default: 1.3, min: 0.4, max: 2.4, about: 'Ripples passing through the hem during flight.' },
  },
  variants: {
    twins: { about: 'Two large apparitions peel apart in a broad, slow fork.', speed: 0.78, params: { count: 2, size: 0.97, spread: 2.7, bend: 1 } },
    omen: { about: 'Five small spirits scatter on narrow threads for a sudden warning.', speed: 1.25, params: { count: 5, size: 0.61, spread: 2.85, rise: 3.2, width: 0.14 } },
    convergence: { about: 'Lost futures run backwards into a single spirit.', reverse: true, params: { spread: 1.88, rise: 3.3, width: 0.24, bend: 0.24 } },
  },
  build(fx) {
    const { count, size, spread, rise, bend, width, forkTime, flutter } = fx.p as Record<
      'count' | 'size' | 'spread' | 'rise' | 'bend' | 'width' | 'forkTime' | 'flutter', number>;
    const calm = fx.reduced === true;
    const n = Math.round(count);
    const spacing = 2 * spread / (n - 1);
    const copySize = Math.min(size, 0.43 * spacing + 0.13);
    const phase = TAU * fx.rand.next();
    const split = forkTime * duration;
    const height = 1.08;
    const weight = width * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const depth = spread * 0.42;
    const stem = (s: number): Vec3 => [
      0.09 * Math.sin(Math.PI * s) * Math.cos(phase),
      height * s,
      0.11 * Math.sin(Math.PI * s) * Math.sin(phase),
    ];
    const arrive = (u: number) => calm ? 1 : ease.out(clamp01(u / forkTime));
    const vanish = (u: number) => 1 - smooth((u - 0.64) / 0.27);
    fx.ribbon({ name: 'trunk', path: stem, head: arrive, tail: u => smooth((u - 0.47) / 0.27),
      width: u => weight * 1.65 * vanish(u), color: ['secondary', 'primary', 'accent'], segments: 16, glow: 0.45 });
    fx.shape(ring, { name: 'junction', pos: [0, height, 0], facing: 'upright', at: split * 0.72, dur: duration * 0.53,
      size: u => size * (calm ? 0.58 : 0.32 + 0.6 * ease.out(u)) * smooth(u * 6) * (1 - smooth((u - 0.48) / 0.48)),
      color: 'accent', color2: 'core', glow: 0.45, p: { radius: 0.59, width: 0.13 } });
    fx.shape(forkWisp, { name: 'spirit', pos: u => stem(arrive(u)), facing: 'upright',
      size: u => size * smooth(u / 0.085) * (1 - smooth((u - forkTime) / 0.13)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.23,
      p: { wave: u => phase + (calm ? 0 : u * TAU * flutter), reach: u => 0.08 + 0.18 * arrive(u) } });

    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const drift = fx.rand.next() - 0.5;
      const start = split + 0.055 * (0.5 + drift);
      const length = duration - start;
      const finish = 0.68 + 0.12 * drift;
      const reach = spread * lane;
      const climb = rise * (1 - 0.46 * lane * lane + 0.08 * drift);
      const path = (s: number): Vec3 => [
        reach * (s + bend * s * (1 - s)) + drift * 0.4 * Math.sin(Math.PI * s),
        height + climb * s - bend * Math.abs(lane) * Math.sin(Math.PI * s) * 0.29,
        depth * lane * s * s + 0.34 * drift * Math.sin(Math.PI * s),
      ];
      const head = (u: number) => calm ? 0.91 : ease.out(clamp01(u / finish));
      const tip = (u: number) => Math.max(0, head(u) - 0.22 * copySize * smooth(u / 0.13) / Math.hypot(reach, climb));
      const tail = (u: number) => tip(u) * smooth((u - 0.55) / 0.34);
      const channel = lane < -0.1 ? 'secondary' : lane > 0.1 ? 'accent' : 'primary';
      const band = (u: number) => weight * smooth(u / 0.08) * (1 - smooth((u - 0.62) / 0.29));
      const track = { at: start, dur: length, path, head: tip, tail, segments: 28, taper: (s: number) => 0.65 + s * 0.48 };
      fx.ribbon({ ...track, name: 'branches', width: band, color: ['accent', channel, 'primary'], glow: 0.34 });
      fx.ribbon({ ...track, name: 'threads', width: u => band(u) * 0.26, color: ['primary', 'core'], glow: 0.6 });
      const wave = (u: number) => phase + lane + (calm ? 0 : TAU * flutter * u);
      const close = (u: number) => 1 - smooth((u - 0.68 - drift * 0.09) / 0.26);
      const yaw = lane * 0.22;
      fx.shape(forkWisp, { name: 'copies', at: start, dur: length, pos: u => path(head(u)),
        facing: [Math.sin(yaw), 0, Math.cos(yaw)],
        size: u => copySize * smooth(u / 0.13) * close(u),
        rot: u => -lane * (calm ? 0.13 : 0.37 - 0.29 * head(u)),
        color: lane < -0.1 ? 'primary' : channel, color2: lane < -0.1 ? 'accent' : 'secondary', color3: 'core',
        glow: 0.24, alpha: flat ? 1 : u => 0.83 * close(u),
        p: { wave, gaze: lane * 0.09, reach: u => 0.16 + 0.1 * Math.sin(wave(u)) } });
    }
    fx.sound('whoosh', { volume: 0.26, pitch: 0.88 });
    fx.sound('sparkle', { at: split, volume: 0.38, pitch: 1.2 });
  },
});
