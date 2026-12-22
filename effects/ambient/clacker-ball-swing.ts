import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clackerDowelFrame, clackerWoodenBase } from '../../shapes/ambient-clacker-ball-swing.ts';

type Params =
  | 'dowelCount'
  | 'frameSlide'
  | 'frameScale'
  | 'ringSpread'
  | 'barGlow'
  | 'sheenWidth'
  | 'dustPuffs'
  | 'jointSparks';

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const nDowels = Math.round(fx.p.dowelCount);
  const slide = fx.p.frameSlide;
  const sc = fx.p.frameScale;
  const rSpread = fx.p.ringSpread;
  const bGlow = fx.p.barGlow;
  const sW = fx.p.sheenWidth;
  const puffsN = Math.round(fx.p.dustPuffs);
  const sparksN = Math.round(fx.p.jointSparks);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Exact alignment between wooden base, upright dowels, joint rings, and top-bar light line!
  const frameQuad = 1.48 * sc;
  const frameCenterY = 0.12 * sc;
  const baseLineY = frameCenterY - 0.52 * frameQuad;
  const postH = 0.76 * frameQuad;
  const topBarY = baseLineY + postH + 0.02 * frameQuad;
  const barHalfW = 0.66 * frameQuad;

  const dur = 0.96;
  const lastSeatU = 0.18 + (nDowels - 1) * 0.09;
  const barSeatU = lastSeatU + 0.10;
  const barSeatAt = barSeatU * dur;

  const dowelX = (i: number): number => {
    const slot = nDowels <= 1 ? 0 : (i / (nDowels - 1)) * 2 - 1;
    return slot * 0.54 * frameQuad;
  };
  const dowelY = (i: number): number => baseLineY + (i % 2 === 0 ? -0.025 : 0.025) * frameQuad;

  // 1. Beveled walnut wooden base with pre-drilled dowel sockets.
  fx.shape(clackerWoodenBase, {
    name: 'walnutBase',
    at: 0,
    dur,
    pos: [0, baseLineY - 0.08 * frameQuad, 0.08 * frameQuad],
    facing: 'floor',
    size: [
      (u) => frameQuad * (u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.10)),
      (u) => 0.72 * frameQuad * (u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.10)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    alpha: flat ? 1 : keys([0, 0.28], [0.08, 1], [0.80, 1], [0.94, 0]),
    p: {
      open: keys([0, 0.28], [0.08, 1], [0.78, 1], [0.86, 0]),
      count: nDowels,
      glow: keys([0, 0.25], [barSeatU, 1.1 * bGlow], [0.78, 0.45], [0.90, 0]),
    },
  });

  // 2. Staggered pale dust rings puffing outward from each pre-drilled dowel joint on tap!
  for (let i = 0; i < nDowels; i++) {
    const seatAt = (0.18 + i * 0.09) * dur;
    const dx = dowelX(i);
    const dy = dowelY(i);
    const rw = rSpread * 1.04 * sc;
    const rh = rSpread * 0.34 * sc;
    fx.shape(ring, {
      name: 'jointRings',
      at: seatAt,
      dur: calm ? 0.24 : 0.28,
      pos: [dx, dy, 0],
      facing: 'floor',
      size: [rw, rh],
      color: 'accent',
      color2: 'primary',
      glow: soft ? 0.56 : 0,
      alpha: flat ? 1 : keys([0, 0.45], [0.18, 0.95], [0.68, 0.45], [0.92, 0]),
      p: {
        radius: ramp(0.20, 0.60, ease.outCubic),
        width: flat
          ? keys([0, 0.16], [0.22, 0.20], [0.56, 0.15], [0.64, 0])
          : keys([0, 0.13], [0.20, 0.17], [0.68, 0.08], [0.90, 0]),
        bloom: soft ? 0.72 : 0,
      },
    });
  }

  // 3. Turned walnut dowels + horizontal top bar sliding into place and locking square!
  fx.shape(clackerDowelFrame, {
    name: 'dowelFrame',
    at: 0,
    dur,
    pos: [0, frameCenterY, 0],
    facing: 'upright',
    size: (u) => frameQuad * (u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.10)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    alpha: flat ? 1 : keys([0, 0.28], [0.08, 1], [0.80, 1], [0.94, 0]),
    p: {
      open: keys([0, 0.28], [0.08, 1], [0.78, 1], [0.86, 0]),
      progress: ramp(0, 1),
      count: nDowels,
      slide: calm ? slide * 0.65 : slide,
      barGlow: bGlow,
    },
  });

  fx.light({
    name: 'dowelFrame',
    at: barSeatAt * 0.7,
    dur: 0.50,
    pos: [0, topBarY],
    color: own('dowelFrame') ? 'primary' : 'accent',
    intensity: keys([0, 0.15], [0.35, 1.25 * bGlow * k], [0.75, 0.45 * k], [1, 0]),
    radius: 2.1 * sc,
  });

  // 4. Faint luminous line of light running ONCE cleanly from left to right along the locked top bar!
  const sheenHead = ramp(0, 1, ease.outCubic);
  const sheenTail = keys([0, 0], [0.30, 0], [0.94, 1]);
  fx.ribbon({
    name: 'barSheen',
    at: barSeatAt,
    dur: calm ? 0.24 : 0.28,
    path: (s, _u) => [-barHalfW * 0.98 + s * barHalfW * 1.96, topBarY + 0.03 * sc, 0.04],
    head: sheenHead,
    tail: sheenTail,
    width: keys([0, sW * 0.85], [0.36, sW * 1.15], [0.86, 0]),
    color: soft ? ['primary', 'accent', hot('barSheen')] : ['primary', 'accent'],
    alpha: flat ? 1 : keys([0, 0.3], [0.2, 0.95], [0.78, 0.55], [0.94, 0]),
    glow: soft ? 0.78 : 0,
    segments: 20,
  });

  // 5. Fine pale sawdust puffs springing out of each pre-drilled hole as the dowels tap in (real gravity!).
  const totalPuffs = Math.round(puffsN * k * (calm ? 0.5 : 1));
  if (totalPuffs > 0) {
    const perDowel = Math.max(2, Math.round(totalPuffs / nDowels));
    for (let i = 0; i < nDowels; i++) {
      const seatAt = (0.18 + i * 0.09) * dur;
      const dx = dowelX(i);
      const dy = dowelY(i);
      fx.sprites({
        name: 'sawdustPuffs',
        at: seatAt,
        emit: 0.06,
        sprite: 'puff',
        count: perDowel,
        life: [0.18, 0.28],
        from: { shape: 'ring', r: 0.08 * sc, at: [dx, dy + 0.02] },
        depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.22 * sc,
        dir: Math.PI / 2,
        spread: 2.5,
        speed: calm ? [0.35, 0.75] : [0.65 * slide, 1.35 * slide],
        drag: 2.6,
        gravity: 1.65,
        spin: calm ? [-0.6, 0.6] : [-2.0, 2.0],
        size: flat
          ? [0.056 * Math.sqrt(sc), 0.095 * Math.sqrt(sc)]
          : [0.075 * Math.sqrt(sc), 0.13 * Math.sqrt(sc)],
        sizeOver: keys([0, 0.45], [0.24, 1], [0.76, 0.65], [1, 0]),
        ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
        color: ['primary', 'accent', 'secondary'],
        glow: soft ? 0.38 : 0,
      });
    }
  }

  // 6. Crisp varnish glints and fine wood flecks flicking off the seating joints & lock corners (real gravity!).
  const totalSparks = Math.round(sparksN * k * (calm ? 0.45 : 1));
  if (totalSparks > 0) {
    const perDowel = Math.max(2, Math.round(totalSparks / nDowels));
    for (let i = 0; i < nDowels; i++) {
      const seatAt = (0.18 + i * 0.09) * dur;
      const dx = dowelX(i);
      const dy = dowelY(i);
      fx.sprites({
        name: 'woodChips',
        at: seatAt,
        emit: 0.05,
        sprite: 'spark',
        count: perDowel,
        life: [0.16, 0.26],
        from: { shape: 'ring', r: 0.07 * sc, at: [dx, dy + 0.02] },
        depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.22 * sc,
        dir: Math.PI / 2,
        spread: 2.3,
        speed: calm ? [0.6, 1.1] : [1.05 * slide, 2.1 * slide],
        drag: 1.9,
        gravity: 2.55,
        rot: 'velocity',
        size: pixel
          ? [0.044 * Math.sqrt(sc), 0.062 * Math.sqrt(sc)]
          : [0.048 * Math.sqrt(sc), 0.076 * Math.sqrt(sc)],
        aspect: flat ? [1.4, 2.1] : [2.0, 3.2],
        sizeOver: keys([0, 0.75], [0.24, 1], [0.76, 0.35], [1, 0]),
        ...(flat ? {} : { alphaOver: fall(0.42, ease.out) }),
        color: [hot('woodChips'), 'accent', 'primary'],
        glow: soft ? 0.78 : 0,
      });
    }
  }

  // Soft woodworking dowel taps and crisp square-lock sheen chime.
  for (let i = 0; i < nDowels; i++) {
    const seatAt = (0.18 + i * 0.09) * dur;
    fx.sound('pop', { at: seatAt, pitch: 0.88 + 0.08 * i, volume: 0.56 });
  }
  if (!calm) {
    fx.feel({ at: barSeatAt, shake: 0.04, zoom: 0.012 });
  }
  fx.sound('hit', { at: barSeatAt, pitch: 1.08, volume: 0.52 });
  fx.sound('sparkle', { at: barSeatAt + 0.04, pitch: 1.22, volume: 0.48 });
}

export default defineEffect({
  id: 'ambient.clacker-ball-swing',
  title: 'Clacker Ball Swing',
  category: 'ambient',
  source: 'clacker-ball-swing/clacker-walnut-frame-dowel-set',
  use: 'Play on a workbench, crafting table or desk assembly beat: walnut dowels slide one by one into pre-drilled holes in a wooden base with soft dust rings, then the frame locks square as a faint line of light glides along the top bar.',
  find: {
    en: ['clacker', 'walnut frame', 'dowel', 'woodwork', 'joinery', 'desk toy', 'assembly', 'dust ring', 'top bar', 'craft'],
    zh: ['摆球木架', '胡桃木榫', '木工组装', '榫卯定位', '尘环', '顶杆流光'],
  },
  events: ['ui.confirm', 'checkpoint', 'footstep'],
  timing: 'once',
  duration: 1.06,
  extent: 2.2,
  extentMax: 3.4,
  elemental: true,
  params: {
    dowelCount: {
      default: 4,
      min: 2,
      max: 4,
      about: 'Number of walnut upright dowels sliding into pre-drilled holes in the wooden base; rounded to a whole number.',
    },
    frameSlide: {
      default: 1,
      min: 0.45,
      max: 1.65,
      about: 'Vertical travel distance each walnut dowel and top crossbar slides downward into its socket.',
    },
    frameScale: {
      default: 1.25,
      min: 0.78,
      max: 1.62,
      about: 'Overall size of the wooden workbench base, walnut dowel frame and joint dust rings, in units.',
    },
    ringSpread: {
      default: 0.95,
      min: 0.55,
      max: 1.5,
      about: 'Horizontal spread of each pale dust ring puffing outward from the pre-drilled dowel joints, in units.',
    },
    barGlow: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Brightness of the square-lock gleam sweeping once along the top crossbar.',
    },
    sheenWidth: {
      default: 0.08,
      min: 0.03,
      max: 0.16,
      about: 'Thickness of the faint line of light gliding across the locked top bar, in units.',
    },
    dustPuffs: {
      default: 18,
      min: 0,
      max: 36,
      about: 'Number of fine pale sawdust puffs jumping from the dowel joints on tap; 0 for none.',
    },
    jointSparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Number of crisp wood-fleck and varnish glints flicking off the seating joints; 0 for none.',
    },
  },
  variants: {
    walnutWorkshop: {
      about: 'Classic four-dowel satin walnut cradle: warm rich timber tones, generous dust puffs, crisp joint rings and golden top-bar sheen.',
      colors: ['#c98c54', '#5c3820', '#ffe7b3'],
      params: { dowelCount: 4, frameSlide: 1.2, dustPuffs: 28, barGlow: 1.4 },
    },
    birchStudio: {
      about: 'Pale Scandinavian birch frame: tall brisk two-dowel portal sliding cleanly with a bold ivory sheen and light sawdust.',
      colors: ['#ebd6b0', '#7a6955', '#fffcf0'],
      speed: 1.2,
      params: { dowelCount: 2, frameSlide: 1.45, dustPuffs: 8, sheenWidth: 0.13 },
    },
    ebonyBrass: {
      about: 'Polished ebony desk frame with gleaming brass top-bar lock line: oversized unhurried three-dowel joinery and wide joint rings.',
      colors: ['#d9a648', '#2e2938', '#fff0a6'],
      speed: 0.82,
      params: { dowelCount: 3, frameScale: 1.48, ringSpread: 1.35, barGlow: 1.65, jointSparks: 24 },
    },
    quietJoin: {
      about: 'Minimal dry-fit study: compact four-dowel cherry frame sliding gently with a soft top-bar glint and no loose dust, chips or rings.',
      colors: ['#b86b52', '#522c24', '#ffd8c2'],
      params: { frameScale: 0.9, frameSlide: 0.65, dustPuffs: 0, jointSparks: 0 },
      parts: { jointRings: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
