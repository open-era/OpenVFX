import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { confluenceRipple, gullyBankMound } from '../../shapes/water-gully-streams.ts';

type Params =
  | 'reach'
  | 'spread'
  | 'branches'
  | 'streamWidth'
  | 'meander'
  | 'flowSpeed'
  | 'bankWidth'
  | 'foam';

/** Two seconds: a whole number of drawings in toon (15 fps = 30) and pixel (12 fps = 24). */
const PERIOD = 2;

interface Channel {
  path: (s: number) => Vec2;
  widthMul: number;
  segments: number;
  phase: number;
  order: 0 | 1 | 2;
  taperStart: number;
  taperEnd: number;
}

/** Clean shrink-out closing curve on stop(); flat themes stay solid while shrinking and drop alpha to 0 once closed. */
function makeClose(flat: boolean, endAt = 0.56) {
  const size = (e: number): number => {
    const s = 1 - ease.in(clamp01(e / endAt));
    return flat && s < 0.16 ? 0 : s;
  };
  const alpha = flat ? (e: number): number => (size(e) > 0 ? 1 : 0) : size;
  return { size, alpha };
}

/** Smooth curved downhill channel connecting `from` to `to` with natural gully meander. */
function makeCurve(
  from: Vec2,
  to: Vec2,
  bendPower: number,
  meanderAmp: number,
  freq: number,
  phase: number,
): (s: number) => Vec2 {
  return (s: number): Vec2 => {
    const y = lerp(from[1], to[1], s);
    const x = lerp(from[0], to[0], s ** bendPower);
    const env = Math.sin(Math.PI * s);
    const sway = meanderAmp * env * Math.sin(s * freq + phase);
    return [x + sway, y];
  };
}

/** Build the bifurcating branching gully network, water streams, currents, foam and spray. */
function buildGullyStreams(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.reach;
  const spread = fx.p.spread;
  const W = H * spread * 0.86;
  const branchCount = Math.max(2, Math.min(6, Math.round(fx.p.branches)));
  const streamW = fx.p.streamWidth;
  const bankW = fx.p.bankWidth;
  const meander = fx.p.meander;
  const flow = Math.max(1, Math.min(4, Math.round(fx.p.flowSpeed)));
  const foamAmt = fx.p.foam;
  const n = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const least = pix ? 0.14 : 0.055;
  const seedVal = fx.rand.next();
  const seedOff = (seedVal - 0.5) * 0.8;

  const closeBody = makeClose(flat, 0.58);
  const closeCurrent = makeClose(flat, 0.5);
  const closeParticles = { size: keys([0, 1], [0.3, 0]) };

  const ownCurrent = fx.recoloured('current', true);
  const ownFoam = fx.recoloured('foam', true);
  const ownSpray = fx.recoloured('spray', true);

  const clampX = (x: number): number => Math.max(-W * 1.02, Math.min(W * 1.02, x));
  const mAmp = W * meander * 0.36;

  // --- Bifurcating Top-to-Bottom Gully Watershed ---
  // 0. Headwater main gorge: pours from upper ridge down to the primary bifurcation fork.
  const topPt: Vec2 = [clampX(seedOff * W * 0.18), H * 0.95];
  const splitPt: Vec2 = [clampX(seedOff * W * 0.08), H * 0.36];
  const trunkPath = makeCurve(topPt, splitPt, 1.0, mAmp * 0.7, 4.2, seedOff * 2.1);

  const channels: Channel[] = [
    { path: trunkPath, widthMul: 1.15, segments: 10, phase: 0.0, order: 0, taperStart: 0.78, taperEnd: 1.05 },
  ];
  const forks: Vec2[] = [splitPt];

  // 1 & 2. Left and Right primary gullies splitting from `splitPt` and carving downhill.
  const leftEnd: Vec2 = [clampX(-W * 0.44 + seedOff * W * 0.08), -H * 0.94];
  const rightEnd: Vec2 = [clampX(W * 0.46 + seedOff * W * 0.08), -H * 0.94];
  const leftMain = makeCurve(splitPt, leftEnd, 0.72, -mAmp * 0.95, 4.8, 0.6 + seedOff);
  const rightMain = makeCurve(splitPt, rightEnd, 0.74, mAmp * 0.95, 4.6, 2.2 - seedOff);

  channels.push(
    { path: leftMain, widthMul: 0.86, segments: 14, phase: 0.22, order: 1, taperStart: 0.95, taperEnd: 0.56 },
    { path: rightMain, widthMul: 0.84, segments: 14, phase: 0.52, order: 1, taperStart: 0.95, taperEnd: 0.54 },
  );

  // Additional primary forks controlled by `branches` (3..6): each splits cleanly off an existing gully.
  let leftOuter: ((s: number) => Vec2) | null = null;
  let rightOuter: ((s: number) => Vec2) | null = null;

  if (branchCount >= 3) {
    const fL = leftMain(0.28);
    forks.push(fL);
    const tipL: Vec2 = [clampX(-W * 0.95), -H * 0.82];
    leftOuter = makeCurve(fL, tipL, 0.68, -mAmp * 0.65, 3.8, 1.3 + seedOff);
    channels.push({ path: leftOuter, widthMul: 0.66, segments: 10, phase: 0.36, order: 1, taperStart: 0.9, taperEnd: 0.42 });
  }
  if (branchCount >= 4) {
    const fR = rightMain(0.24);
    forks.push(fR);
    const tipR: Vec2 = [clampX(W * 0.96), -H * 0.78];
    rightOuter = makeCurve(fR, tipR, 0.66, mAmp * 0.65, 3.9, 2.9 - seedOff);
    channels.push({ path: rightOuter, widthMul: 0.66, segments: 10, phase: 0.68, order: 1, taperStart: 0.9, taperEnd: 0.42 });
  }
  if (branchCount >= 5) {
    // Inner braided distributary splitting from Left Main toward the lower center valley.
    const fMid = leftMain(0.46);
    const tipMid: Vec2 = [clampX(-W * 0.06 + seedOff * W * 0.1), -H * 0.95];
    const midBraid = makeCurve(fMid, tipMid, 0.76, mAmp * 0.55, 3.6, 0.9 + seedOff);
    channels.push({ path: midBraid, widthMul: 0.6, segments: 9, phase: 0.84, order: 1, taperStart: 0.88, taperEnd: 0.45 });
  }
  if (branchCount >= 6) {
    // High hillside feeder rill pouring down from upper-right into the main upper gully.
    const fUp = trunkPath(0.68);
    const headR: Vec2 = [clampX(W * 0.56), H * 0.94];
    const feeder = makeCurve(headR, fUp, 1.45, mAmp * 0.45, 3.4, 1.8 - seedOff);
    channels.push({ path: feeder, widthMul: 0.58, segments: 8, phase: 0.1, order: 1, taperStart: 0.42, taperEnd: 0.9 });
  }

  // Secondary 2nd-order sub-rills branching off the lower forks for authentic dendritic detail.
  const subLAnchor = leftOuter ? leftOuter(0.44) : leftMain(0.56);
  const subLTip: Vec2 = [clampX(subLAnchor[0] - W * 0.28), -H * 0.93];
  channels.push({
    path: makeCurve(subLAnchor, subLTip, 0.72, -mAmp * 0.35, 3.2, 0.4),
    widthMul: 0.46,
    segments: 7,
    phase: 0.61,
    order: 2,
    taperStart: 0.85,
    taperEnd: 0.36,
  });

  const subRAnchor = rightMain(0.48);
  const subRTip: Vec2 = [clampX(subRAnchor[0] - W * 0.24), -H * 0.94];
  channels.push({
    path: makeCurve(subRAnchor, subRTip, 0.75, mAmp * 0.35, 3.3, 2.4),
    widthMul: 0.48,
    segments: 7,
    phase: 0.91,
    order: 2,
    taperStart: 0.85,
    taperEnd: 0.38,
  });

  if (rightOuter) {
    const subR2Anchor = rightOuter(0.42);
    const subR2Tip: Vec2 = [clampX(subR2Anchor[0] + W * 0.14), -H * 0.93];
    channels.push({
      path: makeCurve(subR2Anchor, subR2Tip, 0.74, -mAmp * 0.3, 3.0, 1.5),
      widthMul: 0.44,
      segments: 7,
      phase: 0.15,
      order: 2,
      taperStart: 0.85,
      taperEnd: 0.36,
    });
  }

  // 1. OBJECT: Eroded earth/rock interfluve spurs nestled INSIDE the V-forks + carved gully walls (`objects: ['gullies']`).
  const reliefVal = clamp01((bankW - 0.05) / 0.4);
  const bankScale = 0.72 + 0.56 * reliefVal;
  const midL = leftMain(0.44);
  const midR = rightMain(0.44);
  const centralSpurPos: Vec2 = [(midL[0] + midR[0]) * 0.5, (midL[1] + midR[1]) * 0.5 + H * 0.06];
  const mounds: { pos: Vec2; sz: Vec2; tilt: number; sd: number }[] = [
    {
      pos: centralSpurPos,
      sz: [Math.max(0.28, Math.abs(midR[0] - midL[0]) * 0.58) * bankScale, H * 0.36 * bankScale],
      tilt: seedOff * 0.12,
      sd: seedVal + 0.17,
    },
  ];
  if (leftOuter) {
    const a = leftMain(0.66);
    const b = leftOuter(0.56);
    mounds.push({
      pos: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5],
      sz: [Math.max(0.22, Math.abs(a[0] - b[0]) * 0.62) * bankScale, H * 0.28 * bankScale],
      tilt: 0.24,
      sd: seedVal + 0.47,
    });
  }
  if (rightOuter) {
    const a = rightMain(0.62);
    const b = rightOuter(0.56);
    mounds.push({
      pos: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5],
      sz: [Math.max(0.22, Math.abs(b[0] - a[0]) * 0.62) * bankScale, H * 0.28 * bankScale],
      tilt: -0.24,
      sd: seedVal + 0.79,
    });
  }

  for (const m of mounds) {
    fx.shape(gullyBankMound, {
      name: 'gullies',
      dur: PERIOD,
      pos: m.pos,
      size: m.sz,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 0.94 : 0.66,
      glow: flat ? 0 : 0.14,
      p: { relief: reliefVal, seed: m.sd, tilt: m.tilt },
      close: closeBody,
    });
  }

  // Carved recessed gully banks hugging every single branching channel.
  const chTaper = (s: number, a: number, b: number): number => {
    const cap = Math.min(1, s * 9 + 0.35, (1 - s) * 9 + 0.35);
    return cap * lerp(a, b, s);
  };
  for (const ch of channels) {
    const bankTotal = Math.max(
      least * 1.6,
      streamW * ch.widthMul + bankW * (ch.order === 0 ? 1.2 : ch.order === 1 ? 0.95 : 0.72),
    );
    fx.ribbon({
      name: 'gullies',
      dur: PERIOD,
      path: (s) => ch.path(s),
      head: 1,
      tail: 0,
      width: bankTotal,
      taper: (s) => chTaper(s, ch.taperStart, ch.taperEnd),
      color: ['secondary', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.86,
      glow: flat ? 0 : 0.15,
      segments: ch.segments,
      close: closeBody,
    });
  }

  // 2. WATER STREAMS: Flowing branching water channels seated cleanly inside each carved gully, surging downhill over u.
  const tau = Math.PI * 2;
  for (const ch of channels) {
    const w = Math.max(least, streamW * ch.widthMul);
    const streamColors: readonly Role[] = ch.order === 0
      ? ['secondary', 'primary', 'accent']
      : ch.order === 1
        ? ['primary', 'accent', 'primary']
        : ['accent', 'primary', 'accent'];
    const waveAmp = calm ? 0 : Math.min(0.045, w * 0.16);
    const surgeAmp = calm ? 0.04 : 0.13;
    fx.ribbon({
      name: 'streams',
      dur: PERIOD,
      path: (s, u): Vec2 => {
        const pt = ch.path(s);
        if (waveAmp === 0) return pt;
        const env = Math.sin(Math.PI * s);
        const ripple = waveAmp * env * Math.sin(s * 7.5 - u * tau * flow + ch.phase * tau);
        return [pt[0] + ripple, pt[1]];
      },
      head: 1,
      tail: 0,
      width: (u) => w * (1 + surgeAmp * Math.sin(u * tau * flow + ch.phase * tau)),
      taper: (s) => chTaper(s, ch.taperStart, ch.taperEnd),
      color: streamColors,
      alpha: flat ? 1 : 0.92,
      glow: flat ? 0 : 0.55,
      segments: ch.segments,
      close: closeBody,
    });
  }

  // 3. CURRENT: Bold bright whitewater wave crests racing downhill from headwaters through every fork.
  const currentCol: readonly Role[] = ownCurrent ? ['primary', 'accent'] : ['primary', 'core', 'accent'];
  const dashLen = lerp(0.24, 0.35, clamp01((flow - 1) / 3));
  for (const ch of channels) {
    const pulses = ch.order <= 1 ? 2 : 1;
    for (let p = 0; p < pulses; p += 1) {
      const ph = (ch.phase + p * 0.5) % 1;
      const saw = (u: number): number => ((u * flow + ph) % 1) * (1 + dashLen);
      const cw = Math.max(least * 0.9, streamW * ch.widthMul * (ch.order === 0 ? 0.58 : 0.52));
      fx.ribbon({
        name: 'current',
        dur: PERIOD,
        path: (s) => ch.path(s),
        head: calm ? Math.min(0.92, 0.42 + ph * 0.42) : (u) => clamp01(saw(u)),
        tail: calm ? Math.max(0.08, 0.14 + ph * 0.42) : (u) => clamp01(saw(u) - dashLen),
        width: cw,
        taper: (q) => Math.sin(Math.PI * q) ** 0.55,
        color: currentCol,
        alpha: calm ? 0.72 : 0.96,
        glow: flat ? 0 : 0.85,
        segments: Math.max(6, Math.round(ch.segments * 0.6)),
        close: closeCurrent,
      });
    }
  }

  // 4. FOAM: Churning whitewater eddies right on each gully split fork where water divides around the spur.
  const foamCore: Role = ownFoam ? 'primary' : 'core';
  const rippleCount = Math.min(3, forks.length);
  const rippleSize = (0.3 + 0.16 * foamAmt) * Math.max(0.75, streamW / 0.24);
  for (let j = 0; j < rippleCount; j += 1) {
    const pt = forks[j];
    if (pt) {
      fx.shape(confluenceRipple, {
        name: 'foam',
        dur: PERIOD,
        pos: pt,
        size: [rippleSize, rippleSize * 0.82],
        color: foamCore,
        color2: 'accent',
        color3: 'primary',
        alpha: calm ? 0.74 : 0.94,
        glow: flat ? 0 : 0.72,
        p: {
          cycles: calm ? 1 : flow,
          phase: (j * 0.37 + seedVal * 0.2) % 1,
          foam: clamp01(foamAmt / 2.2),
        },
        close: closeBody,
      });
    }
  }

  // Bubbling whitewater foam motes drifting downhill through the branching gullies (max life 0.5 divides PERIOD = 2).
  fx.sprites({
    name: 'foam',
    sprite: 'mote',
    dur: PERIOD,
    rate: Math.max(4, (calm ? 6 : 14) * foamAmt * n),
    from: { shape: 'box', w: W * 1.1, h: H * 1.05, at: [0, -H * 0.1] },
    life: [0.25, 0.5],
    dir: -Math.PI / 2,
    spread: 1.05,
    speed: calm ? [0.18, 0.45] : [0.45, 1.3],
    gravity: 1.8,
    drag: 1.2,
    size: [0.075 / Math.sqrt(fx.look.chunk), 0.14 / Math.sqrt(fx.look.chunk)],
    sizeOver: fall(0.25),
    color: ownFoam ? ['primary', 'accent'] : ['core', 'accent', 'primary'],
    alpha: 0.9,
    alphaOver: fall(0.35),
    glow: flat ? 0 : 0.72,
    close: closeParticles,
  });

  // 5. SPRAY: Water droplets & splashes leaping from the bifurcation forks and falling under gravity.
  fx.sprites({
    name: 'spray',
    sprite: 'spark',
    dur: PERIOD,
    rate: Math.max(4, (calm ? 5 : 15) * foamAmt * n),
    from: { shape: 'box', w: W * 0.95, h: H * 0.85, at: [splitPt[0], splitPt[1] - H * 0.35] },
    life: [0.25, 0.5],
    dir: Math.PI / 2,
    spread: 2.0,
    speed: calm ? [0.35, 0.75] : [0.75, 2.0],
    gravity: 4.5,
    drag: 0.65,
    size: [0.06 / Math.sqrt(fx.look.chunk), 0.105 / Math.sqrt(fx.look.chunk)],
    aspect: [1.6, 2.8],
    sizeOver: fall(0.2),
    color: ownSpray ? ['primary', 'accent'] : ['core', 'primary', 'accent'],
    alpha: 0.92,
    alphaOver: fall(0.35),
    glow: flat ? 0 : 0.84,
    close: closeParticles,
  });

  fx.sound('rain', { loop: true, volume: 0.24, pitch: 0.76 });
}

export default defineEffect({
  id: 'water.gully-streams',
  title: 'Branching gully streams',
  category: 'water',
  use: 'Branching water streams rush downhill through carved earthen gullies: rain runoff, mountain watersheds, eroded hillsides. Place over sloped terrain and stop when the runoff ends.',
  find: {
    en: [
      'branching water streams in gullies',
      'gully streams',
      'branching streams',
      'water gullies',
      'hillside runoff',
      'tributary rills',
      'eroded drainage channels',
      'braided streams',
      'rainwater gullies',
    ],
    zh: ['沟壑分叉水流', '分叉溪流', '山沟水流', '雨水冲沟', '树枝状水系', '径流支流'],
  },
  events: ['weather.rain', 'weather.storm'],
  elemental: true,
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.24,
  release: 0.56,
  extent: 2.5,
  extentMax: 3.45,
  kind: 'liquid',
  objects: ['gullies'],
  params: {
    reach: { default: 2.0, min: 1.35, max: 2.5, about: 'Half-length of the hillside gully network from headwaters to outflow, in units.' },
    spread: { default: 0.92, min: 0.54, max: 1.2, about: 'How wide the branching side gullies fan out relative to the reach.' },
    branches: { default: 5, min: 2, max: 6, about: 'Number of primary branching gullies splitting off the main stream, a whole number.' },
    streamWidth: { default: 0.24, min: 0.13, max: 0.38, about: 'Width of the main flowing water stream, in units; side branches taper proportionally.' },
    meander: { default: 0.28, min: 0.05, max: 0.5, about: 'How strongly the gullies and water streams curve and snake downhill.' },
    flowSpeed: { default: 2, min: 1, max: 4, about: 'Current pulses running down each stream in a 2 second cycle, a whole number.' },
    bankWidth: { default: 0.24, min: 0.09, max: 0.42, about: 'Extra width of the carved gully walls and eroded earth spurs bordering each stream, in units.' },
    foam: { default: 1, min: 0.25, max: 2.4, about: 'Amount of churning whitewater foam and splash spray at gully forks and steps.' },
  },
  variants: {
    flashFlood: {
      about: 'Raging rainwater torrent: swollen rushing streams, wide eroded gullies and heavy whitewater spray.',
      colors: ['#5ec8ff', '#2b5876', '#d8f6ff'],
      params: { streamWidth: 0.36, bankWidth: 0.38, flowSpeed: 4, foam: 2.2, branches: 6 },
    },
    muddyRunoff: {
      about: 'Silt-heavy hillside runoff: earthy brown channels snaking slowly through broad mud gullies.',
      colors: ['#b68952', '#5b3e1e', '#e8cda2'],
      params: { meander: 0.46, bankWidth: 0.38, flowSpeed: 1, foam: 0.45, spread: 1.1 },
    },
    wetMudSlide: {
      about: 'Thick wet mud slides down the hillside in slow broad masses, with heavy soaked banks and muddy splashes.',
      colors: ['#8a5b33', '#3a2515', '#d8b98a'],
      glow: 0.04,
      speed: 0.55,
      intensity: 1.15,
      params: { reach: 1.92, spread: 1.12, branches: 3, streamWidth: 0.38, bankWidth: 0.42, meander: 0.34, flowSpeed: 1, foam: 0.35 },
      parts: {
        gullies: { colors: ['#6d4526', '#2f1f12', '#8f6139'], size: 1.95 },
        streams: { colors: ['#7b5029', '#432b17', '#c9a068'], size: 1.45 },
        current: { colors: ['#e0c191', '#a97c47', '#f4dfb6'], size: 0.78 },
        foam: { colors: ['#c9a26e', '#8a6138', '#e6ca9b'], size: 0.42 },
        spray: { colors: ['#a97c47', '#6b4726', '#e0c191'], size: 0.72 },
      },
    },
    muddyBankLeak: {
      about: 'Muddy water seeps through an earthen bank and trickles down in two thin rivulets.',
      colors: ['#b47c43', '#89522e', '#d19b5e'],
      glow: 0,
      speed: 0.6,
      params: { reach: 1.48, spread: 1, branches: 2, streamWidth: 0.22, bankWidth: 0.42, meander: 0.45, flowSpeed: 1, foam: 0.25 },
      parts: {
        gullies: { colors: ['#855438', '#513327', '#71452c'], size: 1.85 },
        current: { colors: ['#f4d9ae', '#cda876', '#ffe9c4'], size: 1.15 },
        foam: { colors: ['#efd7ae', '#ba8548', '#d6b384'], size: 0.62 },
        spray: { off: true },
      },
    },
    muddyTributary: {
      about: 'A muddy tributary joins a blue-green stream and carries streaks of silt into the channels below.',
      colors: ['#a36535', '#2499ad', '#d0a266'],
      glow: 0.08,
      params: { reach: 1.74, branches: 6, spread: 0.84, streamWidth: 0.38, meander: 0.25, flowSpeed: 1, foam: 0.55 },
      parts: {
        gullies: { off: true },
        streams: { size: 1.25 },
        current: { colors: ['#55afb1', '#468781', '#e3be83'], size: 1.05 },
        foam: { colors: ['#e1c18f', '#a98153', '#f1d5a8'], size: 0.65 },
        spray: { off: true },
      },
    },
    splitSlopeBeads: {
      about: 'Bright beads fall in a single line and split down opposite sides of a ridge.',
      colors: ['#ffc34f', '#604435', '#ffe9a4'],
      glow: 0.28,
      scale: 1.3,
      speed: 1.35,
      params: { reach: 1.35, spread: 1.2, branches: 2, streamWidth: 0.38, bankWidth: 0.22, meander: 0.08, flowSpeed: 1 },
      parts: {
        gullies: { colors: ['#865433', '#493742', '#735042'], size: 0.82 },
        streams: { off: true },
        current: { colors: ['#fff5b8', '#ffd657', '#ffa633'], size: 1.95 },
        foam: { off: true },
        spray: { off: true },
      },
    },
    springRills: {
      about: 'Delicate clear hillside rills: narrow sparkling trickles splitting through crisp shallow gullies.',
      colors: ['#7be7ff', '#287a9e', '#dffbff'],
      params: { streamWidth: 0.14, bankWidth: 0.11, reach: 1.72, spread: 0.72, foam: 0.65 },
    },
    lavaFissures: {
      about: 'Molten streams branching through dark basalt gullies with bright incandescent currents.',
      colors: ['#ff6a1a', '#7a1c0c', '#ffe27a'],
      glow: 1.35,
      params: { meander: 0.4, streamWidth: 0.28, flowSpeed: 2, foam: 1.4 },
    },
    braidedFoam: {
      about: 'White foam races along narrow turquoise ribbons that split and curl around one another.',
      colors: ['#20aeb8', '#096287', '#9deee4'],
      glow: 0.25,
      intensity: 1.35,
      params: { reach: 1.88, spread: 0.54, branches: 6, streamWidth: 0.33, meander: 0.5, flowSpeed: 3, foam: 1.8 },
      parts: {
        gullies: { off: true },
        current: { colors: ['#ffffff', '#cefaff', '#f6ffff'], size: 1.35 },
        foam: { colors: ['#ffffff', '#befaff', '#edffff'], size: 0.38 },
        spray: { colors: ['#ebffff', '#a2f6ff', '#ffffff'], size: 0.8 },
      },
    },
    sandFan: {
      about: 'Muddy runoff slows and drops a wide fan of settled sand across the gully outlets.',
      colors: ['#b98b53', '#6b4a29', '#efd7a8'],
      glow: 0,
      speed: 0.6,
      params: { reach: 1.86, spread: 1.2, branches: 6, streamWidth: 0.32, bankWidth: 0.42, meander: 0.22, flowSpeed: 1, foam: 0.25 },
      parts: {
        gullies: { colors: ['#e3c48e', '#a47d4a', '#f6e5be'], size: 2.15, offset: [0, -0.2] },
        streams: { colors: ['#946639', '#5f4022', '#c19a64'], size: 1.15 },
        current: { colors: ['#f6e2b8', '#d1aa6e', '#fff3d8'], size: 0.45 },
        foam: { colors: ['#efd8aa', '#bd9560', '#fbf0d2'], size: 0.38 },
        spray: { off: true },
      },
    },
    sandSoak: {
      about: 'Muddy runoff soaks into a sandy hillside, leaving a broad dark damp patch with slow silty streams.',
      colors: ['#a57e52', '#5c4128', '#d6bd92'],
      glow: 0,
      speed: 0.7,
      params: { reach: 1.86, spread: 1.16, branches: 4, streamWidth: 0.34, bankWidth: 0.42, meander: 0.4, flowSpeed: 1, foam: 0.25 },
      parts: {
        gullies: { colors: ['#6b5136', '#3f2f20', '#8a6a45'], size: 1.75 },
        streams: { colors: ['#a57e52', '#7a5936', '#c6a274'], size: 1.25 },
        current: { colors: ['#c9ac80', '#9a7b52', '#e3cca4'], size: 0.6 },
        foam: { colors: ['#d8be92', '#94744c', '#b99a6c'], size: 0.35 },
        spray: { off: true },
      },
    },
  },
  build(fx) {
    buildGullyStreams(fx, false);
  },
  reduced(fx) {
    buildGullyStreams(fx, true);
  },
});
