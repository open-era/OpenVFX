import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { doorMat, matRipple, newsprint } from '../../shapes/springy-doormat.ts';

const smooth = (t: number) => ease.smooth(clamp01(t));
const DURATION = 2.05;

type Params = 'span' | 'depth' | 'press' | 'spring' | 'reach' | 'ripples' | 'paper' | 'flakes' | 'scatter' | 'fall';

export default defineEffect({
  id: 'ambient.newspaper-doormat',
  title: 'Newspaper landing on springy doormat',
  category: 'ambient',
  use: 'Place a doormat on the floor where a paper or parcel drops: the sheet flutters down, presses the mat in and the springy mat bounces back.',
  find: {
    en: ['newspaper landing on springy doormat', 'paper drops on doormat', 'newspaper thuds onto welcome mat', 'springy mat compresses and rebounds', 'newspaper bounce on door mat'],
    zh: ['报纸落在弹簧地垫上', '报纸砸在门垫上', '地垫受压回弹', '门垫上的报纸'],
  },
  events: ['land', 'hit.light'],
  timing: 'once', duration: DURATION, extent: 2.05, extentMax: 3.7,
  kind: 'deform', objects: ['mat', 'newspaper'],
  params: {
    span: { default: 1.6, min: 1.15, max: 2.2, about: 'Half-width of the doormat in units.' },
    depth: { default: 1.05, min: 0.75, max: 1.45, about: 'Half-depth of the doormat in units.' },
    press: { default: 0.62, min: 0.25, max: 1, about: 'How far the mat sinks under the newspaper.' },
    spring: { default: 0.8, min: 0.25, max: 1.4, about: 'Strength of the mat springing back up after the press.' },
    reach: { default: 0.95, min: 0.5, max: 1.35, about: 'How far the bounce rings spread across the floor, relative to the mat width.' },
    ripples: { default: 2, min: 1, max: 4, about: 'How many bounce rings the mat gives off.' },
    paper: { default: 1, min: 0.65, max: 1.35, about: 'Size of the newspaper relative to the mat.' },
    flakes: { default: 12, min: 4, max: 24, about: 'Torn paper scraps kicked up by the landing.' },
    scatter: { default: 1, min: 0.45, max: 1.4, about: 'How widely the paper scraps fly.' },
    fall: { default: 0.55, min: 0.35, max: 0.8, about: 'Seconds the newspaper takes to fall onto the mat.' },
  },
  variants: {
    heavyPaper: {
      about: 'A heavy Sunday edition thuds onto a thick mat with a deep press and a slow, tired rebound.',
      colors: ['#b9a27b', '#4b3b2c', '#e0cfa9', '#fff5dc'],
      params: { span: 1.9, depth: 1.25, paper: 1.3, press: 0.95, spring: 0.45, fall: 0.74, flakes: 20, scatter: 1.2 },
    },
    lightFlyer: {
      about: 'A thin flyer flutters down fast onto a small mat that snaps back quickly.',
      colors: ['#73c8f2', '#25476b', '#ffd763', '#fffbe6'],
      params: { span: 1.25, depth: 0.85, paper: 0.68, press: 0.32, spring: 1.15, fall: 0.36, flakes: 5, reach: 0.68, ripples: 1 },
    },
    deepBounce: {
      about: 'An extra springy doormat kicks back hard, throwing wide rings and a high spray of torn scraps.',
      colors: ['#ff8a4c', '#3d1f4a', '#ffe14d', '#fff8e0'],
      params: { press: 0.85, spring: 1.38, reach: 1.3, ripples: 4, flakes: 22, scatter: 1.38, fall: 0.5 },
    },
  },
  build(fx) {
    const { span, depth, press, spring, reach, ripples, paper, flakes, scatter, fall } = fx.p as Record<Params, number>;
    const dur = fx.duration;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const k = Math.sqrt(fx.intensity);
    const s = span * k;
    const dpt = depth * k;
    const land = fall;

    // Seeded pose of the landing: a slight turn and off-centre rest, and a fluttering approach from one side.
    const restX = fx.rand.range(-0.13, 0.13) * s;
    const restY = fx.rand.range(-0.09, 0.09) * dpt;
    const restRot = fx.rand.range(-0.15, 0.15);
    const side = fx.rand.sign();
    const phase = fx.rand.range(0, Math.PI * 2);
    const wHalf = 0.64 * s * paper;
    const hHalf = 0.46 * s * paper;
    const startOffX = side * fx.rand.range(0.28, 0.5) * wHalf;
    const startOffY = fx.rand.range(0.58, 0.78) * wHalf;

    // The mat's press: a quick sink, then an underdamped spring that overshoots upward and settles.
    const loadRaw = (t: number) => {
      const x = t - land;
      if (x <= 0) return 0;
      const x0 = Math.max(0, x - 0.08);
      if (calm) return smooth(x / 0.08) * Math.exp(-3.0 * x);
      return smooth(x / 0.08) * Math.exp(-2.2 * x0) * Math.cos(5.0 * x0);
    };
    const sagOf = (t: number) => Math.max(0, loadRaw(t)) * press;
    const overOf = (t: number) => Math.max(0, -loadRaw(t)) * (calm ? 0.35 : spring);

    const closeEnv = (t: number) => smooth((dur - t) / 0.18);
    const env = (t: number) => closeEnv(t);

    // Doormat: woven ground rectangle that pinches in while pressed and rings outward on the rebound.
    fx.shape(doorMat, {
      name: 'mat', space: 'ground', dur,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      size: [
        u => {
          const t = u * dur;
          return s * env(t) * (1 - 0.16 * Math.min(1, sagOf(t)) + 0.07 * Math.min(1.2, overOf(t)));
        },
        u => {
          const t = u * dur;
          return dpt * env(t) * (1 - 0.14 * Math.min(1, sagOf(t)) + 0.065 * Math.min(1.2, overOf(t)));
        },
      ],
      p: {
        aspect: dpt / Math.max(0.01, s),
        press: u => Math.min(1, sagOf(u * dur)),
        spring: u => Math.min(1, overOf(u * dur)),
        weave: 4.2,
        border: 0.11,
      },
    });

    // Newspaper: falls from above the far side, fluttering, then lies on the mat.
    const progressOf = (t: number) => clamp01(t / land);
    const fallOff = (t: number) => {
      const p = progressOf(t);
      return 1 - p * p;
    };
    const paperPos = (t: number): [number, number] => {
      const f = fallOff(t);
      return [restX + startOffX * f, restY + startOffY * f];
    };
    const landing = (t: number) => {
      const p = progressOf(t);
      return 0.42 + 0.58 * p ** 1.35;
    };
    const paperRot = (t: number) => {
      const p = progressOf(t);
      if (t <= land) {
        const airn = 1 - smooth(p);
        return restRot + airn * (side * 0.32 + Math.sin(p * 9.0 + phase) * 0.17);
      }
      const x = t - land;
      return restRot + (calm ? 0 : 0.05 * spring * Math.exp(-7 * x) * Math.sin(18 * x));
    };
    const flutterOf = (t: number) => (1 - smooth(progressOf(t))) * (calm ? 0.35 : 1);
    const curlOf = (t: number) => {
      const p = progressOf(t);
      if (t <= land) return 0.10 + 0.35 * (1 - smooth(p));
      const x = t - land;
      return 0.10 + (calm ? 0.05 : 0.22 * (0.5 + 0.5 * spring) * Math.exp(-5 * x) * Math.abs(Math.sin(6.5 * x)));
    };

    // The springy mat's bounce rings rolling outward along the floor.
    const ringCount = Math.max(1, Math.round(ripples));
    const starts = [0, 0.24, 0.50, 0.70];
    const weights = [1, 0.74, 0.54, 0.38];
    const ringDurs = [0.72, 0.58, 0.46, 0.38];
    const ringReach = s * (0.5 + 0.55 * reach) * (calm ? 0.82 : 1);
    for (let i = 0; i < ringCount; i += 1) {
      const w = weights[i] ?? 0.36;
      const ringSize = ringReach * w;
      fx.shape(matRipple, {
        name: 'ripple', space: 'ground', at: land + (starts[i] ?? 0.5), dur: (ringDurs[i] ?? 0.38) * (calm ? 1.12 : 1),
        size: ringSize, color: 'accent', color2: 'accent', color3: 'core',
        glow: flat ? 0.05 : 0.5,
        alpha: flat ? 1 : keys([0, 0.9], [0.55, 0.55], [1, 0]),
        p: {
          radius: ramp(0.14, 0.9, ease.outCubic),
          width: ramp(0.12 * w + 0.035, 0.02, ease.out),
          waves: 4,
          wobble: 0.02 + 0.025 * spring,
          bloom: 1,
        },
      });
    }

    // Contact shadow under the newspaper, tightening as it gets close to the mat.
    fx.shape(disc, {
      name: 'newspaper', space: 'ground', dur,
      color: 'secondary', color2: 'secondary', glow: 0,
      pos: u => paperPos(u * dur),
      size: [
        u => {
          const t = u * dur;
          return wHalf * 0.86 * (0.6 + 0.4 * smooth(progressOf(t))) * closeEnv(t);
        },
        u => {
          const t = u * dur;
          return hHalf * 0.9 * (0.6 + 0.4 * smooth(progressOf(t))) * closeEnv(t);
        },
      ],
      alpha: u => {
        const t = u * dur;
        return 0.48 * (0.28 + 0.72 * smooth(progressOf(t))) * closeEnv(t);
      },
      p: { radius: 0.94, hole: -0.1, bloom: 0 },
    });

    fx.shape(newsprint, {
      name: 'newspaper', space: 'ground', dur,
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
      pos: u => paperPos(u * dur),
      size: [
        u => wHalf * landing(u * dur) * closeEnv(u * dur),
        u => hHalf * landing(u * dur) * closeEnv(u * dur),
      ],
      rot: u => paperRot(u * dur),
      p: {
        aspect: wHalf / Math.max(0.01, hHalf),
        crease: 1,
        curl: u => curlOf(u * dur),
        flutter: u => flutterOf(u * dur),
      },
    });

    // Torn paper scraps: a spatial burst that hops up off the sheet in 3D and rains back down.
    const bits = Math.max(1, Math.round(flakes * fx.intensity));
    const bitK = (0.85 + 0.25 * paper) * k;
    fx.field({
      name: 'flecks', sprite: 'shard', at: land, count: bits, emit: 0, life: [0.5, 0.95],
      from3d: { shape: 'box', w: wHalf * 1.5, h: 0.07, d: hHalf * 1.5, at: [restX, 0.06, restY] },
      dir: Math.PI / 2, spread: calm ? 1.7 : 2.15,
      speed: [1.9 * scatter * k, 3.3 * scatter * k],
      gravity: 6.2, gravityZ: 0, drag: 2.6,
      size: [0.09 * bitK, 0.16 * bitK],
      aspect: [1.0, 1.75],
      rot: [0, Math.PI * 2], spin: [-7, 7],
      sizeOver: keys([0, 0.55], [0.1, 1], [0.72, 0.85], [1, 0]),
      alpha: flat ? 1 : 0.95,
      alphaOver: fade(0.06, 0.35),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.35 : 0,
    });

    fx.sound('whoosh', { at: Math.max(0.01, land - 0.34), volume: calm ? 0.12 : 0.16, pitch: 1.4 });
    fx.sound('hit', { at: land, volume: 0.42, pitch: 0.72 });
    fx.sound('pop', { at: land + 0.2, volume: 0.2, pitch: 1.25 });
    fx.feel({ at: land, shake: 0.07, zoom: 0.025 });
    fx.signal('land', land);
  },
});
