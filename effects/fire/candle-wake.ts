import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { snuffer, waxColumn, wakeLights } from '../../shapes/candle-wake.ts';
import { wakeFlame } from '../../shapes/fire-candle-wake-depth.ts';

type Param = 'count' | 'height' | 'width' | 'wax' | 'hood' | 'wake' | 'flutter' | 'bend';

/** Turned vertical wax pillar in view-space coordinates (right, up, toward viewer) so the play stays airborne in 3D. */
function waxSolid(wax: number): Extract<MeshSpec['geometry'], { kind: 'custom' }> {
  const n = 12;
  const profile: readonly (readonly [number, number])[] = [
    [0.30, -0.90 * wax], [0.36, -0.82 * wax], [0.36, 0.44 * wax], [0.34, 0.53 * wax], [0.23, 0.55 * wax],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const rings = profile.map(([r, y]) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i * TAU) / n;
      return add(r * Math.cos(t), y, r * Math.sin(t));
    }),
  );
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j]!, b = rings[j + 1]!;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      indices.push(a[i]!, b[i]!, a[k]!, b[i]!, b[k]!, a[k]!);
    }
  }
  const botC = add(0, profile[0]![1], 0);
  const topC = add(0, profile[profile.length - 1]![1], 0);
  const botR = rings[0]!, topR = rings[rings.length - 1]!;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    indices.push(botC, botR[i]!, botR[k]!, topC, topR[k]!, topR[i]!);
  }
  return { kind: 'custom', positions, indices };
}

/** Horizontal half-extent of the tongue's flame space: its swayed spine plus its half-width, with 0.25 of quad margin
 *  so the soft halo around the tongue still fades to nothing inside the quad. */
function tongueSpan(bend: number, sway: number, width: number): number {
  let max = 0;
  for (let k = 0; k <= 64; k++) {
    const t = k / 64;
    const spine = t * t * bend + sway * Math.sin(5.8 * t) * t;
    const reach = Math.abs(spine) + width * Math.sqrt(t) * (1 - t) * (3.8 - 2.42 * t);
    if (reach > max) max = reach;
  }
  return max + 0.25;
}

function light(fx: Fx<Param>, calm: boolean): void {
  const { height, width, wax, hood, wake, flutter, bend, count: candles } = fx.p as Record<Param, number>;
  const count = Math.round(candles);
  const scale = Math.sqrt(fx.intensity) * (count === 1 ? 1 : 0.8);
  const smooth = (v: number) => ease.smooth(clamp01(v));
  const present = (u: number) => smooth(u / 0.09) * smooth((0.96 - u) / 0.18);
  const size = (u: number) => present(u) * scale;
  const flat = fx.look.solid > 0;
  // The wax pillar's foot sits at -1.75 * wax * size below the wick; the candle stays centred on its
  // play point while its floor light pool lies flat at that base and the lathe core sits behind the face.
  const foot = 1.75 * wax;
  const pillar = waxSolid(wax);
  const grouped = count === 3 && !flat;
  const heats: ((u: number) => number)[] = [];
  const centers: ((u: number) => number)[] = [];
  for (let i = 0; i < count; i++) {
    const side = i - (count - 1) * 0.5;
    const offset = side * 1.46;
    const x = (u: number) => offset * size(u);
    const phase = fx.rand.next() * TAU;
    const start = 0.075 + 0.025 * Math.abs(side);
    const open = (u: number) => smooth((u - start) / wake) * smooth((0.862 - u) / 0.162);
    const heat = (u: number) => smooth((u - start - 0.045) / wake) * smooth((0.86 - u) / 0.16);
    const breathe = (u: number) => calm ? 0 : flutter * (0.63 * Math.sin(31 * u + phase) + 0.37 * Math.sin(54 * u + phase));
    const length = (u: number) => height * size(u) * heat(u) * (1 + 0.095 * breathe(u));
    const lean = (u: number) => (side === 0 ? 0.22 * Math.sin(phase) : -Math.sign(side)) * bend * smooth((u - start) / (wake + 0.22)) + 0.1 * breathe(u);
    const sway = (u: number) => 0.09 * breathe(u);
    const span = (u: number) => tongueSpan(lean(u), sway(u), width);

    // 1. The flame's light falls on the floor under the candle: a pool laid flat beneath the wax foot,
    //    centred under the pillar and spilling slightly behind it. Flat themes use a solid disc that
    //    grows and shrinks with the flame instead of fading, so it leaves no see-through patch.
    if (flat) {
      fx.shape(disc, {
        name: 'flame', facing: 'floor', pos: u => [x(u), -foot * size(u), -0.27 * size(u)],
        size: [u => 0.9 * size(u) * heat(u), u => 0.4 * size(u) * heat(u)],
        color: 'primary', color2: 'accent', alpha: 1, glow: 0, p: { radius: 0.86, hole: 0, bloom: 0 },
      });
    } else if (grouped) {
      heats.push(heat);
      centers.push(u => 0.32 * height * heat(u) * (1 + 0.095 * breathe(u)));
      if (i === 0) {
        const shared = { count, heat0: (u: number) => heats[0]!(u), heat1: (u: number) => heats[1]!(u), heat2: (u: number) => heats[2]!(u) };
        fx.shape(wakeLights, {
          name: 'flame', facing: 'floor', pos: u => [0, -foot * size(u), -0.27 * size(u)],
          size: [u => 2.41 * size(u), u => 0.42 * size(u)], color: 'primary', color2: 'accent', glow: 1,
          p: { ...shared, spread: 0.42 },
        });
        fx.shape(wakeLights, {
          name: 'flame', pos: [0, 0, 0], facing: 'upright', color: 'primary', color2: 'secondary', glow: 1,
          size: [u => (2.1 + width) * size(u), u => (width + 1.15) * size(u)],
          p: { ...shared, spread: width + 1.15, body: 1, size: width + 0.64,
            y0: u => centers[0]!(u), y1: u => centers[1]!(u), y2: u => centers[2]!(u) },
        });
      }
    } else {
      fx.shape(glow, {
        name: 'flame', facing: 'floor', pos: u => [x(u), -foot * size(u), -0.27 * size(u)],
        size: [u => 0.95 * size(u), u => 0.42 * size(u)],
        color: 'primary', color2: 'accent', alpha: u => 0.55 * heat(u), glow: 1, p: { radius: 1, power: 1.7 },
      });
    }

    // 2. The soft halo around the flame stays a camera-facing glow, as light should.
    if (fx.look.solid === 0 && !grouped) {
      fx.shape(glow, {
        name: 'flame', color: 'primary', color2: 'secondary', glow: 1,
        pos: u => [x(u), 0.32 * length(u), 0], size: u => size(u) * (width + 0.64) * heat(u),
        alpha: u => 0.5 * heat(u), p: { power: 1.9 },
      });
    }

    // 3. A turned wax core sits inside the decorated face. Its radius follows
    // the same contraction as the spacing between the wicks.
    fx.mesh({ name: 'candle', space: 'view', size, pos: u => [x(u), -0.85 * wax * size(u), 0],
      variation: 0, fallback: 'none', geometry: pillar,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.27, emissive: 0.04 });
    fx.shape(waxColumn, {
      name: 'candle', color: 'secondary', color2: 'accent', color3: 'core', facing: 'upright',
      pos: u => [x(u), -0.85 * wax * size(u), 0.16 * size(u)], size: [u => 0.46 * size(u), u => wax * size(u)],
      p: { heat },
    });

    // 4. The flame tongue is a fire volume with real thickness in three.js, wrapped around the wick and standing
    //    upright above the wax; the authored tongue stays its ordinary 2D fallback (and the drawing in flat themes).
    //    Its turbulence and upward flow follow the flutter parameter.
    fx.volume({
      name: 'flame', material: 'fire', fallback: wakeFlame,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.5,
      pos: u => [x(u), length(u) * 0.47],
      size: [u => span(u) * size(u) * heat(u) ** 0.78, u => length(u) / 1.3],
      thickness: 0.7, density: 1, turbulence: 0.35 + 0.25 * flutter, flow: 0.35 + 0.25 * flutter,
      p: { width, bend: lean, sway, span },
    });

    // 5. A warm point light at the heart of the flame lights the floor and scene around the candle in three.js.
    fx.light({
      name: 'flame', color: 'accent', pos: [offset * scale, 0.47 * height * scale],
      radius: 2.0 * scale, intensity: u => heat(u) * (0.25 + 0.35 * size(u)),
    });

    // The rim moves first, leaving room for the wick to bloom underneath it.
    fx.shape(snuffer, {
      name: 'cone', color: 'secondary', color2: 'primary', color3: 'accent', facing: 'upright',
      size: [u => hood * size(u), u => hood * 0.82 * size(u)],
      pos: u => [x(u), (0.58 * hood + 0.04 + (height + 0.13) * (calm ? 0.72 + 0.28 * open(u) : open(u))) * size(u), 0.08 * hood * size(u)],
      p: { heat },
    });
  }

  // 6. Embers lift off the wicks and flame bodies in real space: a single spatial field born through a from3d box
  //    around every candle, so they drift at different depths, rise on their own buoyancy and lean with scene wind.
  const flameY = 0.47 * height * scale;
  const span = ((count - 1) * 1.46 + 0.62) * scale;
  fx.field({
    name: 'flame', sprite: 'mote',
    at: fx.duration * (0.16 + 0.3 * wake), emit: fx.duration * (0.46 - 0.25 * wake),
    count: Math.max(1, Math.round((15 + count * 2) * fx.intensity * (calm ? 0.3 : 1))),
    life: [0.3, 0.66],
    from3d: { shape: 'box', at: [0, flameY, 0], w: span, h: height * 0.85 * scale, d: 0.32 * scale },
    dir: Math.PI / 2, spread: 0.78, tilt: 0.2,
    speed: [(calm ? 0.05 : 0.1) * scale, (calm ? 0.2 : 0.42) * scale],
    gravity: -0.24 * scale * (calm ? 0.35 : 1), drag: 1.15, dragZ: 1.0,
    flow: { strength: 0.08 * scale * (calm ? 0.3 : 1), scale: 0.48, scroll: 0.9, z: 0.12 * scale * (calm ? 0.3 : 1) },
    size: [0.028 * scale, 0.062 * scale],
    sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
    // Flat themes cannot draw see-through paint: there the ember shrinks away at constant alpha instead of fading.
    alphaOver: flat ? 1 : keys([0, 0], [0.1, 1], [0.62, 0.7], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });
  fx.sound('whoosh', { volume: 0.23, pitch: 1.42 });
}

export default defineEffect({
  id: 'fire.candle-wake',
  title: 'Candle waking under a cone',
  category: 'fire',
  use: 'Place at the wick when a snuffer lifts and the candle beneath it springs back to life.',
  find: {
    en: ['candle flame waking under cone', 'lift candle snuffer', 'relight wick', 'rekindle a candle', 'candle ignition'],
    zh: ['锥形罩下烛火复燃', '提起灭烛罩', '点亮蜡烛', '烛芯重燃'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.4, elemental: true,
  kind: 'flame', objects: ['candle', 'cone'],
  center: [0, 0.42], extent: 1.95, extentMax: 2.65,
  params: {
    count: { default: 1, min: 1, max: 3, about: 'Number of evenly spaced candle wicks.' },
    height: { default: 1.08, min: 0.72, max: 1.37, about: 'Height of a fully lit flame and the lift of its cone.' },
    width: { default: 0.29, min: 0.17, max: 0.39, about: 'Width of the teardrop of fire around the wick.' },
    wax: { default: 0.78, min: 0.48, max: 1.02, about: 'Length of the wax pillar below the wick.' },
    hood: { default: 0.63, min: 0.42, max: 0.76, about: 'Radius of each conical snuffer.' },
    wake: { default: 0.26, min: 0.12, max: 0.48, about: 'Fraction of the cue spent raising the cone and catching fire.' },
    flutter: { default: 0.85, min: 0.15, max: 1.5, about: 'Strength of the flame tip flicker.' },
    bend: { default: 0.39, min: 0.08, max: 0.59, about: 'How far the outer flames bow towards the middle of a group.' },
  },
  variants: {
    inward: {
      about: 'Two uncovered candles kindle together and bow towards each other.',
      params: { count: 2, bend: 0.59, height: 1.3, flutter: 0.42 }, parts: { cone: { off: true } },
    },
    vigil: {
      about: 'Three low votives light slowly beneath small hoods for a vigil.',
      params: { count: 3, wax: 0.48, height: 0.83, hood: 0.49, wake: 0.42, flutter: 0.23 }, speed: 0.78,
    },
    bluePilot: {
      about: 'A short blue pilot flame snaps on above a tall taper.',
      colors: ['#2199ff', '#364292', '#59f6fa', '#e4ffff'],
      params: { height: 0.75, width: 0.18, wax: 1.01, wake: 0.13, hood: 0.47 }, speed: 1.3,
    },
  },
  build: fx => light(fx, false),
  reduced: fx => light(fx, true),
});
