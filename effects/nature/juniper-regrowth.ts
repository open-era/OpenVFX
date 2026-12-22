import { defineEffect, keys } from '../../core/index.ts';
import { juniperBark, juniperSpray } from '../../shapes/juniper-regrowth.ts';

export default defineEffect({
  id: 'nature.juniper-regrowth',
  title: 'Charred juniper needles regrow',
  category: 'nature',
  use: 'Center on a burned juniper bough when a restoration spell brings its evergreen needles back.',
  find: {
    en: ['charred juniper needles regrow', 'scorched evergreen sprig revives', 'pine needles growing back', 'conifer branch after wildfire', 'new shoots on burnt wood'],
    zh: ['烧焦的杜松重新长出针叶', '刺柏复苏', '焦枝抽新芽', '松针再生', '火灾后针叶树恢复'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.2,
  extent: 2.32, extentMax: 2.95,
  kind: 'growth', objects: ['bark'],
  params: {
    spread: { default: 1, min: .76, max: 1.18, about: 'Width of the spreading forks of the bough.' },
    girth: { default: 1, min: .68, max: 1.45, about: 'Thickness of the cracked charcoal bark.' },
    shoot: { default: .68, min: .48, max: .83, about: 'Size of each new green shoot.' },
    pairs: { default: 5, min: 3, max: 7, about: 'Pairs of needles along each shoot.' },
    fan: { default: .93, min: .54, max: 1.18, about: 'Angle in radians through which the needles open away from their stem.' },
    blade: { default: .66, min: .43, max: .82, about: 'Length of individual needles relative to the shoot.' },
    climb: { default: 1.02, min: .46, max: 1.31, about: 'Seconds between the first buds breaking and the highest shoot starting.' },
    flakes: { default: 18, min: 6, max: 35, about: 'Number of ash flakes shaken free as the needles emerge.' },
  },
  variants: {
    brush: { about: 'Dense, splayed brushes of long needles cover the old wood in a rush.', params: { pairs: 7, blade: .81, fan: 1.14, climb: .5, shoot: .79 } },
    frost: { about: 'Short silver-blue tips appear slowly on a compact, frost-scorched twig.', colors: ['#82dde0', '#394c6b', '#c0fff5'], params: { shoot: .53, spread: .78, climb: 1.3, fan: .62 } },
    firebreak: { about: 'Sparse lime shoots break through thick charcoal and scatter a shower of cinders.', colors: ['#8aca54', '#452934', '#fff28d'], params: { pairs: 3, girth: 1.43, flakes: 34, spread: 1.16 } },
    liverwort: { about: 'Small low green shoots spread quickly in a dense mat over a dark washed-out bank.', colors: ['#54b85f', '#3a3226', '#d4f0a8'], params: { spread: 1.18, girth: 1.45, shoot: .5, pairs: 7, fan: 1.18, blade: .43, climb: .46, flakes: 6 } },
  },
  build(fx) {
    const { spread, girth, shoot, pairs, fan, blade, climb, flakes } = fx.p as Record<
      'spread' | 'girth' | 'shoot' | 'pairs' | 'fan' | 'blade' | 'climb' | 'flakes', number>;
    const k = Math.sqrt(fx.intensity);
    const life = 3.12;
    const scale = keys([0, 0], [.052, .94], [.094, 1], [.81, 1], [.89, .68], [.96, .12], [1, 0]);
    const heat = keys([0, .6], [.13, 1], [.36, .19], [.57, 0]);
    const knots: [number, number][] = [
      [-1.46, -1.51], [-.92, -.81], [-.28, -.43], [.05, .16], [.67, .54], [.97, 1.02],
      [-1.06, -.09], [-.64, -.08], [.52, -.54], [-.22, .95], [.99, .33], [.44, 1.11],
    ];
    const tilt = fx.rand.range(-.095, .095);
    // Tilt the whole bough gently through depth so every fork seals seamlessly in 3D.
    const boughYaw = .24;
    const bCos = Math.cos(boughYaw), bSin = Math.sin(boughYaw);
    const boughFacing: [number, number, number] = [bSin, 0, bCos];
    // A single bark patch spans a junction and all of its limbs. Signed radii reverse the taper.
    const wood = [
      { node: 1, ends: [0, 2, 6, 7], widths: [-.193, .165, .1, .092], fork: 0 },
      { node: 3, ends: [2, 9, 8, 8], widths: [-.143, .1, .114, 0], fork: 1 },
      { node: 4, ends: [3, 5, 10, 11], widths: [-.117, .092, .083, .075], fork: 0 },
    ] as const;
    for (const { node, ends, widths, fork } of wood) {
      const [x, y] = knots[node]!;
      const radius = 1.14 * Math.max(1, spread);
      const branches = ends.map((index, i) => {
        const [ex, ey] = knots[index]!;
        return { x: (ex - x) * spread / radius, y: (ey - y) / radius, r: widths[i]! * girth * 1.32 / radius };
      });
      const a = branches[0]!, b = branches[1]!, c = branches[2]!, d = branches[3]!;
      fx.shape(juniperBark, {
        name: 'bark', dur: life, glow: 0, facing: boughFacing,
        pos: u => {
          const sc = scale(u) * k;
          return [x * spread * sc * bCos, y * sc, -x * spread * sc * bSin];
        },
        size: u => radius * scale(u) * k,
        color: 'secondary', color2: 'core', color3: 'gold',
        p: {
          ax: a.x, ay: a.y, ar: a.r, bx: b.x, by: b.y, br: b.r,
          cx: c.x, cy: c.y, cr: c.r, dx: d.x, dy: d.y, dr: d.r,
          fork, heat, tint: fx.recoloured('bark') ? 1 : 0,
        },
      });
    }
    // Each bud sits on a fork and fans forward or back in 3D around the sloped bough.
    const buds: [number, number, number, number][] = [
      [1, 3.02, .68, .04], [6, 2.02, .82, 0], [7, 1.26, .63, .12], [8, -.41, .92, .22], [8, .27, .78, .33],
      [9, 2.26, .85, .47], [9, 1.55, .84, .56], [10, .08, .76, .69], [11, 1.62, .8, .79],
      [5, .51, .95, .9], [5, 1.11, 1, 1],
    ];
    for (const [bi, [node, direction, weight, order]] of buds.entries()) {
      const [x, y] = knots[node]!;
      const angle = direction + tilt + fx.rand.range(-.09, .09);
      const r = shoot * weight * fx.rand.range(.94, 1.06);
      const t = (.31 + order * climb) / life;
      const growth = keys([t, 0], [t + .054, .38], [t + .14, .86], [t + .21, 1]);
      const size = (u: number) => r * k * scale(u) * Math.min(1, 3 * growth(u));
      const name = node === 5 || node === 7 || node === 11 ? 'tips' : 'needles';
      const sprayYaw = boughYaw + (bi % 2 ? 1 : -1) * (.32 + .1 * (bi % 3));
      const sCos = Math.cos(sprayYaw), sSin = Math.sin(sprayYaw);
      fx.shape(juniperSpray, {
        name, dur: life, rot: angle, size, glow: 0, facing: [sSin, 0, sCos],
        pos: u => {
          const sc = scale(u) * k;
          const sz = size(u);
          return [
            x * spread * sc * bCos + .72 * sz * Math.cos(angle) * sCos,
            y * sc + .72 * sz * Math.sin(angle),
            -x * spread * sc * bSin - .72 * sz * Math.cos(angle) * sSin,
          ];
        },
        color: fx.recoloured(name) ? 'primary' : 'good', color2: 'secondary', color3: name === 'tips' && !fx.recoloured(name) ? 'core' : 'accent',
        p: { pairs: Math.round(pairs), grow: growth, fan, blade, gauge: 1 + fx.look.solid * .11, phase: fx.rand.range(0, 6.28) },
      });
    }
    fx.sprites({
      name: 'ash', sprite: 'shard', at: .27, emit: climb, count: flakes * fx.intensity,
      from: { shape: 'line', from: [-.93 * spread * k, -.79 * k], to: [.92 * spread * k, .97 * k] },
      flight: {
        from3d: { shape: 'sphere', at: [0, .09 * k, 0], r: .98 * spread * k },
        tilt: .32, dragZ: 1.2, flowZ: .16,
      },
      life: [.48, .87], speed: [.28, 1.16], spread: 6.28, dir: .3, gravity: 1.9, drag: 1.8,
      size: [.035, .069], sizeOver: keys([0, 0], [.14, 1], [.64, .68], [1, 0]),
      color: ['gold', 'secondary', 'core'], glow: .12,
    });
    fx.sound('rise', { at: .28, pitch: .87, volume: .34 });
    fx.sound('sparkle', { at: .55 + climb, pitch: 1.15, volume: .23 });
  },
});
