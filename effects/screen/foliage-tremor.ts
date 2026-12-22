import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { canopyGlints, foliageLens, leafSpray } from '../../shapes/foliage-tremor.ts';

type Param = 'tremor' | 'rate' | 'reach' | 'breadth' | 'leaves' | 'spread' | 'glints';

function build(fx: Fx<Param>) {
  const { tremor, rate, reach, breadth, leaves, spread, glints } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const strength = Math.min(1.45, Math.sqrt(fx.intensity));
  const phase = fx.rand.angle();
  const pulse = (u: number) => ease.smooth(clamp01(u / 0.085)) * (1 - ease.out(clamp01((u - 0.085) / 0.55)));
  const amount = (u: number) => calm ? 0 : tremor * strength * pulse(u);
  // Let the vibration slow as it damps so it cannot lock to a stepped theme's frame rate.
  const cycle = (u: number) => u * (1.08 - 0.26 * u) * rate * fx.duration * 2 * Math.PI;
  const x = (u: number) => amount(u) * (0.65 * Math.sin(cycle(u) + phase) + 0.35 * Math.sin(1.53 * cycle(u)));
  const y = (u: number) => amount(u) * (0.53 * Math.cos(1.29 * cycle(u)) + 0.19 * Math.sin(0.61 * cycle(u) + phase));
  const appear = (u: number, lag: number) => ease.smooth(clamp01((u - lag) / (calm ? 0.26 : 0.14)))
    * (1 - ease.smooth(clamp01((u - 0.5 - lag) / 0.38)));

  if (!calm) {
    fx.post(foliageLens, { name: 'tremble', fallback: 'none', p: { x, y } });
    fx.feel({ at: 0.045, shake: 7 * tremor });
    fx.feel({ at: 0.21, shake: 3 * tremor });
  }
  fx.post(canopyGlints, {
    name: 'tremble', color: 'accent', color2: 'core', alpha: u => 0.74 * appear(u, 0.02),
    p: { seed: fx.rand.range(1, 80), x: u => -2 * x(u), y: u => -2 * y(u), size: glints * strength },
  });
  // The far branches track the scene. Near tips flex a little after their stems reverse.
  const branches = [[-1, -0.81, 0.48, 0.73], [1, 0.78, -0.34, 0.87],
    [-1, 0.72, -0.43, 1], [1, -0.69, 0.57, 0.92]] as const;
  for (let i = 0; i < branches.length; i++) {
    const [side, height, slope, length] = branches[i]!;
    const near = i >= 2;
    const lag = 0.018 * i;
    const parallax = near ? 2.45 : 1.55;
    fx.post(leafSpray, {
      name: near ? 'nearLeaves' : 'farLeaves', color: 'secondary', color2: near ? 'primary' : 'accent',
      color3: near ? 'accent' : 'primary', alpha: u => (near ? 1 : 0.81) * appear(u, lag),
      p: {
        side, height: height + fx.rand.range(-0.08, 0.08), slope: slope + fx.rand.range(-0.14, 0.14),
        seed: fx.rand.range(1, 80), blades: Math.round(leaves), fork: spread,
        reach: reach * length * (0.85 + 0.15 * strength), width: breadth * length * strength,
        x: u => -parallax * x(u), y: u => -parallax * y(u),
        bend: u => (near ? 4 : 2) * y(Math.max(0, u - 0.028)) * side,
      },
    });
  }
  fx.sound('whoosh', { at: 0.04, pitch: 1.52, volume: 0.21 });
}

export default defineEffect({
  id: 'screen.foliage-tremor', title: 'Fine screen shake through leaves', category: 'screen',
  use: 'Play at screen centre when a distant impact briefly rattles the view from behind leafy cover.',
  find: {
    en: ['fine screen shake through leaves', 'camera tremor through foliage', 'slight screen jitter behind branches', 'shivering leaf foreground', 'subtle camera shake in bushes'],
    zh: ['透过树叶的轻微屏幕震动', '枝叶间的镜头微颤', '灌木丛后镜头抖动', '树叶前景震颤'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 0.94, extent: 4, needs: ['scene-image'],
  kind: 'jolt', objects: ['farLeaves', 'nearLeaves'],
  params: {
    tremor: { default: 0.006, min: 0.002, max: 0.01, about: 'Maximum scene displacement as a fraction of the frame height.' },
    rate: { default: 11, min: 6, max: 15, about: 'Main camera oscillations per second before the tremor settles.' },
    reach: { default: 0.64, min: 0.44, max: 0.8, about: 'Length of the longest twig in half-frame units.' },
    breadth: { default: 0.094, min: 0.055, max: 0.13, about: 'Width of the folded leaf blades and their stems.' },
    leaves: { default: 6, min: 4, max: 8, about: 'Number of leaves attached to each branch.' },
    spread: { default: 1, min: 0.63, max: 1.32, about: 'Angle the leaves fan out from each twig.' },
    glints: { default: 0.075, min: 0.04, max: 0.13, about: 'Radius of the out-of-focus light between leaves.' },
  },
  variants: {
    undergrowth: { about: 'Broad overlapping leaves close around a low jungle viewpoint.',
      colors: ['#5cab55', '#104836', '#d1df6a'], params: { reach: 0.78, breadth: 0.13, leaves: 8, spread: 1.2 } },
    willow: { about: 'Long narrow silver leaves barely quiver around an open view.',
      colors: ['#84c2af', '#213853', '#ecf6c0'], params: { breadth: 0.055, spread: 0.66, tremor: 0.004, rate: 8, leaves: 5 }, speed: 0.82 },
    autumnShock: { about: 'A brisk rattle through sparse copper foliage catches large patches of sunlight.',
      colors: ['#e18323', '#782e26', '#ffd271'], params: { reach: 0.52, glints: 0.13, tremor: 0.01, leaves: 4 }, speed: 1.18 },
    birchSteam: { about: 'Small pale birch leaves quiver gently around soft white pools of rising steam.',
      colors: ['#b6d473', '#33605a', '#eaf4f0', '#f7fbf6'],
      params: { reach: 0.56, breadth: 0.07, leaves: 8, spread: 0.84, glints: 0.13, tremor: 0.0035, rate: 14 }, speed: 0.9 },
  },
  build, reduced: build,
});
