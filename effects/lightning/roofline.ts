import { defineEffect, fall, keys } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Point = [number, number, number];

function sample(points: Point[], s: number): Point {
  const t = Math.max(0, Math.min(1, s)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  const [x, y, z] = points[i]!;
  const [a, b, c] = points[i + 1]!;
  return [x + (a - x) * (t - i), y + (b - y) * (t - i), z + (c - z) * (t - i)];
}

export default defineEffect({
  id: 'lightning.roofline',
  title: 'Roofline lightning',
  category: 'lightning',
  use: 'Place at the middle of a row of roofs when a storm lights up the gables and chimney pots in succession.',
  find: {
    en: ['white lightning outline on roofs', 'electric roofline', 'lightning tracing rooftops', 'storm over gables', 'arcing along the eaves'],
    zh: ['屋顶白色闪电轮廓', '屋脊电弧', '闪电沿屋檐蔓延', '雷雨中的屋顶', '烟囱放电'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.2, extent: 3.45, extentMax: 4.65,
  kind: 'trace', objects: ['roofs'], elemental: true,
  params: {
    span: { default: 6, min: 4.6, max: 8, about: 'Distance between the two outer eaves in units.' },
    pitch: { default: 1.62, min: 1.15, max: 2.1, about: 'Height of the middle gable above the eaves.' },
    width: { default: 0.085, min: 0.052, max: 0.14, about: 'Thickness of the incandescent channel in units.' },
    jag: { default: 0.085, min: 0.02, max: 0.17, about: 'How far the charge strays from a straight roof edge.' },
    travel: { default: 0.38, min: 0.2, max: 0.54, about: 'Seconds for the leading spark to cross the roofs.' },
    reach: { default: 0.93, min: 0.42, max: 1.48, about: 'Length of the forked discharges above the ridges.' },
    sparks: { default: 8, min: 3, max: 16, about: 'Number of sparks shed by each peak as the charge arrives.' },
  },
  variants: {
    sheetLightning: {
      about: 'A broad ice-white flash races across low roofs and throws long blue forks.',
      colors: ['#9cdcff', '#4258b0', '#d9f7ff', '#ffffff'], params: { width: 0.13, pitch: 1.2, travel: 0.2, reach: 1.4 },
    },
    dryStorm: {
      about: 'Amber fire crawls across a steep row of gables with a shower of sparks.',
      colors: ['#ff9639', '#a33751', '#ffe075', '#fff9dc'], params: { pitch: 2, travel: 0.53, sparks: 16, jag: 0.145 },
    },
    static: {
      about: 'A fine violet charge hugs a short roofline without shedding sparks.',
      colors: ['#b089fd', '#593b9a', '#ed93ff', '#faf0ff'], params: { span: 4.7, width: 0.06, jag: 0.035, reach: 0.48 },
      parts: { sparks: { off: true } }, speed: 0.78,
    },
  },
  build(fx) {
    const { span, pitch, width, jag, travel, reach, sparks } = fx.p as Record<
      'span' | 'pitch' | 'width' | 'jag' | 'travel' | 'reach' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const stroke = width * k * Math.sqrt(fx.look.chunk);
    const eave = -0.48;
    const half = span / 6;
    const profile: Point[] = [];
    const charge: Point[] = [];
    const trim = keys([0, 0], [0.08, 1], [0.6, 1], [0.72, 0.68], [0.81, 0], [1, 0]);
    const level = () => 1;

    // Stagger the three gables in depth so the town skyline separates naturally as the camera orbits.
    const houseZ = [-0.32, 0.28, -0.22].map(v => v * k);
    // Each slope has sixteen samples. The two outside slopes turn up and over
    // chimney pots; the corners and the peaks pin the wandering wire in place.
    for (let house = 0; house < 3; house++) {
      const cx = (house - 1) * 2 * half;
      const height = pitch * [0.74, 1, 0.63][house]!;
      const peak = eave + height;
      const hz = houseZ[house]!;
      const zStart = house > 0 ? (houseZ[house - 1]! + hz) / 2 : hz;
      const zEnd = house < 2 ? (hz + houseZ[house + 1]!) / 2 : hz;
      for (let j = house ? 1 : 0; j <= 32; j++) {
        const d = Math.abs(j - 16);
        const chimney = (house === 0 && j < 16) || (house === 2 && j > 16);
        let x = cx + half * (j / 16 - 1);
        let y = peak - height * d / 16;
        const corner = chimney && d >= 7 && d <= 12;
        if (corner) {
          const edge = d === 11 ? 12 : d === 8 ? 7 : d;
          x = cx + (house - 1) * half * edge / 16;
          if (d > 7 && d < 12) y = peak - height * 0.16;
        }
        // Blend smoothly across the valley eaves so the ridge line bridges between staggered houses.
        const z = j < 8 ? zStart + (hz - zStart) * (j / 8)
          : j > 24 ? hz + (zEnd - hz) * ((j - 24) / 8) : hz;
        profile.push([x, y, z]);
        const noise = !corner && d % 16 !== 0 ? jag * fx.rand.range(-1, 1) : 0;
        const noiseZ = !corner && d % 16 !== 0 ? jag * fx.rand.range(-1.6, 1.6) : 0;
        charge.push([x + noise * 0.42, y + noise, z + noiseZ]);
      }

      // A short return under each eave and a divided attic light make the
      // roof readable without painting over the entire building below it.
      for (const side of [-1, 1]) {
        const x = cx + side * half * 0.83;
        const eaveZ = side < 0 ? zStart + (hz - zStart) * 0.17 : hz + (zEnd - hz) * 0.83;
        fx.ribbon({ name: 'roofs', dur: 1.12, segments: 2,
          path: s => [x, eave + height * 0.14 - 0.9 * s, eaveZ - 0.06 * k],
          width: u => 0.085 * trim(u), taper: s => 1 - s * s, color: ['secondary', 'primary'] });
        for (const row of [0, 1]) {
          fx.ribbon({ name: 'roofs', dur: 1.12, segments: 2,
            path: s => [cx + side * half * 0.095, eave + height * 0.25 - 0.22 * row - 0.17 * s, hz - 0.06 * k],
            width: u => 0.13 * half * trim(u), taper: level, color: ['accent', 'primary'], glow: 0.25 });
        }
      }
    }
    fx.ribbon({ name: 'roofs', dur: 1.12, segments: 96,
      path: s => { const [x, y, z] = sample(profile, s); return [x, y - 0.115, z - 0.07 * k]; },
      width: u => 0.21 * trim(u), taper: level, color: 'secondary' });

    const head = (u: number) => Math.min(1, u * 1.12 / travel);
    const tail = (u: number) => Math.min(1, Math.max(0, (u - 0.59) / 0.37) ** 1.45);
    const power = keys([0, 0.55], [0.08, 1], [0.42, 0.88], [0.51, 1.16], [0.78, 0.76], [0.93, 0], [1, 0]);
    const path = (s: number) => sample(charge, s);
    fx.ribbon({ name: 'corona', dur: 1.12, path, head, tail, segments: 96, taper: level,
      width: u => stroke * 2.5 * power(u), color: ['primary', 'accent', 'primary'], glow: 0.62 });
    fx.ribbon({ name: 'channel', dur: 1.12, path, head, tail, segments: 96, taper: level,
      width: u => stroke * 1.42 * power(u), color: fx.recoloured('channel', true) ? 'primary' : 'core', glow: 0.95 });

    for (let i = 0; i < 3; i++) {
      const at = travel * (i + 0.5) / 3;
      const [x, y, z] = profile[16 + i * 32]!;
      const sign = i === 0 ? -1 : 1;
      const lean = sign * fx.rand.range(0.23, 0.52);
      const leanZ = fx.rand.range(-0.35, 0.35);
      const length = reach * (i === 1 ? 1.52 : 1.12);
      const fork: Point[] = [[x, y, z]];
      for (let j = 1; j <= 8; j++) {
        const t = j / 8;
        fork.push([
          x + length * (t * lean + fx.rand.range(-0.15, 0.15)),
          y + length * t,
          z + length * (t * leanZ + fx.rand.range(-0.16, 0.16)),
        ]);
      }
      const [bx, by, bz] = fork[3]!;
      const twigZ = fx.rand.sign() * length;
      const twig: Point[] = [
        [bx, by, bz],
        [bx - sign * length * 0.26, by + length * 0.12, bz + twigZ * 0.14],
        [bx - sign * length * 0.19, by + length * 0.2, bz + twigZ * 0.24],
        [bx - sign * length * 0.46, by + length * 0.39, bz + twigZ * 0.36],
      ];
      for (const line of [fork, twig]) {
        fx.ribbon({ name: 'forks', at, dur: 0.43, segments: line.length - 1,
          path: s => sample(line, s), head: u => Math.min(1, 6 * u),
          width: u => stroke * (line === fork ? 1.5 : 0.98) * (1 - u * u), taper: s => 1 - s ** 2,
          color: ['core', 'core', 'primary'], glow: 0.85 });
      }
      if (fx.look.edge > 0.2) {
        fx.shape(glow, { name: 'corona', at, dur: 0.54, pos: [x, y, z], facing: 'camera', size: 0.78 * k,
          color: 'primary', alpha: u => 0.63 * (1 - u) ** 2, glow: 1, p: { power: 1.6 } });
      }
      fx.shape(burst, { name: 'crowns', at, dur: 0.3, pos: [x, y, z], facing: 'camera', size: u => 0.47 * k * (1 - u * u),
        rot: fx.rand.angle(), color: 'accent', color2: 'core', glow: 0.85,
        p: { spikes: 5, sharp: 2.8, inner: 0.15, jitter: 0.35 } });
      fx.sprites({ name: 'sparks', at, sprite: 'spark', count: sparks * fx.intensity, from: { shape: 'point', at: [x, y] },
        depthOffset: (p) => z + (p.r[3] - 0.5) * 1.6 * k * p.u,
        emit: 0.055, life: [0.21, 0.45], dir: Math.PI / 2, spread: 3.6, speed: [1.8, 4.6], gravity: 10, drag: 3,
        size: [0.034, 0.066], sizeOver: fall(0.28), aspect: [1.5, 3.5], color: ['core', 'accent', 'primary'], glow: 0.9 });
    }
    fx.sound('hit', { at: travel / 2, volume: 0.45, pitch: 1.45 });
    fx.feel({ shake: 0.045 });
  },
});
