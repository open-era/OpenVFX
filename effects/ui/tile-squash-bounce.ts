import { clamp01, defineEffect, type Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { insetGem, springTile } from '../../shapes/tile-squash-bounce.ts';

function smooth(t: number) {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

function hop(t: number) {
  const v = clamp01(t);
  return 4 * v * (1 - v);
}

export default defineEffect({
  id: 'ui.tile-squash-bounce', title: 'Squashing UI tile bounce', category: 'ui',
  use: 'Play at the bottom edge of a menu tile when it unlocks or responds to a tap.',
  find: {
    en: ['squashing ui tile bounce', 'button squash and stretch', 'springy tile press', 'bouncy menu icon', 'keycap rebound'],
    zh: ['界面方块挤压回弹', '按钮按压弹跳', '菜单图标弹起', '弹性按键'],
  },
  events: ['ui.ready'], kind: 'hud', objects: ['tile', 'gem'],
  timing: 'once', duration: 1, extent: 1.68, extentMax: 2.47, center: [0, 1.19],
  params: {
    size: { default: 0.86, min: 0.62, max: 1.04, about: 'Half size of the unpressed tile.' },
    squash: { default: 0.43, min: 0.18, max: 0.59, about: 'Fraction of the height squeezed out on the initial press.' },
    height: { default: 0.82, min: 0.24, max: 1.25, about: 'Distance the tile springs above its seat.' },
    airtime: { default: 0.34, min: 0.24, max: 0.42, about: 'Seconds from the first release to the landing.' },
    corner: { default: 0.32, min: 0.1, max: 0.56, about: 'Roundness of the keycap corners.' },
    badge: { default: 0.58, min: 0.32, max: 0.72, about: 'Size of the diamond inset relative to the cap.' },
    sparks: { default: 5, min: 2, max: 9, about: 'Number of sparks kicked out on each side at touchdown.' },
  },
  variants: {
    jelly: { about: 'A soft round button that flattens deeply and springs high.', params: { corner: 0.55, squash: 0.58, height: 1.2, airtime: 0.41 }, speed: 0.85 },
    shortcut: { about: 'A small angular hotkey gives a quick, shallow tap without sparks.', params: { size: 0.66, corner: 0.12, height: 0.3, squash: 0.24, airtime: 0.25 }, parts: { sparks: { off: true } }, speed: 1.25 },
    prize: { about: 'An oversized jewel and a wide spray mark a newly unlocked reward.', params: { badge: 0.72, size: 1, sparks: 9 }, colors: ['#ffac35', '#a33160', '#52efdf', '#fffcd2'] },
  },
  build(fx) {
    const { size, squash, height, airtime, corner, badge, sparks } = fx.p as Record<'size' | 'squash' | 'height' | 'airtime' | 'corner' | 'badge' | 'sparks', number>;
    const calm = fx.reduced;
    const energy = Math.sqrt(fx.intensity);
    const press = squash * (calm ? 0.32 : 1);
    const lift = height * (calm ? 0.08 : 1) * energy;
    const release = 0.2;
    const land = release + airtime;
    const glint = fx.rand.next() * 0.5 - 0.25;
    const skew = (fx.rand.next() - 0.5) * (calm ? 0 : 0.24);
    const air = (u: number) => hop((u - release) / airtime);
    const rebound = (u: number) => hop((u - land - 0.07) / 0.15);
    const flight = (u: number) => air(u) + (calm ? 0 : 0.21 * rebound(u));
    // Animate the bottom edge, not the centre, so the press never sinks through its seat.
    const compression = (u: number) => press * (
      smooth((u - 0.055) / 0.105) - smooth((u - 0.16) / 0.08)
      - (0.49 - 0.12 * height) * hop((u - release) / (airtime * 0.47))
      - 0.26 * hop((u - land + airtime * 0.36) / (airtime * 0.36))
      + 0.79 * hop((u - land) / 0.09) - 0.18 * rebound(u)
      + 0.22 * hop((u - land - 0.22) / 0.08));
    const envelope = (u: number) => smooth(u / 0.085) * (1 - smooth((u - 0.79) / 0.18));
    const w = (u: number) => size * envelope(u) * (1 + 0.72 * compression(u));
    const h = (u: number) => size * envelope(u) * (1 - compression(u));
    const y = (u: number) => lift * flight(u) + 0.92 * h(u);
    const rot = (u: number) => skew * (air(u) - 0.45 * rebound(u));
    const skirt = (u: number) => 0.21 + 0.055 * flight(u);
    const pos = (u: number): Vec2 => [0, y(u)];
    const inset = (u: number): Vec2 => {
      const offset = h(u) * skirt(u) * 0.5;
      return [-Math.sin(rot(u)) * offset, y(u) + Math.cos(rot(u)) * offset];
    };
    fx.shape(disc, {
      name: 'seat', space: 'ground',
      size: [u => w(u) * (1.36 - 0.48 * flight(u)), u => size * envelope(u) * (0.16 - 0.06 * flight(u))],
      color: 'secondary', color2: 'primary', p: { hole: -0.1, radius: 0.88, bloom: 0 },
    });
    fx.shape(springTile, {
      name: 'tile', pos, rot, size: [w, h], color: 'primary', color2: 'secondary', color3: 'core',
      p: { corner, skirt, shine: u => glint + (calm ? -0.42 : 3.4 * (u - release) / airtime - 1.7) },
    });
    fx.shape(insetGem, {
      name: 'gem', pos: inset, rot, size: [u => badge * w(u), u => badge * h(u)],
      color: 'accent', color2: 'secondary', color3: 'core', p: { table: u => 0.5 + 0.15 * flight(u) + glint * 0.16 },
    });
    for (const side of [-1, 1]) {
      fx.field({
        name: 'sparks', at: land + 0.015, sprite: 'spark', count: sparks * fx.intensity,
        from3d: { shape: 'box', at: [side * size * 1.04, 0.16 * size, 0], w: 0.16, h: 0.23, d: 0.28 },
        dir: side > 0 ? 0.79 : Math.PI - 0.79, spread: 1.38, tilt: side * 0.27,
        life: [0.16, 0.29], speed: calm ? [0.55, 1] : [2.1, 4.1], gravity: 4.5, drag: 3.4,
        size: [0.05, 0.083], aspect: [1.5, 2.5], sizeOver: u => (1 - u * u) * energy,
        color: ['core', 'accent', 'primary'], glow: 0.48,
      });
    }
    fx.sound('hit', { at: 0.15, volume: 0.23 });
    fx.sound('coin', { at: land, volume: 0.34 });
  },
});
