import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { stripperJaws, wireCable } from '../../shapes/tech-insulation-curl-strip.ts';

type Params =
  | 'curlTightness'
  | 'unwindSpeed'
  | 'jacketWidth'
  | 'stripLength'
  | 'jawSize'
  | 'slideOff'
  | 'shavings'
  | 'glints';

const DURATION = 1.45;
const ACTIVE_DUR = 1.34;
const EXIT_U = 0.76;

/** Shared builder for both normal and reduced-motion (`calm`) plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const tightness = fx.p.curlTightness;
  const speed = fx.p.unwindSpeed;
  const jacketW = fx.p.jacketWidth;
  const stripLen = fx.p.stripLength;
  const jawScale = fx.p.jawSize;
  const slideDist = fx.p.slideOff;

  // Bold cable geometry shifted slightly left so the rightward peel + slithering spiral sit dead-center in the frame.
  const shiftX = -0.35;
  const leftLen = 1.1;
  const halfWireLen = (leftLen + stripLen) * 0.5;
  const cutWorldX = shiftX - halfWireLen + leftLen;
  const rightTipX = shiftX + halfWireLen;

  // Quad sizing for wireCable with >= 0.34 isotropic margin so halos and ink never touch quad edges.
  const cableQuadH = Math.max(0.88, jacketW * 2.15);
  const cableQuadW = halfWireLen + 0.36 * cableQuadH;
  const cableAsp = cableQuadW / cableQuadH;
  const cutIsoX = ((cutWorldX - shiftX) / cableQuadW) * cableAsp;
  const rightIsoX = ((rightTipX - shiftX) / cableQuadW) * cableAsp;
  const jacketThickUv = Math.min(0.46, Math.max(0.18, (jacketW * 0.5) / cableQuadH));

  // Timing milestones driven by unwindSpeed: jaw bite, jacket peel & spiral roll-up, slide-off, hold, exit.
  const biteT = 0.16;
  const peelDur = Math.min(0.72, Math.max(0.26, 0.52 / speed));
  const peelEndT = biteT + peelDur;

  const peelProg = (t: number): number => {
    if (t <= biteT) return 0;
    if (t >= peelEndT) return 1;
    return ease.inOut((t - biteT) / peelDur);
  };
  const slitherProg = (t: number): number => {
    if (t <= peelEndT) return 0;
    const span = Math.max(0.14, ACTIVE_DUR * EXIT_U - peelEndT);
    return ease.outCubic(Math.min(1, (t - peelEndT) / span));
  };

  // Smooth exit: soft themes fade out cleanly; flat themes collapse crisply to 0 at full alpha (zero ghosting).
  const exitScale = (u: number): number => {
    if (u < 0.06) return 0.85 + 0.15 * ease.outCubic(u / 0.06);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.35 ? 0 : s;
    }
    return 1;
  };
  const softAlpha = keys([0, 0.38], [0.06, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = flat ? 1 : softAlpha;

  // ---- 1. Horizontal PVC flex cable + newly exposed braided metallic core
  fx.shape(wireCable, {
    name: 'cable',
    at: 0,
    dur: ACTIVE_DUR,
    pos: (u) => [shiftX * exitScale(u), 0],
    size: [(u) => cableQuadW * exitScale(u), (u) => cableQuadH * exitScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.28 : 0,
    alpha: layerAlpha,
    p: {
      thick: jacketThickUv,
      cutX: cutIsoX,
      peelX: (u) => cutIsoX + (rightIsoX - cutIsoX) * peelProg(u * ACTIVE_DUR),
      sheenX: (u) => cutIsoX + (rightIsoX - cutIsoX) * (0.1 + 0.9 * ease.out(peelProg(u * ACTIVE_DUR))),
      solid: solidFlag,
    },
  });

  // ---- 2. Bench wire-stripper jaws clamping down right onto the bare core at cutWorldX, staying locked during exit
  const jawQuad = 0.94 * jawScale;
  const coreGapUv = Math.max(0.055, Math.min(0.14, (jacketW * 0.29) / jawQuad));
  fx.shape(stripperJaws, {
    name: 'jaws',
    at: 0,
    dur: ACTIVE_DUR,
    pos: (u) => [cutWorldX * exitScale(u), 0],
    size: (u) => jawQuad * exitScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    alpha: layerAlpha,
    p: {
      gap: (u) => {
        const t = u * ACTIVE_DUR;
        if (calm) return coreGapUv;
        if (t < biteT) return 0.29 - (0.29 - coreGapUv) * ease.outCubic(t / biteT);
        if (t < peelEndT) return coreGapUv;
        return coreGapUv + 0.16 * slitherProg(t);
      },
      notch: Math.min(0.22, Math.max(0.09, (jacketW * 0.36) / jawQuad)),
      solid: solidFlag,
    },
  });

  // ---- 3. Bold Archimedean spiral PVC jacket curl lifting off the core and slithering past the bare wire tip
  const curlStart = biteT;
  const curlDur = ACTIVE_DUR - curlStart;
  const curlExitU = (ACTIVE_DUR * EXIT_U - curlStart) / curlDur;
  const curlScale = (u: number): number => {
    if (flat && u > curlExitU) {
      const s = 1 - ease.in((u - curlExitU) / (1 - curlExitU));
      return s < 0.35 ? 0 : s;
    }
    if (!flat && u > curlExitU) {
      return 1 - 0.55 * ease.in((u - curlExitU) / (1 - curlExitU));
    }
    return 1;
  };
  const curlAlpha = flat
    ? (u: number): number => (curlScale(u) > 0 ? 1 : 0)
    : keys([0, 0.25], [0.08, 1], [curlExitU, 1], [1, 0]);

  /**
   * True Archimedean spiral peel path:
   * - s = 1 starts tangentially right on the upper cable jacket edge at peelX
   * - as s goes from 1 -> 0, the peeled jacket winds upward into a multi-turn spiral whose radius shrinks linearly
   *   from rOuter down to rInner, keeping clear negative space between consecutive turns so the coil reads unmistakably!
   */
  const spiralPoint = (s: number, u: number, radialOff = 0): [number, number] => {
    const t = curlStart + u * curlDur;
    const prog = peelProg(t);
    const slith = calm ? slitherProg(t) * 0.25 : slitherProg(t);
    const ex = flat && u > curlExitU ? exitScale((curlStart + u * curlDur) / ACTIVE_DUR) : 1;
    const baseX = (cutWorldX + stripLen * prog + slideDist * slith) * ex;
    const baseY = jacketW * 0.48 * ex - (calm ? 0 : 0.22 * slith * slith);

    // Clear radial spiral geometry: starts as a short lifted tongue and winds into concentric Archimedean coils.
    const rOuter = Math.max(0.28, 0.68 / Math.sqrt(tightness * 0.65)) * ex;
    const totalTurns = Math.min(2.8, 0.2 + prog * (0.95 + tightness * 0.45));
    const maxAngle = totalTurns * 6.2831853;
    const theta = (1 - s) * maxAngle;
    const frac = 1 - s; // 0 at outer attachment -> 1 at inner coiled tip
    // Linear Archimedean tightening from rOuter down to 0.16 * rOuter.
    const r = Math.max(0.05, rOuter * (1 - 0.82 * frac) + radialOff * ex);
    const cx = baseX;
    const cy = baseY + rOuter;
    const ang = -Math.PI * 0.5 + theta;
    return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
  };

  // Main coloured PVC jacket spiral ribbon (primary outer jacket shading into secondary inner coil).
  fx.ribbon({
    name: 'curl',
    at: curlStart,
    dur: curlDur,
    segments: 44,
    path: (s, u) => spiralPoint(s, u, 0),
    width: (u) => {
      const t = curlStart + u * curlDur;
      const grow = Math.min(1, peelProg(t) * 3.5 + 0.18);
      return jacketW * (pix ? 0.56 : 0.48) * grow * curlScale(u);
    },
    taper: (s) => 0.42 + 0.58 * s,
    color: ['secondary', 'primary', 'primary'],
    alpha: curlAlpha,
    glow: soft ? 0.35 : 0,
  });

  // Glossy specular highlight ridge hugging the outer face of the coiled PVC ribbon.
  fx.ribbon({
    name: 'curl',
    at: curlStart,
    dur: curlDur,
    segments: 40,
    path: (s, u) => spiralPoint(s, u, jacketW * 0.08),
    width: (u) => {
      const t = curlStart + u * curlDur;
      const grow = Math.min(1, peelProg(t) * 3.5 + 0.18);
      return jacketW * (pix ? 0.24 : 0.18) * grow * curlScale(u);
    },
    taper: (s) => 0.35 + 0.65 * s,
    color: lightBg ? ['accent', 'primary'] : ['accent', 'core'],
    alpha: curlAlpha,
    glow: soft ? 0.72 : 0,
  });

  // ---- 4. Crisp snip/bite glint ring popping at the cut line as the jaws sever the jacket
  if (flat) {
    fx.shape(solidRing, {
      name: 'biteRing',
      at: biteT,
      dur: 0.26,
      pos: [cutWorldX, 0],
      size: Math.max(0.68, jawScale * 0.86),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: keys([0, 0.2], [0.65, 0.11], [0.92, 0.04], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'biteRing',
      at: biteT,
      dur: 0.28,
      pos: [cutWorldX, 0],
      size: Math.max(0.72, jawScale * 0.9),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: keys([0, 0.85], [0.22, 0.85], [1, 0]),
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: ramp(0.13, 0.025, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- 5. Tiny PVC shavings & cut flecks tumbling downward from the cut notch under real gravity
  const shavCount = fx.p.shavings * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const shavSizeOver = flat
    ? keys([0, 0.35], [0.16, 1], [0.75, 0.82], [0.9, 0.45], [0.901, 0])
    : keys([0, 0.3], [0.16, 1], [0.75, 0.88], [1, 0.2]);
  fx.sprites({
    name: 'shavings',
    at: biteT + 0.02,
    sprite: 'shard',
    count: shavCount,
    emit: Math.min(0.32, peelDur * 0.6),
    life: [0.42, 0.68],
    from: { shape: 'line', from: [cutWorldX, 0], to: [cutWorldX + stripLen * 0.55, 0] },
    dir: Math.PI * 0.45,
    spread: calm ? 0.8 : 1.5,
    speed: calm ? [0.6, 1.3] : [1.4, 2.8],
    drag: 1.85,
    gravity: calm ? 1.8 : 3.8,
    size: pix ? [0.055, 0.09] : [0.072, 0.12],
    aspect: [1.5, 2.3],
    sizeOver: shavSizeOver,
    rot: [0, Math.PI],
    spin: calm ? [-2, 2] : [-8, 8],
    color: lightBg ? ['primary', 'secondary', 'accent'] : ['primary', 'accent', 'secondary'],
    alphaOver: flat ? fade(0, 0) : fade(0.05, 0.32),
    glow: soft ? 0.6 : 0,
  });

  // ---- 6. Crisp metallic lamp glints twinkling along the newly exposed bare copper core
  const glintCount = fx.p.glints * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const glintSizeOver = flat
    ? keys([0, 0.22], [0.28, 1], [0.72, 0.55], [0.721, 0])
    : bump(0.28);
  fx.sprites({
    name: 'glints',
    at: biteT + peelDur * 0.25,
    sprite: 'flare',
    count: glintCount,
    emit: Math.min(0.45, peelDur * 0.85),
    life: [0.26, 0.46],
    from: { shape: 'line', from: [cutWorldX + 0.12, 0], to: [rightTipX - 0.08, 0] },
    dir: Math.PI * 0.5,
    spread: 1.8,
    speed: calm ? [0.25, 0.6] : [0.55, 1.3],
    drag: 3.0,
    gravity: -0.55,
    size: pix ? [0.08, 0.13] : [0.115, 0.2],
    sizeOver: glintSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.4, 2.4],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.06, 0.36),
    glow: soft ? 0.92 : 0,
  });

  // ---- 7. Focused bench lamp light highlighting the bare conductor as it clears
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    pos: [cutWorldX + stripLen * 0.5, 0.15],
    color: 'accent',
    intensity: keys([0, 0.2], [biteT / ACTIVE_DUR, 1.1], [peelEndT / ACTIVE_DUR, 1.35], [EXIT_U, 0.75], [1, 0]),
    radius: halfWireLen * 2.2,
  });

  // Tactile snip click on jaw bite.
  fx.feel({ at: biteT, shake: 0.06, zoom: 0.012 });

  // Layered workbench audio: crisp jaw bite pop, PVC jacket slither sweep, gleaming copper sparkle.
  fx.sound('pop', { at: biteT, volume: 0.72, pitch: 1.32 });
  fx.sound('sweep', { at: biteT + 0.04, volume: 0.62, pitch: 0.95 + 0.2 * speed });
  fx.sound('sparkle', { at: Math.max(biteT + 0.15, peelEndT - 0.1), volume: 0.52, pitch: 1.24 });
}

export default defineEffect({
  id: 'tech.insulation-curl-strip',
  title: 'Wire Insulation Curl',
  category: 'tech',
  kind: 'peel',
  objects: ['cable', 'jaws'],
  use: 'A wire or cable is stripped on a workbench or during crafting/hacking: bench jaws bite the coloured PVC jacket, which lifts and coils into a tight spiral sliding off the gleaming bare core.',
  find: {
    en: [
      'wire insulation curl',
      'wire strip',
      'cable strip',
      'pvc jacket spiral',
      'wire stripper',
      'peel insulation',
      'copper wire',
      'workbench crafting',
    ],
    zh: ['剥线卷曲', '电线剥皮', '绝缘层卷曲', '剥线钳', '铜芯反光', '工作台工艺'],
  },
  events: ['ui.confirm', 'ui.ready', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  // At stripLength 2.35, slideOff 1.15, jacketWidth 0.52, curlTightness 1.1 (rOuter ~0.8),
  // the centered coiled spiral slides off to x ~3.15 and shavings tumble down to ~3.6 units.
  extentMax: 4.2,
  source: 'insulation-curl-strip/pvc-flex-jacket-spiral',
  params: {
    curlTightness: {
      default: 2.3,
      min: 1.1,
      max: 4.4,
      about: 'How tightly the peeled PVC jacket rolls into a spiral; higher values wind more compact turns.',
    },
    unwindSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How fast the jacket peels back along the wire and slides off the bare core.',
    },
    jacketWidth: {
      default: 0.36,
      min: 0.2,
      max: 0.52,
      about: 'Thickness of the insulated cable jacket and peeled spiral ribbon, in units.',
    },
    stripLength: {
      default: 1.75,
      min: 1.0,
      max: 2.35,
      about: 'Length of insulation peeled back to expose the bare metallic core, in units.',
    },
    jawSize: {
      default: 1,
      min: 0.6,
      max: 1.55,
      about: 'Scale of the bench stripper jaws clamping around the cut line.',
    },
    slideOff: {
      default: 0.58,
      min: 0.1,
      max: 1.15,
      about: 'How far the coiled jacket spiral slides off the bare wire end once peeled free, in units.',
    },
    shavings: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Tiny plastic jacket shavings flicking off the cut line under gravity; 0 for none.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Metallic glints twinkling along the newly exposed bare conductor; 0 for none.',
    },
  },
  variants: {
    redFlex: {
      about: 'Classic red PVC flex over bright copper: tight glossy spiral, steady strip and crisp metallic glints.',
      colors: ['#ff3d47', '#4a2630', '#ffaa44'],
      params: { curlTightness: 3.0, jacketWidth: 0.38, stripLength: 1.9, glints: 18 },
    },
    heavyGauge: {
      about: 'Thick industrial power cable: wide jacket, oversized steel jaws, loose stiff curl and dense shavings.',
      colors: ['#f5c43d', '#2f3d4d', '#ff8c38'],
      speed: 0.82,
      params: { jacketWidth: 0.5, curlTightness: 1.35, jawSize: 1.45, shavings: 32, stripLength: 2.0 },
      volume: 1.2,
    },
    fineHookup: {
      about: 'Thin cyan hookup wire: brisk snap strip, ultra-tight miniature coil and bright silver core glints.',
      colors: ['#38e0ff', '#1b3a54', '#d9f6ff'],
      speed: 1.35,
      params: { jacketWidth: 0.22, curlTightness: 4.1, unwindSpeed: 1.55, jawSize: 0.72, shavings: 6, glints: 20 },
      volume: 0.7,
    },
    barePeel: {
      about: 'Clean insulation strip without the bench tool: only the flexing wire, rolling emerald spiral and gleaming core.',
      colors: ['#2ee88a', '#134f38', '#ffe169'],
      params: { stripLength: 2.05, slideOff: 0.95, curlTightness: 2.7 },
      parts: { jaws: { off: true }, biteRing: { off: true } },
    },
    cleanBench: {
      about: 'A tidy, quiet bench strip with zero shavings and a gentle short peel for subtle crafting feedback.',
      params: { stripLength: 1.15, shavings: 0, glints: 8, slideOff: 0.25 },
      parts: { biteRing: { off: true } },
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
