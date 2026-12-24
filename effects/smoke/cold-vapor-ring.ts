import { defineEffect, ease, fade } from '../../core/index.ts';
import { coldVaporBank } from '../../shapes/cold-vapor-bank.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function exhale(fx: Builder, calm: boolean) {
  const { radius, thickness, folds, roll, expansion, count, fleckSize } = fx.p as Record<'radius' | 'thickness' | 'folds' | 'roll' | 'expansion' | 'count' | 'fleckSize', number>;
  const reach = radius * Math.sqrt(fx.intensity);
  const box = reach * (1 + thickness * 1.65);
  const flat = fx.look.solid > 0;
  const front = (u: number) => calm ? 0.69 + 0.16 * ease.out(u) : 0.12 + 0.88 * (1 - Math.pow(1 - u, expansion));
  const envelope = fade(0.09, 0.54);
  // The trailing condensation rolls more slowly and tears apart before the leading bank.
  for (const wake of [true, false]) {
    const start = wake ? 0.075 : 0;
    const life = wake ? 1.08 : 1.38;
    const clock = (u: number) => (start + life * u) / 1.38;
    fx.shape(coldVaporBank, {
      name: wake ? 'wisps' : 'vapor', space: 'ground', at: start, dur: life, size: box,
      color: wake ? 'secondary' : 'primary', color2: wake ? 'primary' : 'secondary', color3: wake ? 'accent' : 'core',
      glow: wake ? 0.06 : 0.18,
      alpha: flat ? u => envelope(Math.min(1, u / 0.9)) : u => envelope(u) * (wake ? 0.78 : 1),
      p: {
        radius: u => reach * front(clock(u)) * (wake ? 0.78 : 1) / box,
        width: u => reach * thickness * (wake ? 0.78 : 1) * (0.34 + 0.66 * ease.out(Math.min(1, u * 3))) / box,
        folds: folds * (wake ? 1.4 : 1), roll: roll * (calm ? 0.16 : 1) * (wake ? -1 : 1),
        dissolve: u => (flat ? 1.25 : 0.76) * (1 - envelope(u)) + (wake ? 0.15 : 0),
      },
    });
  }
  // Condensation travels out with the pressure wave, becoming visible only once frozen.
  for (let i = 0; i < 3; ++i) {
    const at = i * 0.045;
    const drag = 0.7 + expansion * 0.72;
    const speed = reach * drag * (calm ? 0.72 : 1.12);
    fx.sprites({
      name: 'rime', space: 'ground', at, sprite: 'shard', count: count * fx.intensity / 3,
      life: [0.68, 1.17], speed: [speed * 0.93, speed * 1.15], drag,
      size: [fleckSize * 0.65, fleckSize], aspect: [1.1, 1.8], sizeOver: fade(calm ? 0.6 : 0.34, 0.58),
      color: ['accent', 'core', 'primary'], glow: 0.32,
    });
  }
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'smoke.cold-vapor-ring',
  title: 'Expanding cold vapor ring',
  category: 'smoke',
  use: 'Place at the source of a frost burst to send a hollow circle of rolling mist across the ground.',
  find: {
    en: ['cold vapor circle expanding', 'expanding cold vapour ring', 'frost mist shockwave', 'dry ice fog ripple', 'icy pressure wave'],
    zh: ['寒气环形扩散', '冰雾冲击波', '干冰雾圈', '向外扩张的冷气圈'],
  },
  events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 1.4, extent: 2.85, extentMax: 4.15,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 2.15, min: 1.4, max: 2.95, about: 'Distance the vapor front travels from the center.' },
    thickness: { default: 0.19, min: 0.11, max: 0.24, about: 'Thickness of the fog bank relative to its reach.' },
    folds: { default: 4.1, min: 2, max: 7, about: 'Density of rolling lobes around the circle.' },
    roll: { default: 1.2, min: 0.3, max: 2.4, about: 'How far the mist curls over itself as it spreads.' },
    expansion: { default: 2.7, min: 1.55, max: 4, about: 'How quickly the circle opens before slowing down.' },
    count: { default: 36, min: 12, max: 72, about: 'Number of loose ice flecks shed by the moving rim.' },
    fleckSize: { default: 0.067, min: 0.04, max: 0.105, about: 'Size of the largest drifting ice flecks.' },
  },
  variants: {
    dryIce: { about: 'A thick slow spill of fog from a cold vent without flying ice.', speed: 0.72, params: { thickness: 0.24, expansion: 1.65, folds: 2.6 }, parts: { rime: { off: true } }, colors: ['#91c5da', '#4c72ae', '#d9faff'] },
    snapFreeze: { about: 'A thin, fast wave that throws a shower of bright ice crystals.', speed: 1.38, params: { expansion: 3.9, thickness: 0.12, count: 66, fleckSize: 0.09 }, colors: ['#52dcff', '#2464df', '#bfffff'] },
    ghostMist: { about: 'A violet chill with a turbulent edge for a spectral arrival.', scale: 0.8, params: { folds: 6.4, roll: 2.2, count: 15 }, colors: ['#bc95ff', '#673cbe', '#83fff0'] },
    iceCoreRings: {
      about: 'Bright white and pale-blue rings snap open and settle as clean concentric bands of glowing ice.',
      speed: 0.82, glow: 1.45, saturation: 1.15,
      params: { radius: 2.35, thickness: 0.2, folds: 2, roll: 0.3, expansion: 3.9, count: 20, fleckSize: 0.05 },
      colors: ['#e4fbff', '#1f94ff', '#ffffff'],
      parts: { wisps: { size: 0.86 }, rime: { size: 0.8 } },
    },
  },
  build(fx) { exhale(fx, false); },
  reduced(fx) { exhale(fx, true); },
});
