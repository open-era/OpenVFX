import { defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { tidalWave } from '../../shapes/tidal-wave.ts';

type Params = 'height' | 'width' | 'distance' | 'curl' | 'foam' | 'spray' | 'splash' | 'slide';

const RISE_END = 0.30;
const ROLL_END = 1.26;
const WAVE_END = 1.58;
const SHEET_AT = 1.16;
const SHEET_END = 1.92;

/** Horizontal centre of the wave wall at effect age `t` seconds. */
function waveXAt(t: number, dist: number, slide: number, calm: boolean): number {
  const startX = 0.35;
  const riseX = startX + Math.min(dist * 0.08, 0.45);
  const endX = startX + dist;
  if (t <= RISE_END) {
    const u = Math.max(0, t / RISE_END);
    return lerp(startX, riseX, ease.out(u));
  }
  if (t <= ROLL_END) {
    const u = (t - RISE_END) / (ROLL_END - RISE_END);
    const k = calm ? ease.smooth(u) : 0.22 * u + 0.78 * ease.inOut(u);
    return lerp(riseX, endX, k);
  }
  const u = Math.min(1, (t - ROLL_END) / (WAVE_END - ROLL_END));
  return endX + 0.38 * slide * ease.outCubic(u);
}

/** Shared builder for the normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const W = fx.p.width;
  const dist = fx.p.distance;
  const curlMax = fx.p.curl * (calm ? 0.65 : 1);
  const foamAmt = fx.p.foam;
  const slide = fx.p.slide;
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;

  // Quad half-sizes include interior padding (1.34 x 1.26) matching shapes/tidal-wave.ts so the sculpted wave
  // keeps its exact world dimensions (baseY = -0.78 on y = 0, top at y = H) while never touching a quad edge.
  const coreHalfW = W * 0.78;
  const coreHalfH = H * 0.72;
  const halfW = coreHalfW * 1.34;
  const halfH = coreHalfH * 1.26;
  const waveXShift = (0.06 / 1.34) * halfW;
  const waveY = (0.78 / 1.26) * halfH;

  // Wave lifecycle curves over WAVE_END (1.58 s).
  const uRise = RISE_END / WAVE_END;
  const uRoll = ROLL_END / WAVE_END;
  const riseCurve = (u: number): number => (u < uRise ? ease.outCubic(u / uRise) : 1);
  const curlCurve = (u: number): number => {
    if (u < uRise) return curlMax * lerp(0.22, 0.65, ease.out(u / uRise));
    if (u < uRoll) return curlMax * lerp(0.65, 1.0, (u - uRise) / (uRoll - uRise));
    return curlMax * lerp(1.0, 1.12, ease.out((u - uRoll) / (1 - uRoll)));
  };
  const crashCurve = (u: number): number => {
    if (u <= uRoll - 0.04) return 0;
    return ease.inOut(Math.min(1, (u - (uRoll - 0.04)) / (1 - (uRoll - 0.04))));
  };
  const flowCurve = (u: number): number => u * (calm ? 1.8 : 4.4);
  const wavePos = (u: number): readonly [number, number] => [waveXAt(u * WAVE_END, dist, slide, calm) + waveXShift, waveY];

  // Flat themes shrink particles cleanly to zero without entering semi-transparent ghost/checker bands.
  const spriteAlpha = flat ? undefined : fade(0.08, 0.32);
  const spriteShrink = flat
    ? keys([0, 0.55], [0.14, 1], [0.72, 0.88], [1, 0])
    : keys([0, 0.35], [0.15, 1], [0.75, 0.78], [1, 0.15]);

  // ---- 1. Rolling base wake churning under the wave foot (part: foamSheet)
  const wakeDur = ROLL_END + 0.08;
  fx.shape(tidalWave, {
    name: 'foamSheet',
    space: 'ground',
    at: 0.06,
    dur: wakeDur - 0.06,
    pos: (u) => [waveXAt(0.06 + u * (wakeDur - 0.06), dist, slide, calm) + 0.04 * W, -0.02],
    size: [0.80 * W * 1.28, 0.32 * W * 1.28],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    p: {
      mode: 2,
      rise: keys([0, 0], [0.16, 1], [1, 1]),
      crash: keys([0, 0], [0.78, 0], [1, 1]),
      foam: Math.max(0.45, foamAmt),
      flow: (u) => u * (calm ? 1.5 : 3.4),
      solid,
    },
  });

  // ---- 2. Soft-theme ambient water glow travelling behind the wall (part: wave)
  if (soft) {
    fx.shape(glow, {
      name: 'wave',
      dur: WAVE_END,
      pos: (u) => [waveXAt(u * WAVE_END, dist, slide, calm), 0.52 * H],
      size: [1.18 * coreHalfW, 1.05 * coreHalfH],
      color: 'secondary',
      color2: 'primary',
      alpha: keys([0, 0], [0.18, 0.44], [uRoll, 0.50], [1, 0]),
      glow: 0.9,
      p: { power: 1.8 },
    });
  }

  // ---- 3. The massive curling wall of water (part: wave)
  fx.shape(tidalWave, {
    name: 'wave',
    dur: WAVE_END,
    pos: wavePos,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    p: {
      mode: 0,
      rise: riseCurve,
      curl: curlCurve,
      crash: crashCurve,
      foam: foamAmt,
      flow: flowCurve,
      solid,
    },
  });

  // ---- 4. The scalloped seafoam crest lip & wind-whipped crest ribbon (part: foamLip)
  if (foamAmt > 0.02) {
    fx.shape(tidalWave, {
      name: 'foamLip',
      dur: WAVE_END,
      pos: wavePos,
      size: [halfW, halfH],
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 0.75,
      p: {
        mode: 1,
        rise: riseCurve,
        curl: curlCurve,
        crash: crashCurve,
        foam: foamAmt,
        flow: flowCurve,
        solid,
      },
    });

    // Wind-whipped crest plume ribbon streaming back off the wave peak and arcing tightly along the upper lip.
    const ribAt = 0.24;
    const ribDur = ROLL_END + 0.06 - ribAt;
    const ribW = (0.12 + 0.11 * foamAmt) * Math.sqrt(H / 3.0);
    fx.ribbon({
      name: 'foamLip',
      at: ribAt,
      dur: ribDur,
      path: (s, u) => {
        const t = ribAt + u * ribDur;
        const tu = t / WAVE_END;
        const wx = waveXAt(t, dist, slide, calm);
        const cr = crashCurve(tu);
        const cu = curlCurve(tu);
        const hU = 1.38 * (1 - Math.min(1, cr / 0.95));
        const bCx = 0.40 + 0.12 * cr;
        const bCy = -0.78 + hU * (0.48 - 0.18 * cr);
        const bRad = hU * (0.165 + 0.048 * cu) * (1 - 0.72 * cr);
        const rArc = bRad + hU * (0.175 + 0.02 * cu);
        // s = 0 trails backward off the crest peak; s = 1 hugs the curling front lip (never cuts across the wall!).
        if (s < 0.35) {
          const bt = s / 0.35;
          const peakX = bCx + Math.cos(1.75) * rArc;
          const peakY = bCy + Math.sin(1.75) * rArc;
          const tailX = peakX - (0.58 + 0.15 * Math.sin(u * 12)) * (1 - bt);
          const tailY = peakY + 0.06 * Math.sin((1 - bt) * 3.14) - 0.08 * (1 - bt);
          return [wx + tailX * coreHalfW, Math.max(0.1, waveY + tailY * coreHalfH)];
        }
        const atS = (s - 0.35) / 0.65;
        const a = lerp(1.75, 1.18 - 1.05 * cu - 0.38 * cr, atS);
        const uvx = bCx + Math.cos(a) * rArc;
        const uvy = bCy + Math.sin(a) * rArc;
        return [wx + uvx * coreHalfW, Math.max(0.1, waveY + uvy * coreHalfH)];
      },
      head: keys([0, 0.35], [0.16, 1], [1, 1]),
      tail: keys([0, 0], [0.76, 0], [1, 1]),
      width: keys([0, 0], [0.12, ribW], [0.75, ribW * 0.85], [0.95, 0]),
      taper: (s) => Math.sin(s * Math.PI) * 0.75 + 0.25,
      color: ['accent', 'accent', 'core'],
      alpha: flat ? 1 : fade(0.08, 0.2),
      glow: 0.85,
      segments: 20,
    });
  }

  // ---- 5. Streaming spray tearing off the rolling crest (part: spray)
  // Six overlapping bursts along the rolling crest path, with real gravity so forces & floor reach them.
  if (fx.p.spray >= 1) {
    const segs = 6;
    const perSeg = (fx.p.spray / segs) * k;
    const gSpray = calm ? 6.0 : 10.5;
    const sz = Math.sqrt(H / 3.0);
    for (let i = 0; i < segs; i += 1) {
      const t0 = RISE_END - 0.05 + (i / segs) * (ROLL_END - RISE_END);
      const t1 = t0 + (ROLL_END - RISE_END) / segs;
      const x0 = waveXAt(t0, dist, slide, calm) + 0.24 * W;
      const x1 = waveXAt(t1, dist, slide, calm) + 0.24 * W;
      const yCrest = H * 0.90;
      // Bright foam spray streaks whipping off the crest.
      fx.sprites({
        name: 'spray',
        sprite: 'spark',
        at: t0,
        count: Math.max(1, perSeg * 0.55),
        emit: t1 - t0,
        life: [0.22, 0.40],
        from: { shape: 'line', from: [x0, yCrest * 0.92], to: [x1, yCrest] },
        dir: calm ? 0.65 : 0.52,
        spread: calm ? 0.65 : 1.05,
        speed: calm ? [1.5, 2.8] : [2.8, 5.2],
        gravity: gSpray,
        drag: 1.6,
        size: [0.09 * sz, 0.15 * sz],
        aspect: [2.2, 3.8],
        rot: 'velocity',
        sizeOver: spriteShrink,
        alphaOver: spriteAlpha,
        color: ['core', 'primary'],
        glow: 0.85,
      });
      // Vivid water droplets tossed above and behind the crest.
      fx.sprites({
        name: 'spray',
        sprite: 'mote',
        at: t0 + 0.02,
        count: Math.max(1, perSeg * 0.45),
        emit: t1 - t0,
        life: [0.26, 0.42],
        from: { shape: 'line', from: [x0 - 0.14 * W, yCrest * 0.86], to: [x1, yCrest * 1.02] },
        dir: 1.12,
        spread: 1.15,
        speed: calm ? [1.2, 2.4] : [2.2, 4.2],
        gravity: gSpray * 1.05,
        drag: 1.3,
        size: [0.10 * sz, 0.17 * sz],
        sizeOver: spriteShrink,
        alphaOver: spriteAlpha,
        color: 'accent',
        glow: 0.7,
      });
    }
  }

  // ---- 6. Wide breaking crash splash when the wave slams down (part: splash)
  const crashAt = ROLL_END - 0.06;
  const crashX = 0.35 + dist + 0.24 * W;
  if (fx.p.splash >= 1) {
    const nSplash = fx.p.splash * k;
    const hScale = Math.sqrt(H / 3.0);
    const gCrash = calm ? 8.5 : 14.2;

    // High arcing bright water jets erupting up and forward from the crash.
    fx.sprites({
      name: 'splash',
      sprite: 'spark',
      at: crashAt,
      count: Math.max(3, nSplash * 0.42),
      emit: 0.13,
      life: [0.30, 0.50],
      from: { shape: 'box', w: 1.05 * W, h: 0.34 * H, at: [crashX, 0.24 * H] },
      dir: 0.94,
      spread: 1.45,
      speed: calm ? [2.8 * hScale, 5.0 * hScale] : [4.8 * hScale, 8.4 * hScale],
      gravity: gCrash,
      drag: 1.3,
      size: [0.11 * hScale, 0.19 * hScale],
      aspect: [2.2, 4.0],
      rot: 'velocity',
      sizeOver: spriteShrink,
      alphaOver: spriteAlpha,
      color: ['core', 'primary'],
      glow: 0.9,
    });

    // Wide scatter of vivid droplets arcing high and falling onto the floor.
    fx.sprites({
      name: 'splash',
      sprite: 'mote',
      at: crashAt + 0.02,
      count: Math.max(3, nSplash * 0.35),
      emit: 0.14,
      life: [0.32, 0.52],
      from: { shape: 'box', w: 1.25 * W, h: 0.42 * H, at: [crashX + 0.16 * slide, 0.28 * H] },
      dir: 1.08,
      spread: 1.75,
      speed: calm ? [2.2 * hScale, 4.2 * hScale] : [4.0 * hScale, 7.0 * hScale],
      gravity: gCrash * 1.05,
      drag: 1.1,
      size: [0.12 * hScale, 0.20 * hScale],
      sizeOver: spriteShrink,
      alphaOver: spriteAlpha,
      color: 'accent',
      glow: 0.75,
    });

    // Tumbling seafoam plumes rolling forward out of the breaking crash.
    fx.sprites({
      name: 'splash',
      sprite: 'puff',
      at: crashAt + 0.02,
      count: Math.max(2, nSplash * 0.26),
      emit: 0.12,
      life: [0.32, 0.50],
      from: { shape: 'box', w: 1.15 * W, h: 0.28 * H, at: [crashX + 0.16 * slide, 0.22 * H] },
      dir: 0.42,
      spread: 0.95,
      speed: calm ? [1.6, 3.0] : [2.8, 5.2],
      gravity: calm ? 3.5 : 5.6,
      drag: 2.4,
      size: [0.28 * hScale, 0.46 * hScale],
      sizeOver: flat
        ? keys([0, 0.45], [0.2, 1], [0.70, 0.9], [1, 0])
        : keys([0, 0.4], [0.25, 1.15], [1, 0.55]),
      rot: [0, 6.28],
      spin: [-1.4, 1.4],
      alphaOver: spriteAlpha,
      color: ['core', 'primary', 'secondary'],
      glow: 0.45,
    });
  }

  // ---- 7. Wide post-crash sliding sheet of foam on the floor (part: foamSheet)
  const sheetDur = SHEET_END - SHEET_AT;
  const sheetX0 = 0.35 + dist - 0.10 * W;
  fx.shape(tidalWave, {
    name: 'foamSheet',
    space: 'ground',
    at: SHEET_AT,
    dur: sheetDur,
    pos: (u) => [sheetX0 + 0.88 * slide * ease.outCubic(u), -0.02],
    size: [
      (u) => (0.88 * W + 0.44 * slide) * 1.28 * lerp(0.55, 1.0, ease.outCubic(Math.min(1, u / 0.24))),
      (u) => 0.52 * W * 1.28 * lerp(0.58, 1.0, ease.outCubic(Math.min(1, u / 0.24))),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.45,
    p: {
      mode: 2,
      rise: keys([0, 0], [0.16, 1], [1, 1]),
      crash: keys([0, 0], [0.46, 0.08], [1, 1]),
      foam: Math.max(0.45, foamAmt),
      flow: (u) => u * (calm ? 1.6 : 4.0),
      solid,
    },
  });

  // Frothy beads skimming ahead along the sliding floor sheet, shrinking cleanly away before 1.90 s.
  fx.sprites({
    name: 'foamSheet',
    sprite: 'mote',
    at: SHEET_AT + 0.04,
    count: Math.max(6, Math.round((10 + 6 * foamAmt) * k)),
    emit: 0.15,
    life: [0.30, 0.48],
    from: { shape: 'box', w: 1.05 * W, h: 0.36 * W, at: [sheetX0 + 0.20 * W, 0.05] },
    dir: 0.08,
    spread: 0.42,
    speed: [2.0 * (slide / 1.8), 4.0 * (slide / 1.8)],
    gravity: 2.5,
    drag: 2.5,
    size: [0.09, 0.155],
    sizeOver: spriteShrink,
    alphaOver: spriteAlpha,
    color: 'accent',
    glow: 0.65,
  });

  // ---- 8. Travelling caustic light & crash flash light (part: light)
  fx.light({
    name: 'light',
    dur: 1.82,
    pos: [0.35 + dist * 0.58, 0.6 * H],
    color: 'primary',
    intensity: keys([0, 0], [0.16, 1.15], [0.64, 1.35], [0.72, 2.1], [1, 0]),
    radius: Math.max(4.5, dist * 0.78 + W),
  });

  // ---- 9. Camera feel, timed sounds and crash signal
  if (!calm) {
    fx.feel({ at: 0.14, shake: 0.12 });
    fx.feel({ at: ROLL_END - 0.04, shake: 0.42, zoom: 0.04, hitstop: 40 });
  } else {
    fx.feel({ at: ROLL_END - 0.04, hitstop: 35 });
  }
  fx.sound('whoosh', { at: 0.02, pitch: 0.75, volume: 0.85 });
  fx.sound('sweep', { at: 0.34, pitch: 0.82, volume: 0.75 });
  fx.sound('heavy', { at: ROLL_END - 0.04, pitch: 0.85, volume: 1.0 });
  fx.sound('whoosh', { at: ROLL_END + 0.06, pitch: 1.25, volume: 0.5 });
  fx.signal('crash', ROLL_END - 0.04);
}

export default defineEffect({
  id: 'water.tidal-wave',
  title: 'Tidal wave',
  category: 'water',
  kind: 'liquid',
  objects: [],
  use: 'A curling wall of water surges forward from the floor and crashes into a sliding sheet of foam. Place it on the ground at the caster and point it the way the wave rolls.',
  find: {
    en: ['tidal wave', 'tsunami', 'water wave', 'ocean wave', 'breaking wave', 'surge', 'surf', 'flood'],
    zh: ['海啸', '巨浪', '潮汐波', '水浪', '海浪', '浪涛', '洪水'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.0,
  extent: 6.8,
  // Wave rises near origin, rolls to distance (6) and its wide foam sheet slides forward to ~10.8; centre sits mid-path.
  center: [4.2, 1.4],
  // At max distance (9), width (4.0), height (4.0), slide (3.2) and splash (68) together.
  extentMax: 13.4,
  elemental: true,
  params: {
    height: { default: 3.0, min: 1.5, max: 4.0, about: 'Height of the curling water wall in units.' },
    width: { default: 2.6, min: 1.7, max: 4.0, about: 'Front-to-back thickness of the wave wall and spread of its floor foam in units.' },
    distance: { default: 6.0, min: 2.5, max: 9.0, about: 'How far forward along +x the wave rolls before crashing, in units.' },
    curl: { default: 1.0, min: 0.25, max: 1.4, about: 'How deeply the crest arches and hooks forward over its hollow barrel: 0.25 is a gentle swell, 1.4 a steep breaking hook.' },
    foam: { default: 1.0, min: 0.0, max: 1.8, about: 'Thickness of the scalloped seafoam lip riding the crest; 0 for none.' },
    spray: { default: 30, min: 0, max: 64, about: 'Droplets and spray streaks tearing off the crest while the wave rolls; 0 for none.' },
    splash: { default: 34, min: 0, max: 68, about: 'Water jets, droplets and foam plumes thrown up when the wave crashes down; 0 for none.' },
    slide: { default: 1.8, min: 0.4, max: 3.2, about: 'How far forward the floor foam sheet slides past the breaking point, in units.' },
  },
  variants: {
    tsunami: {
      about: 'A towering ocean tsunami: a taller, thicker, deeply curling wall that rolls farther and crashes with heavy spray.',
      colors: ['#1ea8ff', '#0b3b7a', '#7cf3ff'],
      params: { height: 3.9, width: 3.4, distance: 7.5, curl: 1.35, spray: 54, splash: 58, slide: 2.6 },
      shake: 1.5,
      volume: 1.25,
    },
    surf: {
      about: 'A small, quick shore break: low, compact and fast with light foam and a brief wash.',
      speed: 1.35,
      params: { height: 1.5, width: 1.7, distance: 3.2, curl: 0.65, foam: 0.7, spray: 12, splash: 14, slide: 0.8 },
      shake: 0.4,
    },
    lava: {
      about: 'A slow surge of molten magma: a glowing orange-red wave with a broad body, no seafoam lip and heavy glowing plumes.',
      colors: ['#ff6a1a', '#8c1600', '#ffe052'],
      speed: 0.68,
      glow: 1.35,
      params: { curl: 0.55, foam: 0, width: 3.3, slide: 2.2 },
      parts: { foamLip: { off: true } },
    },
    toxic: {
      about: 'A corrosive acid surge: vivid green wave with thick bubbling froth and billowing toxic plumes.',
      colors: ['#7dff2b', '#1f6e18', '#e5ff66'],
      params: { foam: 1.6, spray: 48, splash: 50, curl: 1.15 },
      shapes: { mote: 'ring' },
    },
    abyssal: {
      about: 'A bioluminescent deep-sea tide: dark indigo water lit by electric cyan crests and a long surging wash.',
      colors: ['#3b4cff', '#0c1045', '#38f9ff'],
      glow: 1.35,
      params: { height: 3.6, curl: 1.3, foam: 1.5, spray: 16, slide: 2.8 },
    },
    darkSurge: {
      about: 'A steep, powerful surge of dark murky water rising high out of the floor with stormy foam and heavy splash.',
      colors: ['#213b52', '#0a1420', '#5f829e'],
      speed: 1.15,
      glow: 0.45,
      params: { height: 3.6, width: 3.2, distance: 3.4, curl: 0.85, foam: 0.65, spray: 28, splash: 36, slide: 0.8 },
      parts: { foamLip: { colors: '#69869e' } },
    },
    ghostly: {
      about: 'A pale, ghostly grey phantom wave that drifts slowly forward without a heavy crash and fades away like mist.',
      colors: ['#949da6', '#464d56', '#d6dce2'],
      speed: 0.65,
      intensity: 0.65,
      glow: 0.5,
      params: { height: 2.8, width: 3.2, distance: 5.4, curl: 0.95, foam: 0.45, spray: 12, splash: 0, slide: 1.6 },
      parts: { splash: { off: true } },
      shake: 0,
      volume: 0.35,
    },
    seawallSpill: {
      about: 'A broad storm swell slams into a seawall, hooking a steep green crest that spills thick white spray and foam over the top.',
      colors: ['#258c98', '#0a3542', '#b8efea'],
      speed: 0.95,
      glow: 0.95,
      shake: 1.35,
      params: { height: 3.95, width: 3.7, distance: 3.4, curl: 1.4, foam: 1.8, spray: 64, splash: 68, slide: 3.0 },
      parts: {
        foamLip: { size: 1.18, glow: 1.15, colors: '#e6faf7' },
        foamSheet: { size: 1.25, colors: '#9fdde0' },
        spray: { size: 1.22, density: 1.25, glow: 1.05, colors: '#f4fffd' },
        splash: { size: 1.35, density: 1.3, glow: 1.05, offset: [0.35, 0], colors: '#f2fffc' },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
