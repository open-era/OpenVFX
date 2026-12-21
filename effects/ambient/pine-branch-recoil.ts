import { defineEffect } from '../../core/index.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.pine-branch-recoil',
  title: 'Pine branch springs back',
  category: 'ambient',
  use: 'Play over a brushed pine bough as it slips free, with the stem on the left and the tip whipping upward.',
  find: {
    en: ['branch springs up scattering needles', 'pine bough snaps back', 'evergreen branch recoil', 'spruce twig flings pine needles', 'brush past a fir tree'],
    zh: ['松枝回弹', '树枝弹起抖落松针', '松针飞散', '拨开杉树枝'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.32, extent: 2.65, extentMax: 3.65, center: [0.12, 0.2],
  kind: 'jolt', objects: ['stem', 'sprigs'],
  params: {
    length: { default: 3.35, min: 2.45, max: 3.85, about: 'Reach from the fixed heel to the last twig.' },
    bend: { default: 1.22, min: 0.68, max: 1.58, about: 'Vertical deflection of the tip before release.' },
    bushiness: { default: 1, min: 0.62, max: 1.28, about: 'Length and fullness of each attached spray of needles.' },
    count: { default: 32, min: 12, max: 64, about: 'Number of needles shaken free along the branch.' },
    speed: { default: 6.2, min: 4.2, max: 7.8, about: 'Launch speed of the fastest needles in units per second.' },
    spread: { default: 1.9, min: 0.8, max: 2.65, about: 'Angle in radians covered by the airborne fan.' },
    needleSize: { default: 1, min: 0.72, max: 1.4, about: 'Size of individual tumbling needles.' },
  },
  variants: {
    spruce: { about: 'A dense green spruce bough flings a broad shower of short needles.',
      colors: ['#38985c', '#16493b', '#a8dd58'], params: { bushiness: 1.25, count: 56, spread: 2.55, needleSize: 0.8 } },
    dryTwig: { about: 'A sparse dry twig tosses a few long copper needles in a sharp flick.',
      colors: ['#d88b35', '#803d22', '#ffe693'], speed: 1.24, params: { length: 2.7, bushiness: 0.65, needleSize: 1.38, count: 15 } },
    gentle: { about: 'A lightly brushed branch lifts slowly with a narrow sprinkle above its tip.',
      speed: 0.8, params: { bend: 0.7, speed: 4.4, spread: 0.9, count: 19 } },
    fishingPole: { about: 'A long slender fishing pole bows under tension, springs straight with a quick wobble and flicks a bright spray of water off its tip.',
      colors: ['#ffe08a', '#6b3f18', '#fffbe8'], speed: 0.94, scale: 1.08,
      params: { length: 3.85, bend: 1.56, count: 18, speed: 5.8, spread: 1.35, needleSize: 1.22 }, parts: { sprigs: { off: true } } },
  },
  build(fx) {
    const { length, bend, bushiness, count, speed, spread, needleSize } = fx.p as Record<
      'length' | 'bend' | 'bushiness' | 'count' | 'speed' | 'spread' | 'needleSize', number>;
    const calm = fx.reduced;
    const weight = Math.sqrt(fx.intensity);
    const grow = (u: number) => smooth(u / 0.075) * (1 - smooth((u - 0.69) / 0.21));
    const sweep = (u: number) => {
      const t = u - 0.235;
      if (calm) return bend * (-0.38 + 0.53 * smooth((u - 0.09) / 0.25));
      if (t < 0) return bend * (-0.8 - 0.2 * smooth(u / 0.09) + 1.84 * smooth((u - 0.1) / 0.135));
      return bend * (0.14 + 0.7 * Math.cos(29 * t) * Math.exp(-9 * t));
    };
    // A bowed stem shortens in projection. Its local tangent carries each side shoot.
    function stem(s: number, u: number): [number, number] {
      const h = sweep(u);
      const span = 1 - smooth((u - 0.78) / 0.12);
      return [-0.55 * length + span * (length - 0.19 * h * h * s) * s, -0.32 + span * (0.32 * s + h * s * s)];
    }
    fx.ribbon({ alpha: grow, name: 'stem', path: stem, segments: 18, width: u => 0.19 * grow(u),
      taper: s => 1 - 0.88 * s, color: ['secondary', 'secondary', 'primary'] });
    fx.ribbon({ alpha: grow, name: 'stem', segments: 12, width: u => 0.036 * grow(u), taper: s => 1 - s,
      path: (s, u) => { const [x, y] = stem(s, u); return [x, y + 0.053 * (1 - s)]; }, color: 'accent' });

    const launch: [number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? -1 : 1;
      const root = 0.19 + 0.094 * i + fx.rand.range(-0.019, 0.019);
      const reach = bushiness * (i === 8 ? 0.45 : 0.79 - root * 0.31) * fx.rand.range(0.9, 1.1);
      const tilt = i === 8 ? 0 : side * fx.rand.range(0.68, 1.15);
      const angle = (u: number) => Math.atan2(0.32 + 2 * root * sweep(u), length) + tilt;
      function shoot(s: number, u: number): [number, number] {
        const [x, y] = stem(root, u);
        const a = angle(u) - side * 0.21 * s;
        const d = s * reach * grow(u);
        return [x + d * Math.cos(a), y + d * Math.sin(a)];
      }
      if (side === 1 && i < 8) launch.push(shoot(0.83, 0.176 + 0.011 * launch.length));
      fx.ribbon({ alpha: grow, name: 'sprigs', path: shoot, segments: 5, width: u => 0.084 * grow(u),
        taper: s => 1 - 0.76 * s, color: ['secondary', 'primary'] });
      for (let j = 0; j < 9; j++) {
        const start = 0.09 + 0.095 * j;
        const offset = (j % 2 ? -1 : 1) * (1.06 - 0.7 * start) - side * 0.25 * start;
        const blade = bushiness * fx.rand.range(0.25, 0.43) * (1 - 0.22 * start);
        fx.ribbon({ alpha: grow, name: 'sprigs', segments: 3, width: u => 0.074 * grow(u) * Math.sqrt(bushiness),
          path: (s, u) => {
            const [x, y] = shoot(start, u);
            const a = angle(u) + offset - 0.17 * side * s;
            const d = s * blade * grow(u);
            return [x + d * Math.cos(a), y + d * Math.sin(a)];
          }, taper: s => (1 - s) * (1 + 1.35 * s),
          color: j % 3 === 0 ? ['primary', 'accent'] : j % 2 ? 'primary' : ['secondary', 'primary'],
        });
      }
    }

    // Take off at successive points on the moving wood, then let wind and gravity own the flight.
    for (let i = 0; i < 4; i++) {
      const u = 0.176 + 0.011 * i;
      const at = u * fx.duration;
      const v = speed * (calm ? 0.48 : 1) * (0.8 + 0.065 * i);
      const w = (fx.look.theme.pixel > 0 ? 0.043 : 0.072) * needleSize * Math.sqrt(weight) / fx.look.chunk;
      fx.sprites({ name: 'needles', at, emit: 0.04, count: count * fx.intensity / 4,
        from: { shape: 'point', at: launch[i]! },
        sprite: 'diamond', life: [0.55, 0.88], dir: 1.95 - i * 0.19, spread,
        speed: [0.62 * v, v], drag: 1.9, gravity: calm ? 6 : 11,
        size: [0.76 * w, 1.22 * w], aspect: [2.65, 3.85], rot: [0, Math.PI], spin: calm ? [-2, 2] : [-10, 10],
        sizeOver: t => 1 - smooth((t - 0.59) / 0.41),
        color: i % 2 ? ['accent', 'primary'] : ['primary', 'secondary'],
      });
    }
    fx.sound('whoosh', { at: 0.14, pitch: 1.45, volume: 0.42 });
  },
});
