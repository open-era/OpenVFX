import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { landingVelvet } from '../../shapes/landing-velvet.ts';

type Controls = 'width' | 'height' | 'folds' | 'drop' | 'travel' | 'ripple' | 'braid' | 'dust';

function build(fx: Fx<Controls>): void {
  const { width, height, folds, drop, travel, ripple, braid, dust } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const seconds = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const close = (u: number) => 1 - ease.inOut(clamp01((u - 0.76) / 0.2));
  const gather = (u: number) => 1 - ease.inOut(clamp01((u - 0.87) / 0.09));
  // The fly line pays out to the cue. Once the braid seats, the wave runs
  // independently of the rigging and its amplitude falls on the way up.
  const lead = (u: number) => clamp01(u * seconds / drop);
  const age = (u: number) => (u * seconds - drop) / travel;
  const lift = (u: number) => (calm ? 0.17 : 0.76) * (1 - lead(u) ** 1.7);
  const power = (u: number) => ripple * (calm ? 0.22 : 1) * Math.min(1.3, k)
    * clamp01(age(u) * 13) * (1 - 0.42 * clamp01(age(u))) * (1 - clamp01((age(u) - 0.9) / 0.36));
  const half = width / 2;
  const contact = (u: number) => 0.38 + 0.62 * lead(u) ** 3;
  fx.shape(disc, {
    name: 'shadow', space: 'ground', color: 'dark', color2: 'secondary', glow: 0,
    size: [u => half * 1.19 * gather(u), u => (0.07 + 0.16 * contact(u)) * close(u)],
    p: { hole: -0.1, radius: 0.94, bloom: 0 }, alpha: u => 0.92 * contact(u),
  });
  const surface = {
    pos: (u: number): [number, number] => [0, height * 0.5 * close(u)],
    size: [(u: number) => half / 0.91 * gather(u), (u: number) => height / 1.88 * close(u)] as const,
    glow: 0,
  };
  const cloth = { lift, folds: Math.round(folds), phase, front: age, power, braid, cut: (u: number) => 0.83 + 0.17 * close(u) };
  fx.shape(landingVelvet, {
    ...surface, name: 'pleats', color: 'primary', color2: 'secondary', color3: 'accent', p: cloth,
  });
  fx.shape(landingVelvet, {
    ...surface, name: 'hem', color: 'accent', color2: 'core', p: { ...cloth, trim: 1 },
  });
  fx.field({
    name: 'lint', at: drop, emit: 0.07, count: Math.round(dust * fx.intensity), sprite: 'mote',
    from3d: { shape: 'box', at: [0, 0.045, 0], w: width * 0.98, h: 0.07, d: 0.42 },
    dir: Math.PI / 2, spread: 2.6, tilt: 0.36, speed: calm ? 0.45 : [0.9, 2.15], drag: 2.4,
    gravity: 4.5, life: [0.18, 0.43], size: [0.028, 0.063], sizeOver: u => (1 - u * u),
    color: ['core', 'accent', 'secondary'], glow: 0.24,
  });
  fx.signal('land', drop);
  fx.sound('sweep', { at: drop * 0.22, pitch: 0.72, volume: 0.26 });
  fx.sound('hit', { at: drop, pitch: 0.56, volume: 0.32 });
}

export default defineEffect({
  id: 'ambient.curtain-landing', title: 'Stage curtain landing ripple', category: 'ambient',
  use: 'Place at stage floor centre as the curtain drops, so its weighted hem sends a ripple up the velvet folds.',
  find: {
    en: ['stage curtain ripples on landing', 'theatre drape hits the floor', 'weighted hem touchdown', 'velvet curtain drop', 'wave up fabric folds'],
    zh: ['舞台幕布落地泛起波纹', '剧院落幕', '帷幕下摆触地', '天鹅绒褶皱向上波动'],
  },
  events: ['scene.change'], kind: 'deform', objects: ['pleats', 'hem'],
  timing: 'once', duration: 2.2, extent: 2.78, extentMax: 3.48, center: [0, 1.72],
  params: {
    width: { default: 4.8, min: 3.2, max: 6, about: 'Width across the stage in units.' },
    height: { default: 3.6, min: 2.6, max: 4.4, about: 'Height from the boards to the fly rail.' },
    folds: { default: 8, min: 4, max: 12, about: 'Number of gathered velvet pleats.' },
    drop: { default: 0.55, min: 0.34, max: 0.74, about: 'Seconds until the hem touches down.' },
    travel: { default: 0.68, min: 0.42, max: 0.82, about: 'Seconds for the wave to reach the top.' },
    ripple: { default: 1, min: 0.35, max: 1.38, about: 'Depth of the buckling fold at impact.' },
    braid: { default: 0.067, min: 0.04, max: 0.11, about: 'Width of the double braid as a fraction of curtain height.' },
    dust: { default: 26, min: 8, max: 52, about: 'Loose fibres shaken free at touchdown.' },
  },
  variants: {
    opera: { about: 'A broad crimson house curtain with deep folds and heavy gold braid.',
      colors: ['#b81938', '#490e28', '#f7b54c', '#fff1bb'], params: { folds: 6, width: 5.8, braid: 0.1, travel: 0.81 } },
    scrim: { about: 'A fine silver scrim settles lightly with barely a tremor.',
      colors: ['#aecddd', '#41608a', '#d9f6fd'], params: { folds: 12, ripple: 0.42, braid: 0.04, drop: 0.72, dust: 9 } },
    slam: { about: 'A short drop buckles sharply and kicks up a cloud of lint.',
      params: { height: 2.8, width: 3.6, drop: 0.34, ripple: 1.38, travel: 0.46, dust: 52, folds: 5 } },
  },
  build, reduced: build,
});
