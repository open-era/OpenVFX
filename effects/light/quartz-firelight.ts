import { defineEffect } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { facetStar, quartzFlame, quartzPoint, quartzReflection } from '../../shapes/quartz-firelight.ts';

const turn = 2 * Math.PI;
const close = { size: (u: number) => Math.max(0, 1 - (u / 0.8) ** 2) };

export default defineEffect({
  id: 'light.quartz-firelight',
  title: 'Firelight on quartz',
  category: 'light',
  use: 'Place at the foot of a quartz outcrop to catch a nearby flame in its facets until the light goes out.',
  find: {
    en: ['warm flame glinting on quartz', 'firelight on crystal', 'torch reflected in gemstone', 'flickering cave crystals', 'golden glints on mineral facets'],
    zh: ['火光映照石英', '水晶上的火焰倒影', '洞穴晶簇', '宝石棱面闪光', '温暖火光'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 3, release: 0.52, attack: 0,
  extent: 1.58, extentMax: 2.12, center: [0, 0.88],
  elemental: true, kind: 'glow', objects: ['quartz'], needs: ['light'],
  params: {
    height: { default: 1, min: 0.74, max: 1.28, about: 'Height multiplier for the crystals, measured from their shared foot.' },
    spread: { default: 1, min: 0.72, max: 1.3, about: 'How far the two smaller points fan away from the tall one.' },
    flameSize: { default: 0.84, min: 0.52, max: 1.08, about: 'Half height of the flame and reach of its light.' },
    sway: { default: 0.7, min: 0.15, max: 1.1, about: 'How far a draft bends the flame and its split reflection.' },
    glint: { default: 0.31, min: 0.16, max: 0.48, about: 'Length of each bright point where two faces meet.' },
    linger: { default: 0.4, min: 0.18, max: 0.78, about: 'How long each facet holds the light before it passes to the next.' },
    embers: { default: 8, min: 3, max: 20, about: 'Number of hot flecks carried off the flame per second.' },
  },
  variants: {
    candle: { about: 'A small sheltered candle flickers slowly against tightly grouped points.', speed: 0.72, params: { flameSize: 0.54, sway: 0.24, spread: 0.76, embers: 3, linger: 0.68 } },
    amethyst: { about: 'Tall amethyst points return a rose glimmer from a magical flame.', colors: ['#ab76ef', '#482875', '#ff9164', '#fff1cd'], params: { height: 1.26, glint: 0.43, spread: 1.17 } },
    bonfire: { about: 'A bright gust sends a shower of sparks past a low, broad bed of crystals.', params: { height: 0.76, spread: 1.26, flameSize: 1.06, sway: 1.06, embers: 19, linger: 0.23 }, speed: 1.2 },
  },
  build(fx) {
    const { height, spread, flameSize, sway, glint, linger, embers } = fx.p as Record<
      'height' | 'spread' | 'flameSize' | 'sway' | 'glint' | 'linger' | 'embers', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const breeze = sway * (fx.reduced ? 0.18 : 1);
    const lean = (u: number) => breeze * (0.74 * Math.sin(3 * turn * u + phase) + 0.26 * Math.sin(7 * turn * u));
    const heat = (u: number) => 0.64 + 0.29 * lean(u) + 0.07 * Math.cos(2 * turn * u + phase);
    const custom = fx.recoloured() || fx.look.element !== null;
    const hot = (name: string) => custom || fx.recoloured(name, true) ? 'primary' : 'gold';
    const foot = -0.57 * k;
    const f = flameSize * k;

    if (fx.look.solid > 0) {
      fx.shape(disc, { name: 'pool', space: 'ground', pos: [0.11 * k, 0], size: [1.2 * k, 0.17 * k],
        color: 'secondary', color2: hot('pool'), p: { radius: u => 0.81 + 0.12 * heat(u), hole: -0.1 }, close });
    } else {
      fx.shape(glow, { name: 'pool', space: 'ground', pos: [-0.08 * k, 0], size: [1.42 * k, 0.35 * k],
        color: 'secondary', color2: hot('pool'), alpha: u => 0.38 + 0.28 * heat(u), glow: 0.36, close });
    }
    fx.light({ name: 'pool', pos: [foot, f * 0.48], color: hot('pool'), radius: 1.85 * f,
      intensity: u => k * (0.52 + heat(u)), close: { alpha: u => Math.max(0, 1 - 2 * u) } });
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'flame', pos: [foot, 0.55 * f], size: u => f * (0.85 + 0.26 * heat(u)),
        color: hot('flame'), color2: hot('flame'), glow: 0.94, alpha: 0.53, close });
    }

    // The back spire, main prism and foreground point share a fire source but have different angles of incidence.
    const sink = { p: { remain: (u: number) => Math.max(0, 1 - u / 0.7) },
      size: (u: number) => Math.max(0, Math.min(1, (0.88 - u) / 0.18)) };
    const points = [
      [0.34 + 0.37 * spread, 0.06, 0.72, 0.35, -0.38 * spread],
      [0.32, 0, 1.08, 0.5, -0.09],
      [0.24 - 0.32 * spread, -0.07, 0.52, 0.28, 0.29 * spread],
    ] as const;
    for (const [i, point] of points.entries()) {
      const [x, y, length, width, tilt] = point;
      const a = tilt + 0.038 * Math.sin(phase + i);
      const cut = 0.31 + 0.08 * Math.sin(phase - 2 * i);
      const h = length * height * k, w = width * k;
      const ca = Math.cos(a), sa = Math.sin(a);
      const pos = [x * k - 0.84 * h * sa, y * k + 0.84 * h * ca] as const;
      const size = [w, h] as const;
      const shine = (u: number) => {
        const catchLight = 0.5 + 0.5 * Math.cos(turn * (u * 2 - i / 3) + phase + 0.38 * lean(u));
        return fx.reduced ? 0.38 + 0.25 * catchLight : catchLight ** (2.6 / linger);
      };
      fx.shape(quartzPoint, { name: 'quartz', pos, size, rot: a, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { remain: 1, cut, fire: heat }, glow: 0.04, close: sink });
      fx.shape(quartzReflection, { name: 'reflection', pos, size, rot: a, color: hot('reflection'), color2: 'core',
        p: { remain: 1, cut, fire: heat, lean, shine }, glow: 0.33, close: sink });
      // The far shoulder catches the return from the lit edge, against the darker side plane.
      const dx = 0.304 * w, dy = 0.315 * h;
      fx.shape(facetStar, { name: 'glints', pos: [pos[0] + ca * dx - sa * dy, pos[1] + sa * dx + ca * dy],
        size: u => k * glint * (i === 1 ? 1.58 : 1.12) * (0.12 + 1.06 * shine(u)), rot: u => a + 0.15 * lean(u),
        color: 'core', color2: hot('glints'), glow: 0.86, close: { size: u => Math.max(0, 1 - 3 * u) } });
    }
    const painted = custom || fx.recoloured('flame', true);
    fx.volume({ name: 'flame', material: 'fire', fallback: quartzFlame, pos: [foot, f * 0.78],
      size: [0.81 * f, u => f * (0.91 + 0.14 * heat(u))], thickness: 0.68, turbulence: breeze, density: 1.24,
      color: 'core', color2: painted ? 'accent' : 'gold', color3: painted ? 'primary' : 'bad',
      p: { heat, lean, curl: u => phase + turn * u * (fx.reduced ? 1 : 4) }, glow: 0.23, close });
    fx.sprites({ name: 'embers', sprite: 'spark', rate: embers * fx.intensity, life: [0.54, 1],
      from: { shape: 'disc', at: [foot, 0.61 * f], r: 0.17 * f },
      flight: { from3d: { shape: 'sphere', at: [foot, 0.61 * f, 0], r: 0.17 * f }, tilt: 0.18, flowZ: 0.16 },
      speed: [0.17 * f, 0.72 * f], gravity: -2.6 * f, drag: 0.72, dir: Math.PI / 2, spread: 1.48,
      size: [0.038 * k, 0.071 * k], aspect: [1.15, 1.9], sizeOver: u => Math.sin(Math.PI * u),
      color: ['core', hot('embers'), 'accent'], glow: 0.82, close: { size: u => Math.max(0, 1 - 3 * u) } });
    fx.sound('sparkle', { at: 0.12, volume: 0.16, pitch: 1.22 });
  },
});
