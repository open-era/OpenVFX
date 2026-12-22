import { clamp01, defineEffect } from '../../core/index.ts';
import { hiddenBough, clutchEgg } from '../../shapes/nest-camouflage.ts';

const duration = 2.8;
function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'nature.nest-camouflage', title: 'Nest blends into a branch', category: 'nature',
  use: 'Place at the centre of a bird nest when its weave takes on the grain of the supporting limb and hides the clutch.',
  find: {
    en: ['nest camouflage blends into branch', 'bird nest hidden in tree bark', 'camouflaged eggs', 'woven nest disappears into a bough', 'bark creeps over nest'],
    zh: ['鸟巢伪装融入树枝', '树皮遮住鸟窝', '鸟蛋隐蔽', '枝头的巢变成树瘤'],
  },
  events: ['pickup.item'], timing: 'once', duration, extent: 2.7, extentMax: 3.16,
  kind: 'creep', objects: ['branch', 'leaves', 'nest', 'eggs', 'weave'], elemental: true,
  params: {
    span: { default: 2.6, min: 2.28, max: 3.04, about: 'Half length of the supporting bough.' },
    bark: { default: 0.32, min: 0.23, max: 0.43, about: 'Thickness of the wood below the nest.' },
    radius: { default: 1.16, min: 0.92, max: 1.34, about: 'Half width of the nest opening.' },
    depth: { default: 1, min: 0.8, max: 1.18, about: 'Distance from the rim to the bottom of the weave.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of speckled eggs in the clutch.' },
    strands: { default: 10, min: 6, max: 15, about: 'Number of curved twigs across the basket.' },
    leafSize: { default: 0.48, min: 0.29, max: 0.59, about: 'Length of the leaves on the branch tips.' },
    spread: { default: 0.47, min: 0.31, max: 0.58, about: 'Fraction of the play spent spreading bark over the clutch.' },
  },
  variants: {
    oak: { about: 'A deep cup of straw on a thick oak limb closes slowly under russet bark.',
      colors: ['#b57942', '#563729', '#e4b452', '#fff3d6'], params: { bark: 0.42, depth: 1.16, spread: 0.57, strands: 14 } },
    willow: { about: 'A slender willow with long green leaves conceals a single egg.',
      colors: ['#89aa55', '#394837', '#d1de7b', '#effce1'], params: { bark: 0.23, count: 1, radius: 0.93, leafSize: 0.58 }, speed: 1.2 },
    birch: { about: 'Pale silver bark sweeps quickly over a broad shallow nest of four eggs.',
      colors: ['#c2d3df', '#52506a', '#dd894d', '#fff6c3'], params: { depth: 0.81, count: 4, radius: 1.32, spread: 0.32 } },
  },
  build(fx) {
    const { span, bark, radius, depth, count, strands, leafSize, spread } = fx.p as Record<
      'span' | 'bark' | 'radius' | 'depth' | 'count' | 'strands' | 'leafSize' | 'spread', number>;
    const phase = fx.rand.range(-2, 2);
    const k = Math.sqrt(fx.intensity);
    const close = (u: number) => 1 - smooth((u - 0.81) / 0.16);
    const size = (u: number) => k * smooth(u / 0.105) * close(u);
    const cover = (u: number) => smooth((u - 0.19) / spread);
    const surface = { span, radius, depth, bark, phase, cover };
    const box = [(u: number) => span * size(u), (u: number) => 1.95 * size(u)] as const;
    const lip = depth - 0.39;

    for (const side of [-1, 1]) {
      const x = side * span * 0.52;
      const y = -0.52 + 0.13 * x + 0.065 * Math.sin(x * 3.1 + phase);
      const climb = side < 0 ? 1.27 : 0.95;
      const shoot = (s: number) => x + side * span * (0.21 * s + 0.065 * s * s);
      const rise = (s: number) => y + climb * (s + 0.09 * Math.sin(5 * s));
      const shootZ = (s: number) => -0.06 + side * (0.26 * s + 0.12 * s * s);
      fx.ribbon({ name: 'branch', dur: duration, alpha: close, segments: 12, color: ['secondary', 'secondary', 'primary'],
        path: (s, u) => [shoot(s) * size(u), rise(s) * size(u), shootZ(s) * size(u)],
        width: u => bark * 0.56 * size(u), taper: s => 1 - 0.93 * s });
      for (let j = 0; j < 4; j++) {
        const t = 0.46 + 0.18 * j;
        const angle = [0.02, 1.78, 0.44, 1.18][j]! + fx.rand.range(-0.18, 0.18);
        const len = leafSize * fx.rand.range(0.8, 1.1);
        const leafDirZ = (j % 2 === 0 ? 1 : -1) * 0.58;
        const bend = (u: number) => angle + (fx.reduced ? 0 : 0.21 * Math.sin(Math.PI * cover(u)) * side);
        fx.ribbon({ name: 'leaves', dur: duration, alpha: close, segments: 10, color: j % 2 ? ['secondary', 'primary', 'primary'] : ['primary', 'accent'],
          path: (s, u) => [(shoot(t) + side * len * Math.cos(bend(u)) * s) * size(u),
            (rise(t) + len * (Math.sin(bend(u)) * s + 0.095 * Math.sin(s * Math.PI))) * size(u),
            (shootZ(t) + leafDirZ * len * s) * size(u)],
          width: u => len * 0.46 * size(u), taper: s => Math.sin(Math.PI * s) ** 0.83 });
      }
    }
    fx.shape(hiddenBough, { name: 'branch', facing: 'upright', pos: u => [0, 0, -0.08 * size(u)],
      dur: duration, size: box, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...surface, layer: 0 } });
    fx.shape(hiddenBough, { name: 'nest', facing: 'upright', pos: u => [0, 0, -0.01 * size(u)],
      dur: duration, size: box, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...surface, layer: 1 } });

    const eggs = Math.round(count);
    for (let i = 0; i < eggs; i++) {
      const z = (i - (eggs - 1) * 0.5) * 1.42 / Math.max(eggs, 2.6);
      const tilt = -z * 0.56 + fx.rand.range(-0.16, 0.16);
      const r = Math.min(0.34, 0.85 * radius / eggs) * fx.rand.range(0.93, 1.04);
      const hide = (u: number) => smooth((cover(u) - 0.29 - 0.12 * z) / 0.32);
      const shell = (u: number) => r * (1 - hide(u)) * size(u);
      const eggDepth = 0.06 + 0.07 * Math.sin(i * 1.9 + 0.4);
      fx.shape(clutchEgg, { name: 'eggs', facing: 'upright', dur: duration, size: [shell, u => shell(u) * 1.42], rot: tilt,
        pos: u => [z * radius * size(u), (lip + r * (0.38 - 0.92 * hide(u)) + z * 0.05) * size(u), eggDepth * size(u)],
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0, p: { spots: fx.rand.range(0.8, 1.5) } });
    }
    const n = Math.round(strands);
    for (let i = 0; i < n; i++) {
      const row = i / (n - 1);
      const bow = fx.rand.range(0.12, 0.24);
      const skew = fx.rand.range(-0.15, 0.15);
      const w = radius * (1.12 - 0.43 * row * row) * fx.rand.range(0.92, 1.05);
      const away = (u: number) => 1 - smooth((cover(u) - 0.39 + 0.36 * row) / 0.23);
      fx.ribbon({ name: 'weave', dur: duration, alpha: close, segments: 16, color: i % 3 === 1 ? ['secondary', 'primary', 'secondary'] : ['accent', 'core', 'accent'],
        path: (s, u) => {
          const z = 2 * s - 1;
          const y = lip - 0.19 - row * (depth - 0.21) + bow * z * z + skew * z + 0.038 * Math.sin(z * 6 + i);
          const cupZ = 0.02 + (0.34 * radius * (1 - z * z) + 0.05 * (1 - row)) * (0.6 + 0.4 * away(u));
          return [w * z * size(u) * (0.78 + 0.22 * away(u)), y * size(u), cupZ * size(u)];
        }, width: u => (0.107 - row * 0.04) * size(u) * away(u), taper: s => 0.25 + 0.75 * Math.sin(s * Math.PI) ** 0.45 });
    }
    fx.shape(hiddenBough, { name: 'camouflage', facing: 'upright', pos: u => [0, 0, 0.09 * size(u)],
      dur: duration, size: box, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { ...surface, layer: 2 } });
    fx.sound('hit', { at: 0.23, volume: 0.08, pitch: 1.27 });
    fx.sound('whoosh', { at: duration * (0.19 + spread * 0.24), volume: 0.2, pitch: 0.83 });
  },
});
