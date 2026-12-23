import { defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { flutteringPaper, paperHolder } from '../../shapes/wind-paper-edge-flutter.ts';

type Params =
  | 'sheetWidth'
  | 'sheetHeight'
  | 'flutterAmp'
  | 'flutterCycles'
  | 'edgeCurl'
  | 'sheetLayers'
  | 'cylinder'
  | 'breezeWidth'
  | 'fleckRate';

/** 2 s loop divides evenly into both 15 fps toon (30 steps) and 12 fps pixel (24 steps). */
const PERIOD = 2;
const RELEASE = 0.5;

/** Snaps closing scale cleanly to zero in flat themes so no tiny half-alpha ghost lingers. */
function snapClose(curve: (e: number) => number, flat: boolean, cut = 0.26): (e: number) => number {
  return (e: number): number => {
    const v = curve(e);
    return flat && v < cut ? 0 : v;
  };
}

/**
 * Evaluates a point on the front paper sheet matching the `flutteringPaper` shader's wave math,
 * so the fluttering edge ribbons hug the paper lip in every theme and parameter setting.
 */
function evalSheetPoint(
  sRaw: number,
  ty: number,
  phase: number,
  amp: number,
  curl: number,
  freq: number,
  calm: boolean,
  sheetCenterX: number,
  sheetQuadW: number,
  sheetQuadH: number,
): Vec2 {
  const calmMul = calm ? 0.35 : 1;
  const ph = phase * TAU;
  const waveK = 4.8 + 1.25 * freq;
  const env = sRaw * sRaw;
  const wArg = sRaw * waveK - ph + ty * 0.58;
  const waveY = Math.sin(wArg) * (0.19 * amp * calmMul) * env;
  const lipWhip = Math.sin(sRaw * (waveK * 1.85) - ph * 2 - ty * 1.05) * (0.055 * amp * curl * calmMul) * (sRaw ** 3);
  const sCorner = Math.max(sRaw - 0.30, 0) / 0.70;
  const cornerCurl = ty * (0.04 + 0.105 * curl * calmMul) * (sCorner * sCorner) * (0.35 + 0.65 * Math.sin(ph - ty * 1.55));
  const curlSmooth = sRaw <= 0.42 ? 0 : sRaw >= 1 ? 1 : ease.smooth((sRaw - 0.42) / 0.58);
  const edgeSWave = Math.sin(ty * 2.4 - ph) * (0.045 + 0.075 * curl) * amp * calmMul;
  const curlBack = ((0.03 + 0.075 * curl) * (0.5 + 0.5 * Math.cos(ph + ty * 1.7)) - edgeSWave) * curlSmooth;

  const uvX = lerp(-0.70, 0.66 - curlBack, sRaw);
  const uvY = ty * 0.54 + waveY + lipWhip + cornerCurl;
  return [sheetCenterX + uvX * sheetQuadW, uvY * sheetQuadH];
}

/** Shared builder for full and reduced-motion playback. */
function make(fx: Fx<Params>, calm: boolean): void {
  const sheetW = fx.p.sheetWidth;
  const sheetH = fx.p.sheetHeight;
  const amp = fx.p.flutterAmp;
  const freqParam = fx.p.flutterCycles;
  const waveCycles = Math.max(1, Math.min(4, Math.round(freqParam)));
  const curl = fx.p.edgeCurl;
  const layers = Math.max(1, Math.min(4, Math.round(fx.p.sheetLayers)));
  const cyl = fx.p.cylinder;
  const breezeW = fx.p.breezeWidth;
  const fleckRate = fx.p.fleckRate;

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const seedPhase = fx.rand.next();

  // Unified anchor geometry: left edge of paper meets the held pinch-grip or rolling cylinder tangent.
  const sheetQuadW = sheetW / 1.36;
  const sheetQuadH = sheetH / 1.08;
  const sheetCenterX = 0.06 * sheetW;
  const leftAnchorX = sheetCenterX - 0.70 * sheetQuadW;
  const rightFreeX = sheetCenterX + 0.66 * sheetQuadW;

  // Holder / rolling cylinder quad sits flush against leftAnchorX with zero gap in both grip and cylinder modes.
  const cylMode = Math.max(0, Math.min(1, (cyl - 0.24) / 0.24));
  const holderHalfW = 0.32 + cyl * 0.78;
  const holderHalfH = sheetH * 0.60 + 0.14 + 0.08 * cylMode;
  const bodyUvW = lerp(0.28, 0.62, cylMode);
  const holderCenterX = leftAnchorX - bodyUvW * holderHalfW * lerp(0.42, 0.86, cylMode);

  // Seamless periodic phase functions (u = 0 matches u = 1 identically).
  const flutterPhase = (u: number): number => seedPhase + u * waveCycles;
  const cylinderSpin = (u: number): number => seedPhase + (calm ? 0 : u * waveCycles);
  const spinVis = 0.22 + 0.78 * cylMode;

  // Synchronised solid-safe close curves so holder and paper shrink cleanly to zero well before the release ends.
  const closeScaleCurve = snapClose(keys([0, 1], [0.08, 1.02], [0.48, 0]), flat, 0.28);
  const closeBody = { size: closeScaleCurve };
  const closeRibbon = {
    size: snapClose(keys([0, 1], [0.34, 0]), flat, 0.40),
    alpha: keys([0, 1], [0.30, 1], [0.38, 0]),
  };
  const closeFleck = { size: keys([0, 1], [0.30, 0]) };

  // ---- 1. Fluttering held paper sheet & stacked trailing paper edges (`paper`)
  fx.shape(flutteringPaper, {
    name: 'paper',
    pos: [sheetCenterX, 0],
    size: [sheetQuadW, sheetQuadH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.28 : 0,
    p: {
      phase: flutterPhase,
      amp,
      curl,
      layers,
      freq: freqParam,
      scale: 1,
      calm: calm ? 1 : 0,
      solid: flat ? 1 : 0,
    },
    close: closeBody,
  });

  // ---- 2. Left-edge held pinch grip / rolling cylinder drum (`holder`, declared in `objects`)
  fx.shape(paperHolder, {
    name: 'holder',
    pos: [holderCenterX, 0],
    size: [holderHalfW, holderHalfH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.25 : 0,
    p: {
      roller: cyl,
      spin: cylinderSpin,
      spinVis,
      height: 0.72,
      scale: 1,
      solid: flat ? 1 : 0,
    },
    close: closeBody,
  });

  // ---- 3. Crisp fluttering edge-lip ribbons riding the paper's whipping right edge & curling corners (`edgeFlutter`)
  const lipBaseW = (0.044 + 0.028 * curl) * (flat ? Math.min(chunk, 1.15) : 1);
  // 3a. Free vertical right edge waving briskly.
  fx.ribbon({
    name: 'edgeFlutter',
    segments: 18,
    path: (s, u) => {
      const ty = lerp(-0.92, 0.92, s);
      const pt = evalSheetPoint(1.0, ty, flutterPhase(u), amp, curl, freqParam, calm, sheetCenterX, sheetQuadW, sheetQuadH);
      return [pt[0] + 0.015, pt[1]];
    },
    width: (u) => lipBaseW * (0.76 + 0.34 * Math.sin(u * waveCycles * TAU + seedPhase * TAU) ** 2),
    taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: flat ? 1 : 0.92,
    glow: soft ? 0.72 : 0,
    close: closeRibbon,
  });

  // 3b. Top and bottom curling edge rims hugging the fluttering half of the sheet cleanly.
  for (const edgeSign of [-1, 1] as const) {
    fx.ribbon({
      name: 'edgeFlutter',
      segments: 14,
      path: (s, u) => {
        const sSheet = lerp(0.32, 0.98, s);
        const pt = evalSheetPoint(
          sSheet,
          edgeSign * 0.96,
          flutterPhase(u),
          amp,
          curl,
          freqParam,
          calm,
          sheetCenterX,
          sheetQuadW,
          sheetQuadH,
        );
        return [pt[0], pt[1] + edgeSign * 0.012];
      },
      width: lipBaseW * 0.76,
      taper: (s) => ease.outCubic(s) * Math.sin(s * Math.PI) ** 0.45,
      color: edgeSign > 0 ? ['secondary', 'accent', 'core'] : ['primary', 'secondary', 'accent'],
      alpha: flat ? 1 : 0.86,
      glow: soft ? 0.58 : 0,
      close: closeRibbon,
    });
  }

  // ---- 4. Sweeping airflow ribbons streaming past the held edge and whipping off the fluttering paper (`breeze`)
  const streamCount = calm ? 1 : 2;
  const xStart = holderCenterX - holderHalfW * 0.25;
  const xEnd = rightFreeX + 0.62;
  const streamW = breezeW * (flat ? Math.min(chunk, 1.2) : 1.08);

  for (let i = 0; i < streamCount; i += 1) {
    const delayU = i * 0.5;
    const yBase = streamCount === 1 ? 0.14 * sheetH : (i === 0 ? 0.38 : -0.36) * sheetH;
    const waveOffset = i * 1.9 + seedPhase * TAU;

    const localT = (u: number): number => (u + delayU) % 1;
    fx.ribbon({
      name: 'breeze',
      segments: 20,
      path: (s, u) => {
        const x = lerp(xStart, xEnd, s);
        const env = ease.smooth(s);
        const wave = Math.sin(s * 5.8 - flutterPhase(u) * TAU + waveOffset) * (0.11 + 0.16 * amp) * (calm ? 0.4 : 1) * env;
        return [x, yBase + wave];
      },
      head: (u) => ease.outCubic(Math.min(1, localT(u) / 0.56)),
      tail: (u) => {
        const t = localT(u);
        return t < 0.22 ? 0 : ease.inOut(Math.min(1, (t - 0.22) / 0.68));
      },
      width: (u) => {
        const t = localT(u);
        const w = streamW * keys([0, 0], [0.12, 1], [0.68, 0.88], [0.86, 0])(t);
        return flat && w < 0.032 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.65,
      color: i === 0 ? ['secondary', 'accent', 'core'] : ['accent', 'secondary', 'core'],
      alpha: flat ? 1 : 0.90,
      glow: soft ? 0.78 : 0,
      close: closeRibbon,
    });
  }

  // ---- 5. Paper-dust flecks & light glints flicked off the fluttering free edge under real gravity (`flecks`)
  const rate = fleckRate * fx.intensity * (calm ? 0.45 : 1);
  if (rate >= 0.5) {
    fx.sprites({
      name: 'flecks',
      sprite: 'shard',
      rate,
      // Max life 0.5 s divides PERIOD (2 s) cleanly for exact seamless looping.
      life: [0.30, 0.50],
      from: {
        shape: 'line',
        from: [rightFreeX - 0.06, -sheetH * 0.44],
        to: [rightFreeX - 0.06, sheetH * 0.44],
      },
      dir: 0.12,
      spread: 0.58,
      speed: calm ? [0.65, 1.15] : [1.05 + 0.45 * amp, 1.75 + 0.55 * amp],
      gravity: 1.5,
      drag: 1.9,
      wobble: calm ? undefined : { amp: 0.16, freq: 3.2 },
      size: [0.055 * (pix ? 0.9 : 1), 0.095 * (pix ? 0.9 : 1)],
      aspect: pix ? [1, 1.35] : [1.3, 2.0],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.4], [0.22, 1], [0.78, 0.7], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.12, 0.38) }),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.65 : 0,
      close: closeFleck,
    });
  }

  // ---- 6. Soft sheen light on the fluttering sheet (shares part name `paper`) + looping paper breeze sound
  fx.light({
    name: 'paper',
    pos: [sheetCenterX + 0.2 * sheetW, 0],
    color: 'core',
    radius: Math.max(sheetW, sheetH) * 1.15 + 0.8,
    intensity: (u) => 0.22 + 0.28 * (0.5 + 0.5 * Math.sin(flutterPhase(u) * TAU)),
    close: { alpha: ramp(1, 0) },
  });

  fx.sound('whoosh', { loop: true, volume: 0.24, pitch: 1.22 });
}

export default defineEffect({
  id: 'wind.paper-edge-flutter',
  title: 'Paper Edge Flutter',
  category: 'wind',
  kind: 'strips',
  objects: ['paper', 'holder'],
  use: 'A held sheet of paper whose free edge ripples, curls and flutters in the breeze, or a rolling cylinder with layered fluttering paper edges. Place at the held paper or roller and stop when the draft dies.',
  find: {
    en: [
      'held paper edge fluttering',
      'paper edge flutter',
      'fluttering paper',
      'held sheet',
      'paper in wind',
      'rolling cylinder fluttering paper edges',
      'paper roller flutter',
      'curling paper edge',
      'fluttering pages',
    ],
    zh: [
      '手持纸边飘动',
      '纸边抖动',
      '风吹纸页',
      '滚筒纸边飘动',
      '卷轴纸张飘动',
      '纸角翻飞',
    ],
  },
  events: ['ambient.dust', 'weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.75,
  extentMax: 2.65,
  params: {
    sheetWidth: {
      default: 1.55,
      min: 0.95,
      max: 2.15,
      about: 'Width of the held paper sheet from its anchored left edge to its fluttering free edge.',
    },
    sheetHeight: {
      default: 1.35,
      min: 0.85,
      max: 1.95,
      about: 'Height of the held paper sheet in units.',
    },
    flutterAmp: {
      default: 0.58,
      min: 0.18,
      max: 1.0,
      about: 'How far the free paper edge waves and whips in the breeze.',
    },
    flutterCycles: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Flutter wave cycles per two-second loop and ripple tightness along the sheet.',
    },
    edgeCurl: {
      default: 0.50,
      min: 0.12,
      max: 1.0,
      about: 'How sharply the free paper edge and corners curl and lift in the draft.',
    },
    sheetLayers: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of stacked fluttering paper edges fanning out behind the front sheet.',
    },
    cylinder: {
      default: 0.18,
      min: 0.10,
      max: 0.72,
      about: 'Width of the left-edge holder: small draws a slim held-edge pinch grip; large expands into a rolling cylinder drum.',
    },
    breezeWidth: {
      default: 0.078,
      min: 0.04,
      max: 0.14,
      about: 'Width of the airflow streaks sweeping across the fluttering paper edge.',
    },
    fleckRate: {
      default: 8,
      min: 0,
      max: 18,
      about: 'Paper-dust flecks and glints swept off the fluttering edge per second; 0 for none.',
    },
  },
  variants: {
    rollingCylinder: {
      about: 'A spinning cylindrical drum rolling with four stacked fluttering paper edges peeling and whipping off its side.',
      colors: ['#f6efe0', '#e88a38', '#48627a', '#fffaf0'],
      params: {
        cylinder: 0.64,
        sheetLayers: 4,
        flutterAmp: 0.86,
        flutterCycles: 3,
        edgeCurl: 0.90,
        sheetWidth: 1.75,
        breezeWidth: 0.105,
        fleckRate: 12,
      },
    },
    briskGust: {
      about: 'A brisk wind gust whipping a wide thin sheet with rapid tight edge ripples and bright airflow streaks.',
      colors: ['#e6f5ff', '#52dcff', '#2a76b8', '#ffffff'],
      params: {
        flutterAmp: 0.95,
        flutterCycles: 4,
        edgeCurl: 0.84,
        sheetWidth: 1.92,
        sheetLayers: 3,
        breezeWidth: 0.125,
        fleckRate: 15,
      },
      speed: 1.2,
    },
    heavyFolio: {
      about: 'A thick held parchment sheet or map with a slow deep curl and minimal stray flecks.',
      colors: ['#e5cfa3', '#c4833e', '#6c492a', '#fff4d6'],
      params: {
        flutterAmp: 0.28,
        flutterCycles: 1,
        edgeCurl: 0.30,
        sheetLayers: 1,
        cylinder: 0.22,
        breezeWidth: 0.045,
        fleckRate: 2,
      },
      speed: 0.72,
    },
    compactNote: {
      about: 'A small crisp note or ticket stub held at one edge with lively corner flutter.',
      colors: ['#fff06e', '#ff963c', '#a86516', '#ffffd8'],
      params: {
        sheetWidth: 1.05,
        sheetHeight: 0.92,
        flutterAmp: 0.64,
        flutterCycles: 3,
        edgeCurl: 0.74,
        sheetLayers: 2,
        cylinder: 0.12,
        fleckRate: 5,
      },
      scale: 0.86,
    },
    envelopeCorner: {
      about: 'A small held cream envelope whose single free corner lifts and curls in a light breeze.',
      colors: ['#f0e6cf', '#fffdf6', '#b6894f', '#c44536'],
      params: {
        sheetWidth: 1.58,
        sheetHeight: 0.95,
        flutterAmp: 0.30,
        flutterCycles: 1,
        edgeCurl: 1.0,
        sheetLayers: 1,
        cylinder: 0.10,
        breezeWidth: 0.055,
        fleckRate: 0,
      },
      parts: { flecks: { off: true } },
      speed: 0.82,
    },
    hangingNewspaper: {
      about: 'A newsprint page clamped along its top edge by a hanging clip, rippling in a light breeze so its printed column rules bend with the flutter.',
      colors: ['#ece2cc', '#8a7758', '#2e2b26', '#fffaf0'],
      params: {
        sheetWidth: 1.85,
        sheetHeight: 1.22,
        flutterAmp: 0.52,
        flutterCycles: 2,
        edgeCurl: 0.48,
        sheetLayers: 3,
        cylinder: 0.16,
        breezeWidth: 0.070,
        fleckRate: 0,
      },
      parts: {
        paper: { rotation: -Math.PI / 2 },
        holder: { rotation: -Math.PI / 2 },
        edgeFlutter: { rotation: -Math.PI / 2 },
        breeze: { rotation: -Math.PI / 2 },
        flecks: { off: true },
      },
      speed: 0.85,
    },
    paperLantern: {
      about: 'A warm glowing paper lantern hanging from a round golden cap, its ribbed amber paper skin rippling and curling in the wind.',
      colors: ['#f08a3a', '#9c2f1e', '#e0a94a', '#ffe6ae'],
      params: {
        sheetWidth: 1.22,
        sheetHeight: 1.28,
        flutterAmp: 0.58,
        flutterCycles: 3,
        edgeCurl: 0.62,
        sheetLayers: 3,
        cylinder: 0.72,
        breezeWidth: 0.058,
        fleckRate: 0,
      },
      parts: {
        paper: { rotation: -Math.PI / 2, glow: 1.3 },
        holder: { rotation: -Math.PI / 2, stretch: [0.58, 1.1], offset: [0, -0.168], glow: 1.15 },
        edgeFlutter: { rotation: -Math.PI / 2 },
        flecks: { off: true },
      },
      glow: 1.45,
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
