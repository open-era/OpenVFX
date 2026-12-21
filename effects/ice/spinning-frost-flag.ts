import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { frostStaff, frostStandard } from '../../shapes/spinning-frost-flag.ts';

type Knob = 'length' | 'height' | 'notch' | 'flutter' | 'gust' | 'flakes' | 'flakeSize' | 'speed';
const period = 2;

function build(fx: Fx<Knob>) {
  const { length, height, notch, flutter, gust, flakes, flakeSize, speed } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(-0.28, 0.28);
  const fold = fx.rand.angle();
  const turn = (u: number) => phase + (calm ? 0.2 * Math.sin(TAU * u) : TAU * u - gust * Math.sin(2 * TAU * u));
  const wave = (u: number) => fold + TAU * u * (calm ? 1 : 3);
  const ripple = flutter * (calm ? 0.35 : 1);
  const close = { size: keys([0, 1], [0.2, 0.96], [0.68, 0], [1, 0]) };
  const y = 0.48;
  fx.shape(frostStandard, {
    name: 'banner', pos: [0, y], size: [length * 1.06, 1.2], close,
    color: 'primary', color2: 'secondary', color3: 'accent', p: { turn, wave, ripple, height, length, notch },
  });
  // Keep the rolled sleeve, clasps and finial together as the staff retracts.
  fx.shape(frostStaff, { name: 'staff', size: [0.26, 1.86], close, p: { height },
    color: 'primary', color2: 'secondary', color3: 'core' });

  // Sample the waving hem at detachment, not at the age of the drifting flake.
  const packets = 20;
  const sizeOver = keys([0, 0], [0.09, 1], [0.54, 0.93], [0.83, 0.58], [1, 0]);
  for (let i = 0; i < packets; i++) {
    const u = (i + 0.5) / packets;
    const a = turn(u);
    const h = i % 3 === 0 ? 1 : -1;
    const s = fx.rand.range(0.38, 1);
    const x = length * s * Math.cos(a);
    const z = length * s * Math.sin(a);
    const edge = y + h * height + 0.16 * z + ripple * s * Math.sin(7.8 * s - wave(u));
    const fine = i % 2 === 1;
    const r = flakeSize * (fine ? 0.87 : 1) * (fx.look.edge > 0.2 ? 1.85 : 0.98);
    const v = speed * (calm ? 0.38 : 1);
    const bearing = a + (calm ? 0 : 1.03);
    fx.sprites({
      name: fine ? 'glints' : 'flakes', sprite: fine ? 'flare' : 'diamond',
      at: i * period / packets, emit: period / packets, count: flakes * fx.intensity / packets,
      from: { shape: 'disc', at: [x, edge], r: 0.09 },
      flight: { from3d: { shape: 'sphere', at: [x, edge, z], r: 0.09 }, tilt: Math.asin(Math.sin(bearing)), dragZ: 1.3 },
      dir: Math.cos(bearing) < 0 ? Math.PI : 0, spread: 1.4, speed: [v * 0.45, v], drag: 1.3,
      life: [0.46, 0.85], gravity: calm ? 2.4 : 4.8, size: [0.6 * r, r], sizeOver,
      rot: [0, TAU], spin: calm ? [-1, 1] : [-6, 6], aspect: fine ? 1 : [1.1, 1.7],
      color: fine ? ['core', 'accent', 'primary'] : ['accent', 'core', 'primary', 'secondary'],
      glow: fine ? 0.6 : 0.15, close: { size: keys([0, 1], [0.45, 0], [1, 0]) },
    });
  }
  fx.sound('sparkle', { loop: true, volume: 0.15, pitch: 1.18 });
}

export default defineEffect({
  id: 'ice.spinning-frost-flag', title: 'Spinning frost flag', category: 'ice',
  use: 'Place at the centre of a frozen standard to spin the flag and shake crystals from its hem until stopped.',
  find: {
    en: ['spinning flag sheds icy flakes', 'rotating frost banner', 'snow flaking from a twirling flag', 'frozen pennant shedding ice crystals'],
    zh: ['旋转的旗帜洒落冰屑', '冰霜战旗', '旋转飘雪的旗子', '冰晶从旗边脱落'],
  },
  events: ['objective'], elemental: true, kind: 'spray', objects: ['staff', 'banner'],
  timing: 'loop', duration: period, release: 0.55, extent: 2.38, extentMax: 3.1,
  params: {
    length: { default: 1.57, min: 1.1, max: 1.9, about: 'Span from the staff to the tips of the flag.' },
    height: { default: 0.54, min: 0.36, max: 0.66, about: 'Half the height of the cloth at the staff.' },
    notch: { default: 0.22, min: 0.04, max: 0.33, about: 'Fraction cut out of the free edge between the two points.' },
    flutter: { default: 0.12, min: 0.04, max: 0.19, about: 'Height of the travelling fold along the hem.' },
    gust: { default: 0.23, min: 0.03, max: 0.44, about: 'How sharply the flag accelerates through each edge-on turn.' },
    flakes: { default: 88, min: 40, max: 160, about: 'Number of ice flakes and glints shed each revolution.' },
    flakeSize: { default: 0.094, min: 0.06, max: 0.14, about: 'Half-width of the largest loose crystals.' },
    speed: { default: 1.36, min: 0.55, max: 1.95, about: 'Speed of crystals leaving the spinning hem.' },
  },
  variants: {
    blizzard: { about: 'A fast, wind-whipped banner scatters a dense spray of fine frost.', speed: 1.32, params: { flakes: 160, flakeSize: 0.065, speed: 1.92, flutter: 0.18 } },
    pennant: { about: 'A slender forked pennant throws off a few large crystals.', params: { height: 0.36, length: 1.8, notch: 0.33, flakes: 42, flakeSize: 0.137 } },
    polarNight: { about: 'A broad violet standard turns slowly in a light fall of blue ice.', colors: ['#6e62da', '#29205f', '#8bfaff', '#f5feff'], speed: 0.72, params: { height: 0.65, notch: 0.05, speed: 0.65, gust: 0.08 } },
  },
  build, reduced: build,
});
