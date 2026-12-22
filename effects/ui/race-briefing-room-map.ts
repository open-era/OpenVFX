import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { circuitMapSheet, mapRail } from '../../shapes/ui-race-briefing-room-map.ts';

type Params =
  | 'sheetWidth'
  | 'sheetHeight'
  | 'unrollSpeed'
  | 'edgeCurl'
  | 'trackWeight'
  | 'gridDensity'
  | 'corkDust'
  | 'chalkSparks';

const DURATION = 1.35;

// Exact same 8-corner invented circuit waypoints as circuitMapSheet GLSL, so the racing-line ribbon rides the printed track.
const TRACK_PTS: readonly Vec2[] = [
  [-0.56, -0.44],
  [0.48, -0.44],
  [0.68, -0.1],
  [0.46, 0.38],
  [0.08, 0.14],
  [-0.2, 0.48],
  [-0.66, 0.26],
  [-0.48, -0.08],
];

// Three key hairpin/crest apex indices where briefing pins flash on landing.
const APEX_IDX: readonly number[] = [3, 5, 0];

/** Sample a point along the closed 8-segment circuit loop for s in [0, 1]. */
function sampleCircuit(s: number): Vec2 {
  const n = TRACK_PTS.length;
  const f = ((s % 1) + 1) % 1;
  const scaled = f * n;
  const i = Math.floor(scaled) % n;
  const t = scaled - Math.floor(scaled);
  const a = TRACK_PTS[i] ?? [0, 0];
  const b = TRACK_PTS[(i + 1) % n] ?? [0, 0];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Shared builder for full and reduced-motion versions (`calm` removes snap bounce and softens dust). */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.sheetWidth;
  const H = fx.p.sheetHeight;
  const speed = fx.p.unrollSpeed;
  const curl = calm ? fx.p.edgeCurl * 0.45 : fx.p.edgeCurl;
  const trackW = fx.p.trackWeight;
  const grid = Math.round(fx.p.gridDensity);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const activeDur = Math.max(0.92, Math.min(1.22, 1.18 / Math.pow(speed, 0.28)));
  const landU = Math.max(0.28, Math.min(0.56, 0.46 / Math.sqrt(speed)));
  const landAt = 0.02 + activeDur * landU;

  const halfW = W * 0.5;
  const topY = H * 0.48;
  const botY = topY - H;
  const mapMidY = 0.5 * (topY + botY);

  // ---- 1. Unfurling circuit map sheet with curling edges that flatten onto the pinboard (`mapSheet`)
  const sheetQuadW = halfW / 0.72;
  const sheetQuadH = H / 1.42;
  const sheetCenterY = topY - 0.74 * sheetQuadH;

  const unrollCurve = (u: number): number => {
    const p = Math.min(1, u / landU);
    return ease.outCubic(p);
  };

  // Curled edges & bottom scroll roll stay prominent while dropping, then flatten crisp against the pinboard on landing!
  const curlCurve = (u: number): number => {
    if (u < landU) {
      const p = u / landU;
      return curl * (1.0 - 0.32 * p);
    }
    const after = Math.min(1, (u - landU) / 0.22);
    return curl * 0.68 * (1 - ease.outCubic(after));
  };

  // Corner pins pop in crisply right as the bottom curl flattens, then release cleanly before the sheet rolls back up
  const pinnedCurve = (u: number): number => {
    if (u < landU * 0.82) return 0;
    if (u > 0.72) return Math.max(0, 1 - (u - 0.72) / 0.06);
    return ease.outBack(Math.min(1, (u - landU * 0.82) / 0.14));
  };

  const sheetAlpha = flat ? 1 : keys([0, 0.9], [0.08, 0.98], [0.74, 0.95], [0.92, 0], [1, 0]);
  const sheetP = {
    width: 0.72,
    unroll: unrollCurve,
    curl: curlCurve,
    track: trackW,
    grid,
    pinned: pinnedCurve,
    fade: flat ? keys([0, 0.96], [0.72, 1], [0.9, 0], [1, 0]) : keys([0, 0.96], [0.76, 1], [0.94, 0.12], [1, 0]),
  };
  // Stand the unrolling map upright with matching backing slices so the paper and bottom scroll roll have real depth at oblique angles.
  for (const dz of [-0.06, -0.03]) {
    fx.shape(circuitMapSheet, {
      name: 'mapSheet',
      facing: 'upright',
      at: 0.02,
      dur: activeDur - 0.03,
      pos: [0, sheetCenterY, dz],
      size: [sheetQuadW, sheetQuadH],
      color: 'secondary',
      color2: 'secondary',
      color3: 'secondary',
      glow: 0,
      alpha: sheetAlpha,
      p: sheetP,
    });
  }
  fx.shape(circuitMapSheet, {
    name: 'mapSheet',
    facing: 'upright',
    at: 0.02,
    dur: activeDur - 0.03,
    pos: [0, sheetCenterY, 0],
    size: [sheetQuadW, sheetQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.36 : 0,
    alpha: sheetAlpha,
    p: sheetP,
  });

  // ---- 2. Briefing room overhead wall map rail (`wallRail`) with solid backing thickness
  const railQuadW = halfW / 0.74;
  const railQuadH = 0.26;
  const railAlpha = flat ? 1 : keys([0, 0.95], [0.74, 0.95], [0.92, 0], [1, 0]);
  const railP = {
    span: 0.74,
    scale: flat ? keys([0, 1], [0.8, 1], [0.94, 0], [1, 0]) : keys([0, 1], [0.78, 1], [0.94, 0.12], [1, 0]),
  };
  for (const dz of [-0.085, -0.035]) {
    fx.shape(mapRail, {
      name: 'wallRail',
      facing: 'upright',
      at: 0,
      dur: activeDur,
      pos: [0, topY + 0.02, dz],
      size: [railQuadW, railQuadH],
      color: 'secondary',
      color2: 'secondary',
      color3: 'secondary',
      glow: 0,
      alpha: railAlpha,
      p: railP,
    });
  }
  fx.shape(mapRail, {
    name: 'wallRail',
    facing: 'upright',
    at: 0,
    dur: activeDur,
    pos: [0, topY + 0.02, 0.015],
    size: [railQuadW, railQuadH],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.42 : 0,
    alpha: railAlpha,
    p: railP,
  });

  // ---- 3. Luminous briefing racing-line trace zipping slightly proud of the printed circuit (`racingLine`)
  const traceAt = Math.min(activeDur * 0.5, landAt * 0.76);
  const traceDur = Math.max(0.38, activeDur - traceAt - 0.1);
  const lineW = (0.088 * trackW) * (flat ? Math.min(chunk, 1.25) : 1);

  fx.ribbon({
    name: 'racingLine',
    at: traceAt,
    dur: traceDur,
    segments: 24,
    path: (s): Vec3 => {
      const pt = sampleCircuit(s);
      return [pt[0] * halfW, mapMidY + pt[1] * (H * 0.5), 0.055];
    },
    head: ramp(0.08, 1, ease.outCubic),
    tail: keys([0, 0], [0.42, 0.04], [0.88, 0.72], [1, 1]),
    width: keys([0, 0], [0.1, lineW], [0.68, lineW * 0.85], [0.9, 0], [1, 0]),
    taper: (s) => Math.sin(s * Math.PI) * 0.65 + 0.35,
    color: ['core', 'accent', 'primary'],
    alpha: flat ? 1 : keys([0, 0.95], [0.75, 0.95], [1, 0]),
    glow: soft ? 0.95 : 0,
  });

  // ---- 4. Hairpin apex briefing pins & pin-drop echo rings snapping into the map (`apexPins`)
  for (let i = 0; i < APEX_IDX.length; i += 1) {
    const idx = APEX_IDX[i] ?? 0;
    const pt = TRACK_PTS[idx] ?? [0, 0];
    const px = pt[0] * halfW;
    const py = mapMidY + pt[1] * (H * 0.5);
    const pinAt = Math.min(activeDur * 0.64, landAt * 0.88 + i * 0.08);
    const pinDur = Math.max(0.24, Math.min(0.34, activeDur - pinAt - 0.06));

    fx.shape(burst, {
      name: 'apexPins',
      facing: 'upright',
      at: pinAt,
      dur: pinDur * 0.78,
      pos: [px, py, 0.088],
      size: ramp(0.08, (calm ? 0.18 : 0.28) * Math.sqrt(trackW), ease.outExpo),
      rot: i * 0.7 + 0.25,
      color: 'accent',
      color2: 'core',
      glow: soft ? 0.95 : 0,
      alpha: flat ? keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) : fall(0.22, ease.out),
      p: {
        radius: flat ? keys([0, 0.85], [0.5, 0.95], [0.88, 0], [1, 0]) : 0.92,
        spikes: 6,
        sharp: 2.2,
        inner: ramp(0.3, 0.1),
        jitter: calm ? 0.05 : 0.2,
      },
    });

    if (flat) {
      fx.shape(solidRing, {
        name: 'apexPins',
        facing: 'upright',
        at: pinAt,
        dur: pinDur,
        pos: [px, py, 0.072],
        size: 0.38 * Math.sqrt(trackW),
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.2, 0.88, ease.outCubic),
          width: keys([0, 0.16 * Math.min(chunk, 1.35)], [0.55, 0.08], [0.86, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'apexPins',
        facing: 'upright',
        at: pinAt,
        dur: pinDur,
        pos: [px, py, 0.072],
        size: 0.42 * Math.sqrt(trackW),
        color: 'accent',
        color2: 'core',
        glow: 0.9,
        alpha: fall(0.2, ease.out),
        p: {
          radius: ramp(0.2, 0.88, ease.outCubic),
          width: ramp(0.14, 0.03, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 5. Cork dust motes tapped loose from the pinboard corners (`corkDust`)
  const rawCork = Math.round(fx.p.corkDust * fx.intensity);
  const corkCount = calm && rawCork > 0 ? Math.max(2, Math.round(rawCork * 0.4)) : rawCork;
  if (corkCount >= 1) {
    fx.sprites({
      name: 'corkDust',
      at: Math.max(0.06, landAt * 0.72),
      sprite: 'mote',
      count: corkCount,
      emit: 0.16,
      life: [0.3, Math.min(0.52, activeDur * 0.46)],
      from: { shape: 'line', from: [-halfW * 0.92, botY + 0.06], to: [halfW * 0.92, botY + 0.06] },
      dir: Math.PI / 2,
      spread: 2.4,
      speed: calm ? [0.25, 0.65] : [0.5, 1.35],
      gravity: 3.2,
      drag: 1.9,
      size: [0.052, 0.088],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.68, 0.82], [1, 0]) : bump(0.24),
      alphaOver: pix ? undefined : fade(0.08, 0.32),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * p.u + 0.09,
    });
  }

  // ---- 6. Chalk-bright briefing sparks snapping off the circuit highlights (`chalkSparks`)
  const rawSpark = Math.round(fx.p.chalkSparks * fx.intensity);
  const sparkCount = calm && rawSpark > 0 ? Math.max(2, Math.round(rawSpark * 0.4)) : rawSpark;
  if (sparkCount >= 1) {
    fx.sprites({
      name: 'chalkSparks',
      at: Math.max(0.08, landAt * 0.8),
      sprite: 'spark',
      count: sparkCount,
      emit: 0.2,
      life: [0.24, Math.min(0.46, activeDur * 0.4)],
      from: { shape: 'box', w: W * 0.72, h: H * 0.62, at: [0, mapMidY] },
      dir: Math.PI / 2,
      spread: 3.2,
      speed: calm ? [0.35, 0.85] : [0.7, 1.75],
      gravity: 2.6,
      drag: 2.2,
      rot: 'velocity',
      size: [0.048, 0.08],
      aspect: [1.5, 2.8],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.68, 0.8], [1, 0]) : bump(0.22),
      alphaOver: pix ? undefined : fade(0.08, 0.34),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.92 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u + 0.1,
    });
  }

  // ---- 7. Overhead briefing-room lamp light, crisp pin-tap feel, and paper/pin sounds
  fx.light({
    name: 'light',
    at: 0,
    dur: activeDur,
    pos: [0, mapMidY + 0.15],
    color: 'accent',
    intensity: (u) => 0.85 * (1 - 0.55 * ease.in(u)),
    radius: Math.max(W, H) * 1.25 + 1,
  });

  if (!calm) {
    fx.feel({
      at: landAt,
      shake: Math.min(0.14, 0.06 * k),
      zoom: 0.008,
    });
  }

  fx.sound('sweep', { at: 0.02, pitch: 1.0, volume: 0.5 });
  fx.sound('pop', { at: landAt, pitch: 1.26, volume: 0.44 });
  fx.sound('sparkle', { at: Math.min(activeDur * 0.7, landAt + 0.06), pitch: 1.12, volume: 0.36 });
}

export default defineEffect({
  id: 'ui.race-briefing-room-map',
  title: 'Race Briefing Room Map',
  category: 'ui',
  kind: 'peel',
  objects: ['mapSheet', 'wallRail'],
  source: 'race-briefing-room-map/vellmark-map-sheet-unroll',
  use: 'A rolled briefing-room circuit map drops from its wall rail, uncurls flat against the pinboard, flashes its corner apex pins and traces the planned racing line around the printed circuit.',
  find: {
    en: [
      'race map',
      'briefing map',
      'circuit map',
      'track map',
      'map unroll',
      'blueprint',
      'pinboard',
      'racing line',
      'strategy board',
    ],
    zh: ['赛道地图', '简报地图', '展开地图', '蓝图', '赛前简报', '路线图'],
  },
  events: ['ui.confirm', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.6,
  elemental: true,
  params: {
    sheetWidth: { default: 2.35, min: 1.45, max: 3.1, about: 'Width of the briefing room map sheet and wall rail in units.' },
    sheetHeight: { default: 1.75, min: 1.15, max: 2.35, about: 'Height of the unfurled circuit map sheet in units.' },
    unrollSpeed: { default: 1, min: 0.5, max: 1.8, about: 'How briskly the rolled map drops from the wall rail and flattens against the pinboard.' },
    edgeCurl: { default: 0.7, min: 0.1, max: 1.3, about: 'How strongly the side and bottom edges curl inward while unrolling before snapping flat.' },
    trackWeight: { default: 1, min: 0.5, max: 1.75, about: 'Line weight of the printed circuit track and glowing racing-line trace.' },
    gridDensity: { default: 4, min: 2, max: 7, about: 'Tactical map grid divisions across the briefing sheet; rounded to a whole number.' },
    corkDust: { default: 14, min: 0, max: 36, about: 'Cork dust motes tapped loose when the map pins lock the corners; 0 for none.' },
    chalkSparks: { default: 14, min: 0, max: 34, about: 'Chalk-bright briefing highlights sparking off the hairpin apex pins; 0 for none.' },
  },
  variants: {
    blueprintTrack: {
      about: 'A crisp engineering blueprint: deep cobalt chart with cyan grid lines, bright white circuit trace and clean pin flashes.',
      colors: ['#2b64c9', '#122854', '#56f0ff', '#ffffff'],
      params: { gridDensity: 6, trackWeight: 1.15, edgeCurl: 0.5, chalkSparks: 18 },
    },
    vintageParchment: {
      about: 'A classic aged rally chart: warm parchment paper, sepia circuit lines, amber racing trace and gentle slow unroll.',
      colors: ['#e6c78a', '#7a4a24', '#ff7b29', '#fff6dc'],
      speed: 0.82,
      params: { unrollSpeed: 0.75, edgeCurl: 1.15, gridDensity: 3, corkDust: 26 },
    },
    nightPitwall: {
      about: 'A glowing night-race pitwall display: fast crisp drop, wide tactical board, neon-green racing line and no cork dust.',
      colors: ['#2bd97c', '#133d32', '#ffe047', '#ffffff'],
      speed: 1.25,
      params: { sheetWidth: 2.85, unrollSpeed: 1.55, trackWeight: 1.45, corkDust: 0 },
      parts: { corkDust: { off: true } },
    },
    rallyBrief: {
      about: 'A compact stage-briefing sheet: bold crimson hazard track lines, tight grid and energetic apex pin sparks.',
      colors: ['#ff574d', '#6e1d26', '#ffd052', '#fff7de'],
      scale: 0.85,
      params: { sheetWidth: 1.85, sheetHeight: 1.45, trackWeight: 1.5, chalkSparks: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
