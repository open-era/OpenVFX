import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { binHousing, binLid } from '../../shapes/ambient-overhead-bin-latch.ts';

type Params =
  | 'swingAngle'
  | 'strutDamping'
  | 'binSize'
  | 'strutWidth'
  | 'seamGlow'
  | 'arcWidth'
  | 'sighCount'
  | 'glintCount';

const DURATION = 1.24;

/** Shared builder for full and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const maxAngle = fx.p.swingAngle;
  const damping = fx.p.strutDamping;
  const binS = fx.p.binSize;
  const strutW = fx.p.strutWidth;
  const seamGlow = fx.p.seamGlow;
  const arcW = fx.p.arcWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Single-colour part overrides use primary in place of core so single-part recolours stay vivid.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  // Shared assembly anchor so housing, lid, and gas strut scale down cleanly as ONE unified unit on outro.
  const housePos: readonly [number, number] = [-0.14, -0.14];
  const lidS = binS * 0.98;
  const lidCenterR = 0.58 * lidS;
  const lidStrutR = 0.72 * lidS;
  const lidHandleR = 1.1 * lidS;
  // Starts nearly horizontal/flush across the front of the bin, then swings boldly up-right into an open arc!
  const closedAngle = -0.3;

  // Pneumatic travel duration scales smoothly with `strutDamping` (higher damping = slower, silkier pneumatic lift).
  const liftFrac = clamp01(0.42 + 0.22 * (damping / 1.8));
  const settleTime = DURATION * liftFrac;
  const endFrac = 0.9;
  const panelDur = DURATION * endFrac;

  /** Normalised lid opening fraction 0..1 with realistic gas-strut damping (overshoot at low damping, silky ease at high damping). */
  const openFrac = (gu: number): number => {
    if (gu <= 0.03) return 0;
    const t = clamp01((gu - 0.03) / Math.max(0.18, liftFrac - 0.03));
    if (gu < liftFrac) {
      return ease.outCubic(t) * 0.65 + ease.inOut(t) * 0.35;
    }
    if (calm) return 1;
    const ts = clamp01((gu - liftFrac) / 0.24);
    const bounceAmp = Math.max(0, (1.15 - damping) * 0.095);
    return 1 + bounceAmp * Math.sin(ts * Math.PI * 2.2) * Math.exp(-ts * (2.2 + 2.4 * damping));
  };

  /** Lid rotation angle in radians at normalised effect time gu in 0..1. */
  const lidAngle = (gu: number): number => closedAngle + maxAngle * openFrac(gu);

  // Shared intro/outro size envelope around housePos so every mechanical part stays locked together!
  const panelScale = (u: number): number => {
    const intro = u < 0.06 ? 0.74 + 0.26 * ease.outBack(u / 0.06) : 1;
    const outro = u > 0.84 ? clamp01((0.95 - u) / 0.11) : 1;
    return outro < 0.15 ? 0 : intro * outro;
  };
  const panelAlpha = flat ? 1 : keys([0, 0.76], [0.06, 0.98], [0.84, 0.96], [0.95, 0], [1, 0]);

  /** World point scaled around housePos by `sc` so the entire hinge assembly scales coherently. */
  const pivotAt = (sc: number): readonly [number, number] => [
    housePos[0] - 0.42 * binS * sc,
    housePos[1] + 0.24 * binS * sc,
  ];
  const anchorAt = (sc: number): readonly [number, number] => [
    housePos[0] - 0.3 * binS * sc,
    housePos[1] - 0.28 * binS * sc,
  ];
  const lidPointAt = (r: number, gu: number, sc: number, perp = 0): readonly [number, number] => {
    const [px, py] = pivotAt(sc);
    const a = lidAngle(gu);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return [px + (ca * r - sa * perp) * sc, py + (sa * r + ca * perp) * sc];
  };

  // ---- 1. Overhead bin housing shell & recessed shadow cavity (extruded upright depth slices).
  const houseBloom = soft && !lightBg ? 1 : 0;
  for (const z of [-0.22, -0.14, -0.06, 0]) {
    const isFront = z === 0;
    fx.shape(binHousing, {
      name: 'housing',
      at: 0,
      dur: panelDur,
      pos: [housePos[0], housePos[1], z],
      facing: 'upright',
      size: (u) => binS * panelScale(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: panelAlpha,
      glow: isFront ? (lightBg ? 0.08 : 0.36) : 0,
      p: {
        open: (u) => clamp01(openFrac((u * panelDur) / DURATION)),
        glow: seamGlow,
        bloom: isFront ? houseBloom : 0,
      },
    });
  }

  // ---- 2. Telescoping pneumatic gas strut (outer cylinder barrel + gleaming piston rod) tracking exact hinge kinematics!
  const strutWidthCurve = (scale: number) => (u: number): number => {
    const s = panelScale(u);
    return s <= 0 ? 0 : strutW * scale * s;
  };

  // Telescoping chrome inner piston rod running from lower anchor straight to the lifting lid attachment pin.
  fx.ribbon({
    name: 'strut',
    at: 0,
    dur: panelDur,
    path: (s, u) => {
      const sc = panelScale(u);
      const gu = (u * panelDur) / DURATION;
      const anc = anchorAt(sc);
      const att = lidPointAt(lidStrutR, gu, sc, 0.035 * lidS);
      return [lerp(anc[0], att[0], s), lerp(anc[1], att[1], s), 0.05];
    },
    head: 1,
    tail: 0,
    width: strutWidthCurve(0.65),
    taper: () => 1,
    color: ['accent', hot('strut'), 'primary'],
    alpha: panelAlpha,
    glow: lightBg ? 0.16 : 0.72,
    segments: 8,
  });

  // Outer pneumatic cylinder barrel sleeved around the lower 54% of the telescoping rod.
  fx.ribbon({
    name: 'strut',
    at: 0,
    dur: panelDur,
    path: (s, u) => {
      const sc = panelScale(u);
      const gu = (u * panelDur) / DURATION;
      const anc = anchorAt(sc);
      const att = lidPointAt(lidStrutR, gu, sc, 0.035 * lidS);
      const frac = s * 0.54;
      return [lerp(anc[0], att[0], frac), lerp(anc[1], att[1], frac), 0.045];
    },
    head: 1,
    tail: 0,
    width: strutWidthCurve(1.48),
    taper: () => 1,
    color: ['secondary', 'primary'],
    alpha: panelAlpha,
    glow: lightBg ? 0.08 : 0.34,
    segments: 8,
  });

  // ---- 3. Contoured overhead bin lid panel swinging upward around its left hinge pivot.
  for (const z of [0.08, 0.125, 0.17]) {
    const isFront = z === 0.17;
    fx.shape(binLid, {
      name: 'lid',
      at: 0,
      dur: panelDur,
      pos: (u) => {
        const sc = panelScale(u);
        const gu = (u * panelDur) / DURATION;
        const p = lidPointAt(lidCenterR, gu, sc, 0);
        return [p[0], p[1], z];
      },
      facing: 'upright',
      size: (u) => lidS * panelScale(u),
      rot: (u) => lidAngle((u * panelDur) / DURATION),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: panelAlpha,
      glow: isFront ? (lightBg ? 0.1 : 0.44) : 0,
      p: {
        glint: (u) => {
          const gu = (u * panelDur) / DURATION;
          const click = Math.exp(-Math.pow((gu - 0.04) / 0.06, 2));
          const top = Math.exp(-Math.pow((gu - liftFrac) / 0.12, 2)) * 0.68;
          return clamp01(click + top);
        },
        bloom: isFront ? houseBloom : 0,
      },
    });
  }

  // ---- 4. Luminous swing-arc motion ribbon tracing the lid handle's upward pneumatic sweep.
  const arcDur = Math.min(DURATION * 0.78, settleTime + 0.24);
  const [pivX1, pivY1] = pivotAt(1);
  fx.ribbon({
    name: 'arc',
    at: 0.03,
    dur: arcDur,
    path: (s) => {
      const a = closedAngle + maxAngle * s;
      return [pivX1 + Math.cos(a) * lidHandleR, pivY1 + Math.sin(a) * lidHandleR, 0.17 + 0.08 * Math.sin(s * Math.PI)];
    },
    head: (u) => clamp01(openFrac((0.03 + u * arcDur) / DURATION)),
    tail: keys([0, 0], [0.42, 0], [0.94, 1], [1, 1]),
    width: keys([0, arcW * 0.6], [0.22, arcW], [0.7, arcW * 0.55], [0.94, 0], [1, 0]),
    taper: (s) => Math.sin(Math.pow(s, 0.8) * Math.PI),
    color: ['accent', hot('arc'), 'primary'],
    alpha: flat ? 1 : keys([0, 0.9], [0.65, 0.78], [0.95, 0], [1, 0]),
    glow: lightBg ? 0.16 : 0.88,
    segments: 24,
  });

  // ---- 5. Soft pneumatic air-bleed sigh venting cleanly outward from the open bin mouth as the lid settles (real gravity!).
  const sighs = Math.round(fx.p.sighCount * k);
  if (sighs > 0) {
    const anc1 = anchorAt(1);
    const topAttach = lidPointAt(lidStrutR, liftFrac, 1, 0.035 * lidS);
    const collarPos: readonly [number, number] = [lerp(anc1[0], topAttach[0], 0.62), lerp(anc1[1], topAttach[1], 0.62)];
    const puffSize = pix
      ? keys([0, 0.55], [0.22, 1], [0.7, 0.74], [0.9, 0], [1, 0])
      : keys([0, 0.42], [0.24, 1], [0.74, 0.84], [0.95, 0], [1, 0]);
    fx.sprites({
      name: 'sigh',
      sprite: 'puff',
      at: Math.min(panelDur * 0.54, Math.max(0.18, settleTime - 0.1)),
      emit: 0.1,
      count: sighs,
      life: [0.18, 0.28],
      from: { shape: 'disc', r: 0.12 * binS, at: collarPos },
      depthOffset: 0.06,
      dir: -0.1,
      spread: 0.85,
      speed: calm ? [0.8, 1.5] : [1.8, 3.4],
      gravity: 2.6,
      drag: 3.0,
      size: [0.085 * Math.sqrt(binS / 1.38), 0.155 * Math.sqrt(binS / 1.38)],
      sizeOver: puffSize,
      alphaOver: flat ? undefined : fade(0.1, 0.42),
      rot: [-1, 1],
      spin: [-2, 2],
      color: ['accent', 'secondary'],
      glow: lightBg ? 0.08 : 0.35,
    });
  }

  // ---- 6. Latch catch release glints & top-settle metallic flecks (real gravity!).
  const glints = Math.round(fx.p.glintCount * fx.intensity);
  if (glints > 0) {
    const glintHot = hot('glints');
    const clickCount = Math.max(1, Math.round(glints * 0.5));
    const topCount = Math.max(1, glints - clickCount);
    const clickPos = lidPointAt(lidHandleR * 0.94, 0.02, 1, -0.06 * lidS);
    const topPos = lidPointAt(lidHandleR * 0.96, liftFrac, 1, 0);
    const glintSize = pix
      ? keys([0, 0.65], [0.2, 1], [0.72, 0.76], [0.9, 0], [1, 0])
      : keys([0, 0.45], [0.18, 1], [0.95, 0], [1, 0]);

    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.015,
      emit: 0.04,
      count: clickCount,
      life: [0.18, 0.28],
      from: { shape: 'disc', r: 0.12 * binS, at: clickPos },
      depthOffset: 0.16,
      speed: calm ? [0.7, 1.4] : [1.6, 3.2],
      gravity: 3.0,
      drag: 3.6,
      size: [0.085, 0.145],
      sizeOver: glintSize,
      alphaOver: flat ? undefined : fade(0.08, 0.36),
      rot: [-0.8, 0.8],
      spin: [-3, 3],
      color: [glintHot, 'accent', 'primary'],
      glow: lightBg ? 0.2 : 1,
    });

    fx.sprites({
      name: 'glints',
      sprite: 'spark',
      at: Math.min(panelDur * 0.58, settleTime - 0.04),
      emit: 0.06,
      count: topCount,
      life: [0.16, 0.25],
      from: { shape: 'disc', r: 0.16 * binS, at: topPos },
      depthOffset: 0.16,
      speed: calm ? [0.6, 1.2] : [1.4, 2.8],
      gravity: 2.8,
      drag: 3.4,
      size: [0.05, 0.086],
      aspect: pix ? 1 : [1.8, 3.2],
      sizeOver: glintSize,
      alphaOver: flat ? undefined : fade(0.06, 0.36),
      rot: 'velocity',
      color: ['accent', 'primary'],
      glow: lightBg ? 0.2 : 0.95,
    });
  }

  // ---- 7. Dynamic cabin light spilling from the opened bin cavity, plus latch click & pneumatic sigh audio.
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION * 0.88,
    pos: [housePos[0] + 0.18 * binS, housePos[1] + 0.1 * binS],
    color: 'primary',
    intensity: (u) => {
      const gu = (u * DURATION * 0.88) / DURATION;
      const open = clamp01(openFrac(gu));
      const fadeOut = u > 0.82 ? clamp01((0.96 - u) / 0.14) : 1;
      return (0.25 + 1.05 * open) * seamGlow * k * fadeOut;
    },
    radius: Math.max(2.2, binS * 2.4),
  });

  fx.sound('pop', { at: 0.015, volume: 0.56, pitch: 1.72 });
  fx.sound('whoosh', { at: 0.07, volume: 0.42, pitch: 0.85 + 0.25 / Math.max(0.3, damping) });
  fx.sound('sweep', { at: settleTime, volume: 0.36, pitch: 1.38 });
  if (!calm) {
    fx.feel({ at: 0.015, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'ambient.overhead-bin-latch',
  title: 'Overhead Bin Latch',
  category: 'ambient',
  kind: 'trail',
  objects: ['housing', 'strut', 'lid'],
  use: 'An airliner overhead luggage bin unlatches and its pneumatic gas strut eases the lid upward in a smooth arc, venting a soft air sigh as the shadow seam opens beneath the lid.',
  find: {
    en: ['overhead bin', 'bin latch', 'gas strut', 'hinge arm', 'airliner cabin', 'pneumatic lid', 'hatch open', 'cabinet damper'],
    zh: ['行李架', '机舱行李箱', '气压杆', '铰链开合', '舱门卡扣', '阻尼掀盖'],
  },
  events: ['chest.open', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  center: [0.08, 0.28],
  // At binSize 1.65, swingAngle 1.32, sighCount 24, glintCount 20:
  // lid handle swings up to y ~2.2 (~1.92 above center y=0.28) and right to x ~2.1; sighs/glints reach ~2.6.
  extentMax: 2.85,
  elemental: true,
  source: 'overhead-bin-latch/airliner-bin-hinge-arm',
  params: {
    swingAngle: {
      default: 1.02,
      min: 0.48,
      max: 1.32,
      about: 'Opening arc of the overhead bin lid in radians; larger values lift the panel higher.',
    },
    strutDamping: {
      default: 0.9,
      min: 0.25,
      max: 1.8,
      about: 'Pneumatic damping of the gas strut: low values lift briskly with a soft top bounce, high values glide slowly and smoothly.',
    },
    binSize: {
      default: 1.38,
      min: 0.82,
      max: 1.65,
      about: 'Scale in units of the overhead bin shell, swinging lid panel and hinge assembly.',
    },
    strutWidth: {
      default: 0.16,
      min: 0.08,
      max: 0.25,
      about: 'Thickness in units of the gas strut cylinder barrel and telescoping chrome rod.',
    },
    seamGlow: {
      default: 0.95,
      min: 0.25,
      max: 1.6,
      about: 'Brightness of the overhead cabin LED strip and interior opening shadow-seam glow.',
    },
    arcWidth: {
      default: 0.13,
      min: 0.05,
      max: 0.24,
      about: 'Thickness in units of the luminous motion-arc ribbon tracing the lid swing.',
    },
    sighCount: {
      default: 8,
      min: 0,
      max: 24,
      about: 'Fine pneumatic air puffs vented from the gas strut collar as the lid settles; 0 for none.',
    },
    glintCount: {
      default: 8,
      min: 0,
      max: 20,
      about: 'Metallic click glints and cabin light flecks flashed on latch release and top stop; 0 for none.',
    },
  },
  variants: {
    cabinNight: {
      about: 'A quiet night-flight cabin mood: cobalt housing with cyan LED seam strip, heavy strut damping and soft pneumatic mist.',
      colors: ['#2563eb', '#1e293b', '#06b6d4'],
      speed: 0.85,
      params: { strutDamping: 1.65, seamGlow: 1.45, sighCount: 14, glintCount: 6 },
    },
    boardingRush: {
      about: 'A brisk amber-and-crimson boarding flip: wide opening angle, low damping with a lively top bounce and bright catch glints.',
      colors: ['#f59e0b', '#7f1d1d', '#ec4899'],
      speed: 1.3,
      params: { swingAngle: 1.28, strutDamping: 0.3, glintCount: 18, sighCount: 14 },
    },
    cargoHatch: {
      about: 'A heavy industrial emerald-and-gold utility bin: oversized frame, thick hydraulic cylinder and heavy air vent with no motion arc.',
      colors: ['#16a34a', '#1e293b', '#eab308'],
      params: { binSize: 1.54, strutWidth: 0.24, swingAngle: 1.12, sighCount: 20 },
      parts: { arc: { off: true } },
    },
    quietClick: {
      about: 'A subtle violet-and-rose partial crack: shallow opening angle, delicate slender strut and no vented pneumatic puffs.',
      colors: ['#8b5cf6', '#312e81', '#f43f5e'],
      params: { swingAngle: 0.56, strutDamping: 1.35, strutWidth: 0.09, sighCount: 0, glintCount: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
