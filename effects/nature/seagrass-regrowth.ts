import { defineEffect } from '../../core/index.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'nature.seagrass-regrowth',
  title: 'Seagrass regrowth',
  category: 'nature',
  use: 'Play at the seabed when a patch of eelgrass dies back and sends up fresh green shoots.',
  find: {
    en: ['seagrass fading then regrowing green', 'eelgrass meadow recovery', 'underwater grass dying back', 'sea grass sprouts again'],
    zh: ['海草褪色后重新变绿', '海草枯萎再生', '水下草丛复苏', '鳗草抽芽'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.6,
  center: [0, 0.95], extent: 1.85, extentMax: 2.55,
  kind: 'growth', objects: [],
  params: {
    blades: { default: 6, min: 4, max: 8, about: 'Number of grass blades in each tuft.' },
    height: { default: 2.15, min: 1.45, max: 2.8, about: 'Length of the tallest new shoots.' },
    spread: { default: 0.86, min: 0.52, max: 1.2, about: 'Distance from the middle tuft to the side tufts.' },
    width: { default: 0.115, min: 0.075, max: 0.16, about: 'Width across a mature blade.' },
    fan: { default: 0.52, min: 0.28, max: 0.76, about: 'Outward bend of the outer leaves.' },
    current: { default: 0.16, min: 0.045, max: 0.28, about: 'Sideways travel of the tips in the current.' },
    dormancy: { default: 0.37, min: 0.29, max: 0.46, about: 'Fraction of the cycle before the first new growth.' },
    pearls: { default: 15, min: 6, max: 28, about: 'Oxygen beads released by the returning shoots.' },
  },
  variants: {
    seedlings: { about: 'Short fine shoots spring up quickly on a small sandbank.', speed: 1.3, params: { blades: 4, height: 1.5, spread: 0.58, width: 0.08, fan: 0.32 } },
    meadow: { about: 'A broad, thick bed of eelgrass returns in still water.', params: { blades: 8, spread: 1.2, fan: 0.71, current: 0.06, width: 0.14 } },
    tide: { about: 'Tall swaying leaves unfurl slowly in a rush of oxygen beads.', speed: 0.8, params: { height: 2.75, current: 0.28, fan: 0.36, dormancy: 0.44, pearls: 28 } },
  },
  build(fx) {
    const { blades, height, spread, width, fan, current, dormancy, pearls } = fx.p as
      Record<'blades' | 'height' | 'spread' | 'width' | 'fan' | 'current' | 'dormancy' | 'pearls', number>;
    const n = Math.round(blades);
    const strength = Math.sqrt(fx.intensity);
    const life = 3.48;
    const finish = (u: number) => 1 - smooth((u - 0.84) / 0.16);
    const tide = fx.rand.angle();
    // 3D-first: the meadow grows on the seabed in depth. The runner wanders across the floor in z and each of
    // the three tufts takes root on it, its blades fanning out sideways and in depth, swaying in the current
    // and arching over in space. The 2D view is the front projection of this planting: the ribbon x/y curves and
    // the sprite spawn box are unchanged, so every blade keeps its exact place, size, colour and timing in 2D.
    const rhizomeZ = (along: number) =>
      -along * spread * 0.56 + 0.14 * (1 - along * along) + 0.06 * Math.sin(along * 3.1 + tide);
    fx.ribbon({
      name: 'runner', dur: life, segments: 24,
      path: s => {
        const along = (s - 0.5) * 2.4;
        return [along * spread, -0.07 + 0.115 * along * along + 0.025 * Math.sin(along * 8 + tide), rhizomeZ(along)];
      },
      width: u => width * 0.68 * finish(u), taper: s => Math.sin(Math.PI * s) ** 0.45,
      color: ['accent', 'secondary', 'primary', 'secondary', 'accent'],
    });
    for (const side of [-1, 1, 0]) {
      const root = side * spread;
      const base = side === 0 ? -0.05 : 0.065;
      const rootZ = rhizomeZ(side);
      for (let i = 0; i < n; i++) {
        const f = i * 2 / (n - 1) - 1;
        const x = root + f * 0.12;
        const reach = height * (side === 0 ? 1 : 0.79) * (1 - 0.35 * Math.abs(f)) * (0.83 + fx.rand.next() * 0.22);
        const lean = f * fan + (fx.rand.next() - 0.5) * 0.17;
        const phase = tide + root * 1.4 + fx.rand.next() * 1.5;
        // The fan opens in depth as well, so the tuft is a rosette in space rather than a flat brush.
        const leanZ = (Math.sin(phase * 1.7 + f * 1.1) * 0.82 + f * 0.34) * fan;
        const breadth = width * (0.85 + fx.rand.next() * 0.28) * strength;
        const lag = (side + 1) * 0.033 + 0.038 * fx.rand.next();
        const fade = (u: number) => 1 - smooth((u - 0.05 - lag) / 0.24);
        const grow = (u: number) => smooth((u - dormancy - lag) / 0.26);
        // Each generation shares a root, but the young leaves straighten before bending in the current.
        for (const young of [false, true]) {
          const start = young ? dormancy + lag : 0;
          const span = young ? 1 - start : 0.29 + lag;
          const age = (v: number) => start + v * span;
          const open = (v: number) => young ? grow(age(v)) : fade(age(v));
          fx.ribbon({
            name: young ? 'shoots' : 'oldGrass', at: start * life, dur: span * life, segments: 12,
            path: (s, v) => {
              const u = age(v);
              const length = young ? grow(u) : 0.1 + 0.74 * fade(u);
              const t = s * length * finish(u);
              const wave = current * (Math.sin(phase + u * 9 - t * 6) + 0.45 * Math.sin(u * 11 - root));
              const bend = lean * (1.38 - 0.48 * t) + wave;
              const swayZ = current * (Math.cos(phase + u * 9 - t * 6) + 0.45 * Math.cos(u * 11 - root));
              const bendZ = leanZ * (1.38 - 0.48 * t) + swayZ * 0.78 + 0.11 * Math.sin(t * 4.4 - phase) * fan;
              return [
                x + t * bend,
                base + reach * t * (1 - 0.18 * f * f * t),
                rootZ + f * 0.11 + t * bendZ + 0.05 * Math.sin(phase + t * 3.4),
              ];
            },
            width: v => breadth * (young ? 1 : 0.83) * Math.sqrt(open(v) * finish(age(v))),
            taper: s => (0.55 + 0.45 * Math.sin(s * Math.PI)) * (1 - smooth((s - 0.83) / 0.17)),
            color: young ? ['secondary', 'good', 'good', 'good', 'core'] : ['secondary', 'primary', 'accent'],
            alpha: u => fx.look.solid > 0 ? 1 : 0.22 + 0.78 * open(u),
          });
        }
      }
      // The crown stays visible between generations, with a travelling highlight at bud break.
      for (const tip of [-1, 1]) {
        fx.ribbon({
          name: 'crowns', dur: life, segments: 8,
          path: (s, u) => [
            root + tip * fan * 0.35 * s * s,
            base + height * s * (0.09 + 0.035 * smooth((u - dormancy) / 0.12)),
            rootZ + tip * fan * 0.38 * s * s + 0.05 * Math.sin(side + s * 3.2),
          ],
          width: u => width * 0.84 * finish(u), taper: s => Math.sin(Math.PI * s) ** 0.68,
          color: ['secondary', 'good', 'core'],
        });
      }
      fx.ribbon({
        name: 'crowns', dur: life, segments: 10,
        path: s => [
          root + (s - 0.5) * fan,
          base + Math.sin(s * Math.PI) * 0.055,
          rootZ + Math.cos((s - 0.5) * Math.PI) * 0.06 + (s - 0.5) * 0.03,
        ],
        width: u => width * (0.85 + 0.55 * Math.exp(-180 * (u - dormancy - 0.033 * (side + 1)) ** 2)) * finish(u),
        taper: s => Math.sin(Math.PI * s), color: ['secondary', 'good', 'accent'],
      });
    }
    fx.sprites({
      name: 'oxygen', sprite: 'mote', count: pearls * fx.intensity, at: dormancy * life, emit: 0.83,
      from: { shape: 'box', w: 2 * spread, h: 0.26, at: [0, 0.32] },
      depthOffset: p => (p.r[2] - 0.5) * spread * 1.2 + Math.sin(p.r[3] * 6.28 + p.u * 3.1) * 0.11 * p.u,
      life: [0.57, 0.98], gravity: -3.7, drag: 0.8, speed: [0.08, 0.24],
      size: [0.035, 0.065], sizeOver: u => Math.sin(Math.PI * u), color: ['primary', 'core', 'accent'], glow: 0.35,
    });
    fx.sound('hit', { at: dormancy * life, volume: 0.13, pitch: 1.6 });
  },
});
