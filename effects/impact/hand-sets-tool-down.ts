import { defineEffect } from '../../core/index.ts';
import { benchWrench, workGlove } from '../../shapes/bench-wrench.ts';

const duration = 1.65;

function stepBetween(u: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function placement(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { height, tilt, reach, grip, contact, count, spread } = fx.p as Record<
      'height' | 'tilt' | 'reach' | 'grip' | 'contact' | 'count' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const size = 1.85 * k;
    const travel = calm ? 0.38 : 1;
    const angle = tilt * travel;
    const approach = (u: number) => 1 - stepBetween(u, 0.025, contact);
    const turn = (u: number) => angle * approach(u);
    const lift = (u: number) => height * travel * approach(u);
    const release = (u: number) => stepBetween(u, contact + 0.025, contact + 0.215);
    const withdraw = (u: number) => stepBetween(u, contact + 0.165, contact + 0.405);
    const vanish = (u: number) => 1 - stepBetween(u, 0.74, 0.975);
    const at = duration * contact;

    // Carry both pieces down together: the wrench spans the bench, the glove stands over it.
    fx.motion(seconds => [0, size * lift(seconds / duration)]);
    fx.shape(benchWrench, {
      name: 'wrench', space: 'ground', dur: duration, size: u => size * vanish(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { lift: 0, turn, reach, shine: u => -1 + 2 * stepBetween(u, contact + 0.07, contact + 0.37) },
    });
    fx.shape(workGlove, {
      name: 'glove', dur: duration, size: u => 1.1 * size * vanish(u) * (1 - stepBetween(u, contact + 0.405, contact + 0.42)),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { lift: u => 0.35 * travel * release(u) - 0.032 * grip * (1 - release(u)), turn, span: grip,
        open: release, withdraw },
      alpha: u => 1 - stepBetween(u, contact + 0.39, contact + 0.405),
    });

    // A pair of short fans at the bit and socket mark the instant of contact.
    for (const side of [-1, 1]) {
      const x = size * reach * (side < 0 ? -0.56 : 0.60);
      const y = side < 0 ? 0 : size * 0.047;
      const rays = Math.max(1, Math.round(count * k));
      for (let i = 0; i < rays; ++i) {
        const a = -0.38 + 1.07 * ((i + 0.5 + fx.rand.range(-0.13, 0.13)) / rays);
        const len = size * spread * (0.74 + 0.26 * Math.sin(Math.PI * (i + 0.5) / rays)) * (calm ? 0.6 : 1);
        fx.ribbon({
          name: 'ticks', space: 'ground', at: at + (side > 0 ? 0.035 : 0), dur: 0.29,
          path: (s, u) => {
            const r = size * 0.12 + len * (1 - (1 - u) ** 3) * (0.22 + 0.78 * s);
            return [x + side * Math.cos(a) * r, y + Math.sin(a) * r];
          },
          width: u => size * 0.09 * (1 - u * u), taper: s => 1 - 0.52 * s,
          color: ['accent', 'primary', 'core'], glow: 0.36,
        });
      }
    }
    fx.signal('placed', at);
    fx.sound('hit', { at });
    fx.feel({ at, shake: 0.045 });
  };
}

export default defineEffect({
  id: 'impact.hand-sets-tool-down',
  title: 'Hand sets tool down',
  category: 'impact',
  use: 'Play at the workbench surface when a gloved hand lays down a wrench and lets go.',
  find: {
    en: ['hand sets tool down', 'put down a wrench', 'lay spanner on bench', 'gloved fingers release tool', 'finish repair'],
    zh: ['手放下工具', '放下扳手', '手套松开工具', '把扳手放在工作台上', '完成维修'],
  },
  events: ['hit.light'],
  timing: 'once', duration, center: [0, 0.42], extent: 1.9, extentMax: 2.25,
  kind: 'figure', objects: ['wrench', 'glove'],
  params: {
    height: { default: 0.31, min: 0.16, max: 0.35, about: 'How far the hand lowers the wrench to the bench.' },
    tilt: { default: 0.19, min: -0.27, max: 0.32, about: 'Angle of the wrench in radians before the wrist levels it.' },
    reach: { default: 1, min: 0.79, max: 1.13, about: 'Length of the shank between jaw and socket.' },
    grip: { default: 1, min: 0.81, max: 1.17, about: 'Size of the glove around the handle.' },
    contact: { default: 0.33, min: 0.22, max: 0.39, about: 'Fraction of the action spent lowering the tool before contact.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of contact marks at each end of the tool.' },
    spread: { default: 0.25, min: 0.14, max: 0.39, about: 'How far the contact marks travel along the bench.' },
  },
  variants: {
    delicate: { about: 'A small precision wrench is eased down with barely a tap.', scale: 0.78, speed: 0.84,
      params: { reach: 0.8, grip: 0.86, tilt: -0.08, height: 0.17, count: 1, contact: 0.39 } },
    heavy: { about: 'A bulky shop glove sets down a long wrench with a broad clank.',
      colors: ['#b7c9d9', '#385469', '#ed8728'], params: { grip: 1.16, reach: 1.12, count: 5, spread: 0.38, contact: 0.26 } },
    quickRelease: { about: 'The wrist tips the other way and quickly releases a bright tool.', speed: 1.32,
      colors: ['#ffd65a', '#634773', '#47ccc6'], params: { tilt: -0.26, contact: 0.23, reach: 0.89, count: 2 } },
  },
  build: placement(false),
  reduced: placement(true),
});
