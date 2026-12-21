import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { donStrike, smashBrick } from '../../shapes/katakana-wall-smash.ts';

export default defineEffect({
  id: 'impact.katakana-wall-smash',
  title: 'Katakana wall smash',
  category: 'impact',
  use: 'Place at a heavy blow to punch bricks out of a wall behind a bold manga ドン.',
  find: {
    en: ['katakana impact shattering brick wall', 'manga wall punch', 'comic sound effect smashing masonry', 'Japanese don hit word', 'bricks flying apart'],
    zh: ['片假名冲击击碎砖墙', '漫画拟声字', '一拳打穿砖墙', '砖块飞散', '日漫撞击字效'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 0.86, extent: 2.75, extentMax: 3.65,
  kind: 'debris', objects: ['wall'],
  params: {
    radius: { default: 1.85, min: 1.35, max: 2.25, about: 'Half the width of the intact wall in units.' },
    throw: { default: 1.53, min: 0.85, max: 2.1, about: 'Distance the loose bricks burst out from their sockets.' },
    spin: { default: 3.2, min: 0.7, max: 5.4, about: 'Turn of the tumbling bricks in radians.' },
    letters: { default: 1.6, min: 1.15, max: 1.94, about: 'Half width of the katakana stamp in units.' },
    weight: { default: 1, min: 0.82, max: 1.14, about: 'Thickness of the chisel strokes.' },
    linger: { default: 0.55, min: 0.38, max: 0.68, about: 'Seconds the hit word takes to stamp and clear.' },
    count: { default: 23, min: 9, max: 44, about: 'Number of small chips blasted out of the joints.' },
    spikes: { default: 11, min: 6, max: 17, about: 'Number of points in the impact star behind the word.' },
  },
  variants: {
    redBrick: { about: 'Terracotta masonry with a bright yellow shout and a shower of broken mortar.',
      colors: ['#e66b39', '#7c2732', '#ffe46c', '#fff6d3'], params: { count: 43, spin: 4.7, spikes: 15 } },
    jab: { about: 'A short close punch scatters just a few chips from a small patch of wall.',
      scale: 0.74, speed: 1.32, params: { radius: 1.45, letters: 1.25, throw: 0.95, linger: 0.4, count: 10, spikes: 7 } },
    finisher: { about: 'An oversized, heavy stamp hangs in the air while the blocks cartwheel away.',
      speed: 0.8, params: { letters: 1.94, weight: 1.13, throw: 2.05, spin: 5.4, linger: 0.67 } },
  },
  build(fx) {
    const { radius, throw: reach, spin, letters, weight, linger, count, spikes } = fx.p as
      Record<'radius' | 'throw' | 'spin' | 'letters' | 'weight' | 'linger' | 'count' | 'spikes', number>;
    const k = Math.sqrt(fx.intensity);
    const wall = radius * k;
    const paddedWall = 1.18 * wall;
    const quiet = fx.reduced;
    const tilt = fx.rand.range(0.1, 0.25);
    fx.shape(smashBrick, {
      name: 'wall', dur: 0.51, size: paddedWall, color: 'primary', color2: 'secondary', color3: 'core',
      p: { breakage: ramp(0, 1.03) }, alpha: fall(0.77),
    });
    const sockets = [[-1, 0], [1, 0], [-0.5, 1], [0.5, 1], [-0.5, -1], [0.5, -1], [0, 0]] as const;
    for (const [col, row] of sockets) {
      const a = (col || row ? Math.atan2(row, col) : Math.PI / 2) + fx.rand.range(-0.26, 0.26);
      const travel = reach * k * fx.rand.range(0.8, 1.12) * (quiet ? 0.42 : 1);
      const turn = spin * fx.rand.range(0.42, 1.42) * (row === 0 ? -1 : 1) * (col < 0 ? 1 : -1) * (quiet ? 0.15 : 1);
      const toss = (u: number) => ease.outCubic(Math.max(0, (u - 0.105) / 0.895));
      const fade = fall(fx.rand.range(0.41, 0.59), ease.in);
      const width = (u: number) => paddedWall * 0.195 * (1 + 0.18 * toss(u)) * fade(u);
      const roll = (u: number) => turn * Math.max(0, u - 0.105);
      fx.shape(smashBrick, {
        name: 'bricks', dur: fx.rand.range(0.58, 0.8), color: 'primary', color2: 'secondary', color3: 'core',
        p: { loose: 1, shade: fx.rand.range(0.15, 0.96) },
        pos: u => [wall * col * 0.39 + Math.cos(a) * travel * toss(u), wall * row * 0.196 + Math.sin(a) * travel * toss(u)],
        rot: roll, size: [width, u => width(u) * (1 - 0.45 * Math.sin(roll(u) * 1.6) ** 2)],
      });
    }
    fx.shape(burst, {
      name: 'shock', at: 0.057, dur: 0.34, size: ramp(0.45 * k, 1.18 * wall, ease.outExpo),
      rot: fx.rand.angle(), color: 'accent', color2: 'core', alpha: fall(0.36), glow: 0.18,
      p: { spikes: Math.round(spikes), sharp: 2, inner: ramp(0.48, 0.17), jitter: 0.44 },
    });
    // Fragments shear off the left and right mortar joints as the centre opens.
    const speed = (quiet ? 0.42 : 1) * reach * 4.7;
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'chips', at: 0.077, emit: 0.07, count: count * fx.intensity * 0.5,
        from: { shape: 'point', at: [side * 0.195 * wall, -0.098 * wall] },
        dir: side > 0 ? 0.22 : Math.PI - 0.22, spread: 2.86, speed: [speed * 0.48, speed],
        drag: 3.8, gravity: 6, spin: [-11, 11], life: [0.29, 0.61], sprite: 'shard',
        size: [0.045, 0.1], aspect: [1.1, 1.9], sizeOver: fall(0.31), color: ['core', 'accent', 'secondary'],
      });
    }
    const punch = quiet ? keys([0, 0.74], [0.23, 1], [0.75, 1], [1, 0])
      : keys([0, 0.12], [0.14, 1.12], [0.27, 0.97], [0.69, 1], [0.82, 1.03], [1, 0]);
    fx.shape(donStrike, {
      name: 'word', at: 0.073, dur: linger, color: 'core', color2: 'accent', color3: 'ink',
      size: u => letters * k * punch(u), rot: tilt, p: { weight },
    });
    fx.feel({ at: 0.07, shake: 0.27, hitstop: 52 });
    fx.sound('hit', { at: 0.07 });
  },
});
