import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { lanternBug, tabArch, tabLine } from '../../shapes/tab-fireflies.ts';

type Param = 'distance' | 'width' | 'weight' | 'slide' | 'count' | 'size' | 'spread' | 'lag' | 'blinks';

function build(fx: Fx<Param>) {
  const { distance, width, weight, slide, count, size, spread, lag, blinks } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const appear = (u: number) => ease.outCubic(clamp01(u / 0.12));
  const vanish = (u: number) => ease.inOut(clamp01((0.96 - u) / 0.22));
  const show = (u: number) => appear(u) * vanish(u);
  const travel = (u: number) => calm ? 1 : ease.inOut(clamp01((u - 0.055) / slide));
  const x = (u: number) => distance * (travel(u) - 1);
  const stretch = (u: number) => Math.sin(Math.PI * travel(u));
  const half = Math.min(width, distance * 0.5);

  // Empty shoulders leave both labels to the host. The travelling stroke is independent of them.
  // The label frames stand a little behind the stroke's plane, so the tab bar reads as a small stage.
  for (const left of [true, false]) {
    fx.shape(tabArch, {
      name: 'tabs', facing: 'upright',
      pos: u => [left ? -distance : 0, 0.31 * half * show(u), -0.1 * half * show(u)],
      size: u => half * show(u),
      color: 'secondary', color2: left ? 'secondary' : 'primary', glow: 0.12,
      p: { weight: u => weight * (0.32 + 0.24 * (left ? 1 - travel(u) : travel(u))) },
    });
  }
  // The stroke bows toward the viewer through its slide, and the beacon stays a touch in front of it.
  const bow = (u: number) => 0.16 * stretch(u) * show(u);
  fx.shape(tabLine, {
    name: 'underline', facing: 'upright', pos: u => [x(u), 0, bow(u)],
    color: 'primary', color2: 'accent', glow: 0.45,
    size: u => 1.3 * half * show(u) * (1 + 0.29 * stretch(u)), p: { thickness: u => weight / (1 + 0.68 * stretch(u)) },
  });
  // A dot races along the leading edge, then nests under the selected label.
  fx.shape(disc, {
    name: 'beacon', facing: 'upright',
    pos: u => [x(u) + half * 0.72 * stretch(u), 0, bow(u) + 0.06 * show(u)],
    size: u => show(u) * half * weight * (1.95 + 0.52 * stretch(u)),
    color: 'accent', color2: 'core', glow: 0.75, p: { hole: -0.15 },
  });

  const n = Math.max(2, Math.round(count * k * (calm ? 0.55 : 1)));
  for (let i = 0; i < n; i++) {
    const order = (i + 0.5) / n;
    const delay = lag * order;
    const phase = fx.rand.angle();
    const radius = size * fx.rand.range(0.88, 1.14) * Math.sqrt(k) * (1 + 0.15 * fx.look.solid);
    const lane = fx.rand.range(0.55, 1.1) * (i % 2 ? 1 : -1);
    const beat = fx.rand.range(0.84, 1.13) * blinks;
    // Each lantern flies on its own side of the stroke's plane: nearer the viewer on one side of
    // the flock, further back on the other, swinging out in depth over its arc and bobbing with
    // every beat. Its card banks a little toward its lane and its height, so the swarm is really
    // spread through space rather than lying on one sheet.
    const depth = fx.rand.range(0.42, 0.95) * (i % 2 ? 1 : -1) * spread;
    const yaw = lane * 0.14 + 0.05 * Math.sin(phase);
    const pitch = 0.1 * Math.cos(phase);
    const facing: Vec3 = [Math.sin(yaw), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const blink = (u: number) => calm ? 0.72 : (0.5 + 0.5 * Math.cos(phase + TAU * beat * u)) ** 2;
    const catchUp = (u: number) => travel(u - delay);
    const scale = (u: number) => ease.outCubic(clamp01((u - delay * 0.52) / 0.13)) *
      ease.inOut(clamp01((0.77 + 0.17 * order - u) / 0.22));
    fx.shape(lanternBug, {
      name: 'fireflies', color: i % 3 === 1 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.52,
      facing,
      pos: u => {
        const t = catchUp(u);
        const arc = Math.sin(Math.PI * t);
        const flutter = calm ? 0 : Math.sin(phase + 10 * u);
        const along = distance * (t - 1) + half * (0.5 - order) * (1.4 - 0.96 * arc);
        const lift = spread * (0.42 + 0.81 * arc + 0.19 * flutter);
        const wobble = calm ? 0 : Math.sin(phase + 7 * u);
        return [
          along + 0.09 * flutter,
          lane < 0 ? lane * lift - 0.17 - radius * 0.64 : 0.16 + lane * lift + 0.56 * half * (1 - arc),
          depth * (0.42 + 0.82 * arc) + 0.1 * spread * wobble,
        ];
      },
      size: u => 1.45 * radius * scale(u) * (0.78 + 0.28 * blink(u)),
      rot: u => calm ? 0 : -0.52 * Math.sin(Math.PI * catchUp(u)) + 0.25 * Math.sin(phase + 11 * u),
      p: { pulse: blink, flap: u => calm ? 0.6 : 0.5 + 0.5 * Math.sin(phase + 38 * u) },
    });
  }
  fx.sound('sparkle', { at: fx.duration * (slide + 0.055), volume: 0.23, pitch: 1.22 });
}

export default defineEffect({
  id: 'ui.tab-fireflies', title: 'Fireflies trailing selected tab', category: 'ui',
  use: 'Play at the new tab’s underline when selection moves right, or mirror horizontally for a move left.',
  find: {
    en: ['fireflies trailing selected tab', 'blinking firefly tab indicator', 'glowing bugs following menu selection', 'sliding navigation underline'],
    zh: ['萤火虫跟随选中标签', '标签切换萤火虫拖尾', '菜单选择发光小虫', '滑动选项卡下划线'],
  },
  kind: 'flock', objects: ['tabs'], events: ['ui.select'], timing: 'once', duration: 1.2,
  extent: 2.62, center: [-1.45, 0], extentMax: 3.55,
  params: {
    distance: { default: 2.9, min: 2.35, max: 3.65, about: 'Distance between the old and new tab centres.' },
    width: { default: 1.04, min: 0.72, max: 1.22, about: 'Half width of the tab and its selection stroke.' },
    weight: { default: 0.11, min: 0.07, max: 0.16, about: 'Thickness of the underline and label shoulders.' },
    slide: { default: 0.4, min: 0.26, max: 0.5, about: 'Fraction of the play spent sliding between tabs.' },
    count: { default: 8, min: 4, max: 12, about: 'Number of fireflies following the selection.' },
    size: { default: 0.345, min: 0.24, max: 0.43, about: 'Half span of a firefly with its halo.' },
    spread: { default: 0.64, min: 0.32, max: 0.95, about: 'Height of the flight arcs above and below the stroke.' },
    lag: { default: 0.3, min: 0.15, max: 0.37, about: 'Fraction of the play by which the last firefly trails the stroke.' },
    blinks: { default: 2.5, min: 1.2, max: 3, about: 'Lantern pulses over the flight.' },
  },
  variants: {
    orchard: { about: 'A loose, slow flight of large golden lanterns for a garden menu.', colors: ['#a1d953', '#537b57', '#ffca33'], params: { count: 5, size: 0.38, spread: 0.89, slide: 0.49 } },
    quickSwitch: { about: 'A tight burst of small cool lights for quick navigation.', speed: 1.38, colors: ['#61cbff', '#634cce', '#81fff5'], params: { lag: 0.16, slide: 0.27, spread: 0.35, size: 0.25, count: 10 } },
    bareTrail: { about: 'A long pink wake over an existing tab bar without extra label frames.', parts: { tabs: { off: true } }, colors: ['#ee67ab', '#8c54b5', '#ffb692'], params: { lag: 0.37, weight: 0.08, count: 11 } },
  },
  build, reduced: build,
});
