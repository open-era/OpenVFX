import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { tremblingVault } from '../../shapes/trembling-vault.ts';

type Controls = 'radius' | 'rise' | 'lift' | 'span' | 'ribs' | 'bevel' | 'crossing' | 'grit';

function build(fx: Fx<Controls>): void {
  const { radius, rise, lift, span, ribs, bevel, crossing, grit } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const R = radius * Math.sqrt(fx.intensity);
  const amplitude = lift * (calm ? 0.17 : 1);
  const key = -0.52 + fx.rand.next() * 0.44;
  const travel = (u: number) => (u * fx.duration - 0.32) / crossing;
  const front = (u: number) => -1.08 + 2.16 * travel(u);
  const show = (u: number) => ease.smooth(Math.min(1, u / 0.085, Math.max(0, (0.985 - u) / 0.17)));
  const size = (u: number) => R * show(u) / 0.76;
  fx.shape(tremblingVault, {
    name: 'roof', size, dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { front, rise, lift: amplitude, span, ribs: Math.round(ribs), bevel, key },
  });

  // Short contour strokes lead the crest and follow the recoil. Each samples the
  // deflected roof rather than translating a rigid arc through the crown.
  for (let i = 0; i < 3; i++) {
    const offset = [0, -1.08, -0.14][i]!;
    const clearance = [0.09, 0.075, 0.18][i]!;
    const length = span * [0.81, 0.57, 0.45][i]!;
    const strength = (u: number) => {
      const cx = front(u) + offset * span;
      return show(u) * ease.smooth(Math.max(0, Math.min(1, (1.06 - Math.abs(cx)) / 0.26)));
    };
    fx.ribbon({
      name: i === 1 ? 'recoil' : 'crest', dur: fx.duration, segments: 20,
      head: u => 0.5 + 0.5 * strength(u), tail: u => 0.5 - 0.5 * strength(u), alpha: strength,
      path(s, u) {
        const center = front(u) + offset * span;
        const a = Math.asin(Math.max(-0.94, Math.min(0.94, center))) + (s - 0.5) * length;
        const x = Math.sin(a);
        const z = (x - front(u)) / span;
        const push = amplitude * (Math.exp(-1.65*z*z) - 0.68*Math.exp(-2.8*(z+1.08)**2));
        const y = Math.cos(a) * rise + push;
        const r = R * show(u);
        return [r * x * (1 + clearance), r * (y + clearance * Math.cos(a) - 0.36)];
      },
      width: u => R * (i ? 0.049 : 0.078) * strength(u),
      taper: s => Math.sin(Math.PI * s) ** 0.7,
      color: i === 1 ? ['secondary', 'primary', 'accent'] : ['accent', 'core', 'primary'], glow: 0.22,
    });
  }

  // Free grains leave successive joints as each section kicks upwards.
  for (let i = 0; i < 7; i++) {
    const x = -0.87 + (i + fx.rand.next() * 0.5) * 0.267;
    const y = Math.sqrt(1 - x*x) * rise + amplitude * 0.72 - 0.36;
    const at = 0.32 + crossing * ((x + 1.08 - 0.23*span) / 2.16);
    const kick = R * (calm ? 0.34 : 1) * (0.95 + 2.35 * lift);
    fx.sprites({
      name: 'grit', at, sprite: 'shard', count: grit * fx.intensity, emit: 0.12,
      from: { shape: 'disc', at: [R * x, R * y], r: 0.046 * R },
      life: [0.32, 0.56], dir: Math.PI / 2 - 0.56*x, spread: 1.12,
      speed: [kick * 0.58, kick * 1.23], gravity: 3.85 * R, spin: [-5, 5],
      size: [R * 0.027, R * 0.052], sizeOver: u => Math.sin(Math.PI * (0.13 + u * 0.87)),
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
  }
  fx.sound('hit', { at: 0.32, pitch: 0.54, volume: 0.36 });
  fx.sound('hit', { at: 0.32 + crossing * 0.53, pitch: 0.61, volume: 0.23 });
  fx.feel({ at: 0.32 + crossing * 0.5, shake: 0.06 });
}

export default defineEffect({
  id: 'earth.dome-roof-tremor', title: 'Dome roof tremor', category: 'earth',
  use: 'Place at the centre of a domed building when a slow quake rolls from eave to eave and shakes grit loose.',
  find: {
    en: ['slow tremors across dome roof', 'cupola shaking', 'earthquake rippling through a vaulted roof', 'dome roof buckling', 'seismic wave across masonry'],
    zh: ['穹顶缓慢震动', '圆顶屋顶震颤', '地震波掠过拱顶', '屋顶震落碎屑'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 4, extent: 2.65, extentMax: 3.45,
  kind: 'deform', objects: ['roof'],
  params: {
    radius: { default: 1.95, min: 1.35, max: 2.5, about: 'Half the span of the dome in world units.' },
    rise: { default: 0.96, min: 0.62, max: 1.16, about: 'Height of the crown above the eaves in roof radii.' },
    lift: { default: 0.14, min: 0.06, max: 0.21, about: 'Peak displacement in roof radii and strength of the kick that frees grit.' },
    span: { default: 0.4, min: 0.26, max: 0.58, about: 'Width of the moving swell and distance to its trailing trough.' },
    ribs: { default: 9, min: 5, max: 15, about: 'Number of radial roof panels visible from the front.' },
    bevel: { default: 0.031, min: 0.018, max: 0.05, about: 'Half-width of the raised roof seams in roof radii.' },
    crossing: { default: 2.54, min: 1.85, max: 2.93, about: 'Seconds for the main tremor to cross the roof.' },
    grit: { default: 5, min: 2, max: 10, about: 'Fragments dislodged from each vibrating joint.' },
  },
  variants: {
    aftershock: { about: 'A shallow, broad aftershock lightly lifts a low vault.', params: { lift: 0.065, span: 0.55, rise: 0.63, grit: 2, crossing: 2.9 } },
    upheaval: { about: 'A sharp heave throws chips high above a tall, heavy cupola.', params: { rise: 1.13, ribs: 6, bevel: 0.049, lift: 0.21, grit: 10, crossing: 1.94 } },
    copper: { about: 'A narrow shudder passes over fine copper ribs with a green patina.', colors: ['#70beaa', '#203e4a', '#f1a968'], params: { ribs: 15, bevel: 0.019, span: 0.27, radius: 1.6 } },
  },
  build, reduced: build,
});
