import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { glacierCut, snowShelf } from '../../shapes/snow-bridge.ts';

export default defineEffect({
  id: 'ice.sagging-snow-bridge',
  title: 'Sagging snow bridge',
  category: 'ice',
  use: 'Place at the centre of a glacier crossing to warn that the snow is giving way over a crevasse.',
  find: {
    en: ['snow bridge sagging above crevasse', 'snow bridge buckling', 'glacier crossing', 'bowing snow crust', 'snow shelf giving way', 'ice fissure'],
    zh: ['冰裂缝上方的雪桥下陷', '雪桥弯曲', '冰川裂隙', '积雪塌陷', '雪桥松动'],
  },
  kind: 'deform',
  objects: ['crevasse'],
  events: ['hit.heavy'],
  timing: 'once',
  elemental: true,
  duration: 2.4,
  extent: 2.6,
  extentMax: 3.4,
  params: {
    radius: { default: 2.6, min: 1.7, max: 3.4, about: 'Half-width of the glacial cutaway in units.' },
    gap: { default: 0.54, min: 0.39, max: 0.68, about: 'Share of the crossing unsupported by ice.' },
    depth: { default: 1.17, min: 0.92, max: 1.29, about: 'Depth of the broken ice walls in radii.' },
    thickness: { default: 0.22, min: 0.15, max: 0.31, about: 'Depth of the snow cap in radii.' },
    sag: { default: 0.35, min: 0.16, max: 0.46, about: 'How far the middle sinks in radii.' },
    yieldTime: { default: 0.46, min: 0.31, max: 0.57, about: 'Fraction of the play before the crust gives way.' },
    count: { default: 24, min: 8, max: 48, about: 'Number of snow crumbs dislodged into the cleft.' },
  },
  variants: {
    cornice: { about: 'A wide, thin span folds deeply and sheds a shower of snow.', params: { thickness: 0.15, gap: 0.68, sag: 0.46, count: 46, yieldTime: 0.32 } },
    hardPack: { about: 'Thick compacted snow settles slowly across a narrow slot.', params: { thickness: 0.31, sag: 0.17, gap: 0.39, count: 9, yieldTime: 0.56 }, speed: 0.8 },
    blueChasm: { about: 'A deep blue fracture opens beneath a broad shelf of pale ice.', colors: ['#65cafa', '#174390', '#aff9ff', '#f6ffff'], params: { depth: 1.29, radius: 3.3, gap: 0.62 } },
  },
  build(fx) {
    const { radius, gap, depth, thickness, sag, yieldTime, count } = fx.p as Record<
      'radius' | 'gap' | 'depth' | 'thickness' | 'sag' | 'yieldTime' | 'count', number>;
    const grain = fx.rand.next();
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => r * ease.outCubic(clamp01(u / 0.18)) * ease.smooth(clamp01((0.98 - u) / 0.23));
    // First the load creeps down, then the weak layer slips and catches.
    const bend = (u: number) => {
      const creep = ease.smooth(clamp01((u - 0.11) / (yieldTime - 0.04)));
      const slip = ease.outCubic(clamp01((u - yieldTime) / 0.11));
      const settle = ease.smooth(clamp01((u - yieldTime - 0.075) / 0.11));
      return sag * (calm ? 0.52 + 0.24 * creep : 0.05 + 0.5 * creep + 0.52 * slip - 0.07 * settle);
    };
    fx.shape(glacierCut, { name: 'crevasse', size, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { gap, depth, grain, bend } });
    for (const [start, offset, share] of [[yieldTime - 0.08, -0.41, 0.25], [yieldTime + 0.045, 0, 0.5], [yieldTime + 0.1, 0.43, 0.25]] as const) {
      const arch = (1 - offset * offset) * (1 - 0.42 * offset * offset);
      const x = offset * gap * r;
      const y = (0.32 - bend(start) * arch) * r;
      const flight = Math.min(0.55, (0.865 - start) * fx.duration - 0.08);
      fx.sprites({ name: 'powder', at: start * fx.duration, emit: 0.08, count: Math.round(count * share * fx.intensity),
        sprite: 'shard', from: { shape: 'disc', at: [x, y], r: 0.08 * r },
        life: [flight * 0.58, flight], size: [0.018 * r, 0.042 * r], sizeOver: u => 1 - u * u,
        speed: [0.04 * r, 0.29 * r], gravity: (calm ? 1.9 : 4.3) * r, spin: [-4, 4],
        color: ['core', 'accent', 'primary'], glow: 0.12 });
    }
    fx.shape(snowShelf, { name: 'snow', size, material: 'ice', color: 'core', color2: 'primary', color3: 'secondary',
      glow: 0, p: { gap, thickness, bend, grain } });
    fx.sound('hit', { at: yieldTime * fx.duration, pitch: 0.68, volume: 0.4 });
    fx.feel({ at: yieldTime * fx.duration, shake: 0.1 });
  },
});
