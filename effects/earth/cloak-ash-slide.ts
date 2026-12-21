import { defineEffect, keys, type Curve } from '../../core/index.ts';
import { ashCloak, ashCloakHem, ashCloakHood, ashCloakYoke } from '../../shapes/earth-cloak-ash-slide.ts';

type Controls = 'count' | 'grain' | 'slideTime' | 'width' | 'flare' | 'swing' | 'trim';

export default defineEffect({
  id: 'earth.cloak-ash-slide',
  title: 'Grey specks sliding off a cloak',
  category: 'earth',
  use: 'Place at the middle of a traveller’s back when a shrug sends ash down the cloak and over its hem.',
  find: {
    en: ['grey specks sliding off cloak', 'gray ash falling off cape', 'shake dust from a hooded mantle', 'grit trickling down fabric folds'],
    zh: ['灰色斑点从斗篷上滑落', '披风抖落灰尘', '灰烬沿着布料褶皱滑下', '兜帽斗篷落灰'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.85,
  extent: 1.92, extentMax: 2.15, center: [0, -0.23],
  kind: 'grains', objects: ['cloak'],
  params: {
    count: { default: 44, min: 16, max: 84, about: 'Number of ash flecks caught in the folds.' },
    grain: { default: 0.062, min: 0.044, max: 0.094, about: 'Half-width of the largest falling flakes.' },
    slideTime: { default: 0.94, min: 0.68, max: 1.12, about: 'Seconds for ash to slide down and clear the hem.' },
    width: { default: 1.54, min: 1.14, max: 1.9, about: 'Width scale of the shoulders and the tracks of ash.' },
    flare: { default: 0.36, min: 0.19, max: 0.46, about: 'Extra sweep of the cloth and its outer folds at the hem.' },
    swing: { default: 0.084, min: 0.015, max: 0.14, about: 'Sideways kick of the loose hem as the wearer shrugs.' },
    trim: { default: 0.052, min: 0.023, max: 0.085, about: 'Width of the woven braid along the cloak edges.' },
  },
  variants: {
    soot: { about: 'A dense fall of fine grey soot on a long wine-red cloak.', colors: ['#bf5362', '#482947', '#f0b55c'], parts: { specks: { colors: '#b3b0ae' }, crumbs: { colors: '#827f7c' } }, params: { count: 80, grain: 0.048, width: 1.28, slideTime: 1.1 } },
    snow: { about: 'Large snow crumbs slip slowly off a wide blue winter cape.', colors: ['#4997cb', '#243d74', '#89e0e8'], parts: { specks: { colors: '#f3ffff' }, crumbs: { colors: '#c6e7fb' } }, params: { grain: 0.09, count: 28, flare: 0.45 }, speed: 0.8 },
    brisk: { about: 'A sharp flick clears a few stubborn bits of grit in one short shake.', params: { count: 19, grain: 0.082, swing: 0.14, slideTime: 0.71, trim: 0.083, width: 1.82 }, speed: 1.24 },
    windSand: {
      about: 'A wind-stretched sand-coloured cloak blows fine sand off its wide hem to one side.',
      colors: ['#c9a36b', '#6f4e2d', '#f2d692'],
      parts: {
        specks: { colors: '#f5e3b0', size: 1.45, stretch: [1.35, 0.8], offset: [0.5, 0.05], rotation: -0.14 },
        crumbs: { colors: '#d9b678', size: 1.3, stretch: [1.25, 0.88], offset: [0.4, 0.02], rotation: -0.1 },
      },
      params: { count: 80, grain: 0.052, slideTime: 0.68, width: 1.9, flare: 0.46, swing: 0.14, trim: 0.03 },
      speed: 1.15,
    },
  },
  build(fx) {
    const { count, grain, slideTime, width, flare, swing, trim } = fx.p as Record<Controls, number>;
    const show = keys([0, 0.88], [0.07, 1], [0.72, 1], [0.8, 0.9], [0.94, 0]);
    const kick = keys([0, 0], [0.12, -0.48], [0.28, 1], [0.49, -0.32], [0.68, 0.08], [0.82, 0]);
    // The cloak stands upright in space: the long drape sits back, the overmantle and hem band stand
    // forward of it, and the hood is raised furthest toward the viewer with its crown tipping forward.
    const size: [Curve, Curve] = [u => width * show(u), u => 1.56 * show(u)];
    const p: Record<string, Curve> = { flare, trim, swing: (u: number) => swing * kick(u) };
    const paint = { name: 'cloak', dur: fx.duration, color: 'primary' as const, color2: 'secondary' as const,
      color3: 'accent' as const, glow: 0, size, p };
    fx.shape(ashCloak, { ...paint, pos: [0, 0, -0.045], facing: [0, 0.04, 1] });
    fx.shape(ashCloakYoke, { ...paint, pos: [0, 0, 0], facing: [0, 0.1, 1] });
    fx.shape(ashCloakHem, { ...paint, pos: [0, 0, 0.025], facing: [0, 0.15, 1] });
    fx.shape(ashCloakHood, { ...paint, pos: [0, 0, 0.075], facing: [0, -0.12, 1] });

    // Each short strip of dust starts at rest. Outer strips fan out with the cut of the cloth.
    const unit = grain * (1.08 + 0.23 * fx.look.edge) / Math.sqrt(fx.look.chunk);
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      const lane = (i < 4 ? 0.69 : 0.27) * side;
      const low = i % 4 >= 2;
      const y = (low ? -0.36 : 0.28) + 0.32 * (fx.rand.next() - 0.5);
      const x = lane * width * (0.385 + flare * (low ? 0.5 : 0.08));
      const life = slideTime * (low ? 0.78 : 1);
      const at = (low ? 0.045 : 0.105) + 0.185 * fx.rand.next();
      const name = low ? 'crumbs' : 'specks';
      const tint = fx.recoloured(name);
      const drift = width * flare * Math.abs(lane) * (low ? 0.64 : 1) / life;
      fx.sprites({
        name, at, emit: 0.26, count: count * fx.intensity / 8,
        from: { shape: 'line', from: [x - 0.09 * width, y - 0.17], to: [x + 0.09 * width, y + 0.17] },
        sprite: i < 4 ? 'square' : 'disc', glow: 0, color: tint ? 'primary' : fx.look.backdrop === 'light' ? 'accent' : 'core',
        life: [life * 0.94, life], gravity: 2 * (y + 1.94) / (life * life),
        dir: side > 0 ? 0 : Math.PI, speed: [0.54 * drift, 1.24 * drift], spread: 0.12,
        rot: [-2, 2], spin: [-3, 3], size: [unit * 0.62, unit], aspect: [0.85, 1.48],
        sizeOver: keys([0, 0.34], [0.12, 1], [0.9, 1], [1, 0]),
        // Each speck starts on the folded cloth's surface and drifts further out in depth as it slides off the hem.
        depthOffset(q) {
          const across = q.x / (width * (0.385 + flare * 0.5));
          const surface = 0.02 + 0.055 * Math.cos(18.85 * across + 0.36 * Math.sin(5.0 * q.y + 2.0 * across));
          return surface + (q.r[3] - 0.5) * 0.16 + q.u * (0.09 + 0.12 * (0.5 + 0.5 * side));
        },
        each(p) {
          if (tint) return;
          const grey = Math.max(...p.rgb) * (0.52 + 0.42 * p.r[0]);
          p.rgb[0] = p.rgb[1] = p.rgb[2] = grey;
        },
      });
    }
    fx.sound('whoosh', { at: 0.14, volume: 0.24 });
  },
});
