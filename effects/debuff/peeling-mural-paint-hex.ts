import { bump, defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { muralCurl } from '../../shapes/debuff-peeling-mural-paint-hex.ts';

type Params =
  | 'curlTightness'
  | 'edgeWidth'
  | 'liftRate'
  | 'peelDepth'
  | 'panelSize'
  | 'hexRadius'
  | 'flakes'
  | 'limeDust';

/** One breath cycle: 2 s is an exact whole number of frames at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2.0;
const GROW = 0.35;
const RELEASE = 0.55;
const ROOM = 1.18;

/** Clean release curve (0 at stop, 1 at end): tightens briefly then draws cleanly to 0 before release ends. */
function closeIn(e: number): number {
  if (e < 0.16) return 1 + 0.05 * ease.out(e / 0.16);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.16) / 0.66)));
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const tight = fx.p.curlTightness;
  const edgeW = fx.p.edgeWidth;
  const liftCycles = Math.round(fx.p.liftRate);
  const peelDepth = fx.p.peelDepth;
  const panelR = fx.p.panelSize;
  const hexR = fx.p.hexRadius;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const breathe = liftCycles > 0 ? pulse(liftCycles) : () => 0;
  const swing = (calm ? 0.09 : 0.30) * (liftCycles > 0 ? 1 : 0);
  const baseLift = Math.max(0.22, peelDepth - swing * 0.48);
  const panelPos: Vec2 = [0, 0.1];
  const groundPos: Vec2 = [0, -0.62 * (panelR / 1.25)];

  const shrinkOut = {
    size: (e: number) => {
      const s = 1 - ease.in(Math.min(1, e / 0.72));
      return flat && s < 0.28 ? 0 : Math.max(0, s);
    },
    alpha: flat
      ? (e: number) => (e > 0.62 ? 0 : 1)
      : (e: number) => 1 - ease.in(Math.min(1, e / 0.78)),
  };

  // ---- 1. Ground Fractured Hex Circle beneath the peeling mural ----
  const ringClose = flat
    ? {
        size: (e: number) => (closeIn(e) < 0.28 ? 0 : closeIn(e)),
        p: { width: (e: number) => 1 / Math.max(closeIn(e), 0.28) },
      }
    : { size: closeIn, alpha: (e: number) => 1 - ease.in(Math.min(1, e / 0.84)) };

  if (flat) {
    // Opening crack ring
    fx.shape(solidRing, {
      name: 'hexRing',
      loop: false,
      dur: GROW,
      space: 'ground',
      pos: groundPos,
      size: (u) => hexR * (0.28 + 0.72 * ease.outCubic(u)),
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { radius: 0.82, width: Math.max(0.08 * chunk, pix ? 0.16 / hexR : 0.06) },
    });
    // Sustained ground hex ring
    fx.shape(solidRing, {
      name: 'hexRing',
      at: GROW,
      space: 'ground',
      pos: groundPos,
      size: hexR,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: (u) => 0.82 + 0.04 * breathe(u),
        width: (u) =>
          Math.max(
            0.075 * chunk * (0.85 + 0.3 * edgeW * 0.5) * (0.9 + 0.16 * breathe(u)),
            pix ? 0.16 / hexR : 0.058,
          ),
      },
      close: ringClose,
    });
  } else {
    fx.shape(ring, {
      name: 'hexRing',
      loop: false,
      dur: GROW,
      space: 'ground',
      pos: groundPos,
      size: (u) => hexR * ROOM * (0.28 + 0.72 * ease.outCubic(u)),
      color: 'secondary',
      color2: 'accent',
      glow: 0.72,
      alpha: (u) => (u < 1 ? 0.72 * ease.out(u) : 0),
      p: { radius: 0.82 / ROOM, width: (0.08 * (0.7 + 0.3 * edgeW)) / ROOM, bloom: 0.65 },
    });
    fx.shape(ring, {
      name: 'hexRing',
      at: GROW,
      space: 'ground',
      pos: groundPos,
      size: hexR * ROOM,
      color: 'secondary',
      color2: 'accent',
      glow: 0.72,
      alpha: (u) => 0.58 + 0.24 * breathe(u),
      p: {
        radius: (u) => (0.82 + 0.045 * breathe(u)) / ROOM,
        width: (0.075 * (0.7 + 0.3 * edgeW)) / ROOM,
        bloom: 0.65,
      },
      close: ringClose,
    });
  }

  // ---- 2. Peeling Arched Mural Panel (cracks open on attack, curls & tightens in sustained loop) ----
  fx.shape(muralCurl, {
    name: 'panel',
    loop: false,
    dur: GROW,
    pos: panelPos,
    size: panelR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.22 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : ease.out(Math.min(1, u / 0.4))) : 0),
    p: {
      lift: (u) => 0.06 + (baseLift - 0.06) * ease.outCubic(u),
      tight: (u) => tight * (0.65 + 0.35 * ease.out(u)),
      edge: edgeW,
      scale: (u) => 0.32 + 0.68 * ease.outBack(u),
      solid: flat ? 1 : 0,
      phase,
    },
  });

  fx.shape(muralCurl, {
    name: 'panel',
    at: GROW,
    pos: panelPos,
    size: panelR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.22 : 0,
    p: {
      lift: (u) => baseLift + swing * breathe(u),
      tight: (u) => tight * (1 + (calm ? 0.06 : 0.18) * breathe(u)),
      edge: edgeW,
      scale: 1,
      solid: flat ? 1 : 0,
      phase,
    },
    close: flat
      ? {
          size: (e) => (closeIn(e) < 0.28 ? 0 : closeIn(e)),
        }
      : {
          size: closeIn,
          alpha: (e) => 1 - ease.in(Math.min(1, e / 0.82)),
        },
  });

  // ---- 3. Curling Paint-Strip Scroll Ribbon lifting outward off the peeled corner ----
  // Traces a curling arc framing the top-right peel edge as a lifted strip of drying paint.
  const curlArcPath = (s: number): Vec2 => {
    const ang = Math.PI * 0.56 - s * Math.PI * 0.64;
    const tighten = 1 - 0.16 * (tight - 1) * s * s;
    const rad = panelR * (0.61 + 0.12 * Math.sin(Math.PI * s)) * tighten;
    return [Math.cos(ang) * rad + 0.06 * panelR, Math.sin(ang) * rad + panelPos[1] + 0.06 * panelR];
  };
  const arcW = (pix ? 0.12 : 0.09) * edgeW * Math.max(0.85, Math.sqrt(chunk));
  fx.ribbon({
    name: 'curlArc',
    at: GROW,
    path: curlArcPath,
    head: liftCycles > 0 ? (u) => 0.68 + 0.32 * breathe(u) : 0.94,
    tail: liftCycles > 0 ? (u) => 0.24 * (1 - breathe(u)) : 0.06,
    width: (u) => arcW * (0.8 + 0.32 * breathe(u)),
    taper: (s) => Math.sin(Math.PI * s) ** 0.55,
    color: ['accent', 'primary', 'secondary'],
    alpha: flat ? 1 : (u) => 0.72 + 0.24 * breathe(u),
    glow: soft ? 0.58 : 0,
    segments: 20,
    close: {
      size: (e) => {
        const s = 1 - ease.in(Math.min(1, e / 0.46));
        return flat && s < 0.3 ? 0 : Math.max(0, s);
      },
      alpha: flat
        ? (e) => (e > 0.42 ? 0 : 1)
        : (e) => 1 - ease.in(Math.min(1, e / 0.5)),
    },
  });

  // ---- 4. Loosened Paint Flakes curling off and drifting downward under real gravity ----
  const flakeRate = fx.p.flakes * k;
  const flakePaint: readonly Role[] = ['primary', 'accent', 'secondary'];
  const flakeSizeOver = pix
    ? keys([0, 0.4], [0.14, 1], [0.76, 0.85], [0.92, 0])
    : flat
      ? keys([0, 0.35], [0.14, 1], [0.76, 0.68], [0.9, 0])
      : bump(0.2);

  // Corner origin along the peeling diagonal where flakes break free and drift to the floor.
  const hingeBase = 0.62 - baseLift * 0.56;
  const peelOrigin: Vec2 = [
    (0.72 * hingeBase + 0.1) * panelR,
    (0.69 * hingeBase + 0.08) * panelR + panelPos[1],
  ];

  if (flakeRate > 0) {
    fx.sprites({
      name: 'flakes',
      at: GROW * 0.4,
      sprite: 'shard',
      rate: flakeRate,
      life: [0.85, 1.35],
      from: {
        shape: 'line',
        from: [peelOrigin[0] - 0.38 * panelR, peelOrigin[1] + 0.36 * panelR],
        to: [peelOrigin[0] + 0.38 * panelR, peelOrigin[1] - 0.36 * panelR],
      },
      dir: -Math.PI * 0.46,
      spread: 0.65,
      speed: [0.25, 0.74],
      gravity: 2.15,
      drag: 0.78,
      wobble: { amp: calm ? 0.02 : 0.16, freq: 1.5 },
      rot: [-1.4, 1.4],
      spin: calm ? 0 : [-2.6, 2.6],
      size: [0.105 * (0.75 + 0.25 * edgeW), 0.18 * (0.75 + 0.25 * edgeW)],
      sizeOver: flakeSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.3),
      color: flakePaint,
      glow: 0.48,
      close: shrinkOut,
    });

    // Final dry shed of flakes when the hex is lifted.
    fx.sprites({
      name: 'flakes',
      when: 'stop',
      sprite: 'shard',
      count: Math.max(4, Math.round(flakeRate * 0.45)),
      emit: 0.08,
      life: [0.22, 0.38],
      from: { shape: 'disc', r: 0.42 * panelR, at: panelPos },
      dir: -Math.PI * 0.5,
      spread: 1.4,
      speed: [0.45, 1.05],
      gravity: 1.85,
      drag: 1.5,
      rot: [-1.4, 1.4],
      spin: calm ? 0 : [-2.8, 2.8],
      size: [0.075, 0.13],
      sizeOver: flakeSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.42),
      color: flakePaint,
      glow: 0.45,
    });
  }

  // ---- 5. Fine Chalky Lime-Plaster Dust drifting from the exposed undercoat ----
  const dustRate = fx.p.limeDust * k;
  const dustPaint: readonly Role[] = onLight
    ? ['secondary', 'accent', 'primary']
    : ['secondary', 'core', 'accent'];
  const dustSizeOver = pix
    ? keys([0, 0.4], [0.16, 1], [0.72, 0.8], [0.88, 0])
    : flat
      ? keys([0, 0.35], [0.16, 1], [0.72, 0.6], [0.86, 0])
      : bump(0.24);

  if (dustRate > 0) {
    fx.sprites({
      name: 'limeDust',
      at: GROW * 0.3,
      sprite: 'mote',
      rate: dustRate,
      life: [0.55, 1.05],
      from: { shape: 'disc', r: 0.44 * panelR, at: [peelOrigin[0] + 0.1 * panelR, peelOrigin[1] + 0.08 * panelR] },
      dir: -Math.PI * 0.35,
      spread: 1.6,
      speed: [0.18, 0.55],
      gravity: 0.65,
      drag: 2.1,
      wobble: { amp: calm ? 0.01 : 0.09, freq: 1.2 },
      size: [0.045, 0.085],
      sizeOver: dustSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.38),
      color: dustPaint,
      glow: 0.72,
      close: shrinkOut,
    });
  }

  // ---- 6. Pale Damp-Plaster Curse Light ----
  fx.light({
    name: 'light',
    at: GROW * 0.25,
    pos: panelPos,
    color: 'primary',
    intensity: (u) => 0.48 + 0.3 * breathe(u),
    radius: panelR * 2.5,
  });

  // Dry paint-crack opening feel and quiet release sweep.
  fx.feel({ at: 0.05, zoom: -0.016 });
  fx.sound('pop', { at: 0.02, volume: 0.55, pitch: 0.78 });
  fx.sound('sweep', { at: 0.14, volume: 0.42, pitch: 0.86 });
  fx.sound('whoosh', { when: 'stop', at: 0, volume: 0.45, pitch: 1.05 });
}

export default defineEffect({
  id: 'debuff.peeling-mural-paint-hex',
  title: 'Peeling Mural Paint Hex',
  category: 'debuff',
  kind: 'peel',
  objects: ['panel'],
  source: 'peeling-mural-paint-hex/sallowmere-lime-curl-edge',
  use: 'A quiet decay curse: a painted mural panel cracks at its corner and peels back into a tight shadow-casting curl over pale lime plaster, shedding paint flakes and chalk dust until the hex is cleared.',
  find: {
    en: [
      'peeling paint', 'mural hex', 'decay curse', 'flaking fresco', 'lime plaster',
      'curling paint', 'blight debuff', 'cracking wall', 'dry rot curse', 'peeling debuff',
    ],
    zh: ['剥落壁画诅咒', '漆皮卷曲', '衰败减益', '石灰粉尘', '油漆剥落', '壁画裂痕'],
  },
  events: ['debuff.curse', 'debuff.petrify'],
  timing: 'sustained',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 2.55,
  center: [0, -0.15],
  extentMax: 4.3,
  elemental: true,
  params: {
    curlTightness: {
      default: 1, min: 0.4, max: 1.8,
      about: 'How tightly the peeled paint edge rolls back into a scroll and deepens the shadow cast on the plaster beneath.',
    },
    edgeWidth: {
      default: 1, min: 0.45, max: 1.85,
      about: 'Thickness of the rolled pigment curl lip, the peeling strip ribbon, and the hairline fracture cracks.',
    },
    liftRate: {
      default: 1, min: 0, max: 3,
      about: 'Slow peel-breathing pulses per 2 s cycle; 0 holds the curled edge still. Rounded to a whole number so the loop stays seamless.',
    },
    peelDepth: {
      default: 0.9, min: 0.35, max: 1.45,
      about: 'How far the top-right painted corner curls away across the mural panel to expose the bare lime plaster.',
    },
    panelSize: {
      default: 1.25, min: 0.75, max: 1.85,
      about: 'Overall size of the arched painted fresco mural panel, in units.',
    },
    hexRadius: {
      default: 1.2, min: 0.65, max: 1.9,
      about: 'Reach of the ground curse circle beneath the peeling mural, in units.',
    },
    flakes: {
      default: 12, min: 0, max: 30,
      about: 'Loosened paint flakes breaking off the curl per second and drifting downward under gravity; 0 for none.',
    },
    limeDust: {
      default: 14, min: 0, max: 34,
      about: 'Fine chalky plaster dust motes drifting out of the exposed undercoat per second; 0 for none.',
    },
  },
  variants: {
    sallowmereLime: {
      about: 'Classic damp-hall decay: mossy slate mural paint curling tightly away from pale chalk-lime plaster with verdigris rims.',
      colors: ['#5a7a6e', '#d6dfc8', '#9ee6a8'],
      params: { curlTightness: 1.25, peelDepth: 1.1, flakes: 16 },
    },
    hexedOchre: {
      about: 'Ruined-gallery fresco curse: burnt ochre paint rolling deeply back into a thick heavy scroll over warm sandstone plaster.',
      colors: ['#d4882a', '#e8d9be', '#ffcf6b'],
      params: { edgeWidth: 1.5, peelDepth: 1.3, liftRate: 2, flakes: 24 },
    },
    ashFresco: {
      about: 'Quiet crypt-wall decay: compact violet-ash mural holding a tight hairline curl with sparse dust and no ground curse ring.',
      colors: ['#6b5c8a', '#cfc9d9', '#b8a2e8'],
      speed: 0.78,
      params: { panelSize: 0.95, curlTightness: 1.55, flakes: 6, limeDust: 8 },
      parts: { hexRing: { off: true } },
    },
    cinnabarBlight: {
      about: 'Dramatic cursed-shrine blister: oversized crimson vermilion mural peeling rapidly in wide scrolls with heavy paint flakes.',
      colors: ['#d93848', '#f2e4d5', '#ff9e64'],
      params: { panelSize: 1.65, hexRadius: 1.65, edgeWidth: 1.55, liftRate: 3, flakes: 26, limeDust: 26 },
    },
    bareSteel: {
      about: 'Red enamel curls back to expose bare steel as chips of paint fall from the torn edge.',
      colors: ['#cd3718', '#9aafc1', '#e2eff7'],
      glow: 0,
      params: { panelSize: 1.55, curlTightness: 1.5, edgeWidth: 0.65, peelDepth: 1.22, flakes: 11, limeDust: 0 },
      parts: { hexRing: { off: true }, light: { off: true }, curlArc: { off: true }, flakes: { size: 1.15 } },
    },
    goldOnSteel: {
      about: 'Gold paint curls back from a steel panel and sheds chips from the lifted edge.',
      colors: ['#e9b822', '#8297aa', '#ffdf76'],
      glow: 0,
      params: { panelSize: 1.6, curlTightness: 1.35, edgeWidth: 0.85, peelDepth: 1.1, flakes: 14, limeDust: 0 },
      parts: { hexRing: { off: true }, light: { off: true }, curlArc: { off: true }, flakes: { size: 1.75 } },
    },
    chalkMap: {
      about: 'Sidewalk chalk map on pavement lifting away: pale matte chalk lines peel back off dark concrete, shedding chalk crumbs and a dusty haze.',
      colors: ['#f5f4ea', '#565c66', '#ffd166'],
      glow: 0,
      params: { panelSize: 1.7, curlTightness: 0.7, edgeWidth: 0.45, peelDepth: 1.0, flakes: 20, limeDust: 34 },
      parts: { hexRing: { off: true }, light: { off: true } },
    },
    plasterOverMural: {
      about: 'Pale stucco plaster curls away from the wall to uncover a deep lapis-blue painted mural underneath, shedding plaster chips and chalk dust.',
      colors: ['#ece3cd', '#2f6199', '#c8b48c'],
      params: { panelSize: 1.45, curlTightness: 1.35, edgeWidth: 1.1, peelDepth: 1.3, hexRadius: 1.35, flakes: 16, limeDust: 24 },
      parts: { limeDust: { colors: '#ece3cd' } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
