import { clamp01, defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { gutSpool, luteNeck } from '../../shapes/ambient-lute-fret-binding.ts';

type Params =
  | 'spoolSpeed'
  | 'threadGloss'
  | 'coilTightness'
  | 'runLength'
  | 'curlLift'
  | 'threadWidth'
  | 'benchDust';

const DURATION = 1.8;

/** Shared builder for both normal and reduced-motion plays so the two stay aligned. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { spoolSpeed, threadGloss, coilTightness, runLength, curlLift, threadWidth, benchDust } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const k = Math.sqrt(fx.intensity);

  // Spatial layout around the origin: spool on the left, tapered lute neck across the lower-right bench.
  const runNorm = clamp01((runLength - 1.65) / 1.5);
  const spoolSize = lerp(0.52, 0.64, runNorm) * Math.min(1.14, Math.max(0.88, k));
  const spoolX = -runLength * 0.48;
  const spoolY = 0.08;
  const neckLeft = spoolX + spoolSize * 0.82;
  const neckRight = runLength * 0.56;
  const neckCenterX = (neckLeft + neckRight) * 0.5;
  const neckHalfLen = Math.max(0.56, (neckRight - neckLeft) * 0.5 + 0.14);
  const neckY = -0.38;
  const neckHalfH = 0.26;

  // Timing beats driven by spoolSpeed: faster spool pays out earlier and settles sooner.
  // Held cleanly inside the ribbon's life so every take shows payout, curl and settle.
  const speedNorm = clamp01((spoolSpeed - 0.55) / (1.8 - 0.55));
  const payoutEnd = lerp(0.54, 0.28, speedNorm);
  const settleStart = lerp(0.54, 0.34, speedNorm);
  const settleEnd = lerp(0.78, 0.56, speedNorm);
  const ribbonAt = 0.04;
  const ribbonDur = 1.56;
  const settleSec = ribbonAt + settleEnd * ribbonDur;

  // How much gut remains on the spool at layer time u (0..1 of spool dur 1.58 s).
  const spoolDur = 1.58;
  const woundCurve = (u: number): number => {
    const t = clamp01((u - 0.03) / Math.max(0.18, payoutEnd * 0.95));
    return lerp(1, 0.42, ease.outCubic(t));
  };
  const spinRevs = (calm ? 0.65 : 2.5) * spoolSpeed * TAU;
  const spoolSpin = (u: number): number => {
    const t = clamp01(u / Math.max(0.30, settleStart + 0.12));
    return -spinRevs * ease.outCubic(t);
  };
  const openClose = (enterEnd: number, exitStart: number, exitEnd: number) => (u: number): number => {
    if (u < enterEnd) return ease.outBack(clamp01(u / enterEnd));
    if (u > exitStart) {
      const c = 1 - ease.in(clamp01((u - exitStart) / Math.max(1e-4, exitEnd - exitStart)));
      return flat && c < 0.16 ? 0 : c;
    }
    return 1;
  };

  // 1. The pale lute neck resting along the bench, lighting up along its groove as the thread settles flat.
  const neckDur = spoolDur;
  const neckLit = (u: number): number => {
    const t = (u * neckDur - (ribbonAt + settleStart * ribbonDur)) / Math.max(0.12, (settleEnd - settleStart) * ribbonDur);
    return ease.outCubic(clamp01(t));
  };
  fx.shape(luteNeck, {
    name: 'neck',
    at: 0,
    dur: neckDur,
    pos: [neckCenterX, neckY],
    size: [neckHalfLen, neckHalfH],
    color: own('neck') ? 'primary' : 'secondary',
    color2: 'accent',
    color3: own('neck') ? 'secondary' : 'primary',
    alpha: flat ? 1 : fade(0.04, 0.16),
    glow: soft ? 0.48 : 0,
    p: {
      len: 0.92,
      taper: 0.24,
      frets: Math.round(lerp(5, 9, runNorm)),
      lit: neckLit,
      open: openClose(0.06, 0.83, 0.95),
    },
  });

  // 2. The wooden spool of sheep gut turning on its peg on the left side of the bench.
  fx.shape(gutSpool, {
    name: 'spool',
    at: 0,
    dur: spoolDur,
    pos: [spoolX, spoolY],
    size: spoolSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.04, 0.16),
    glow: soft ? 0.58 : 0,
    p: {
      wound: woundCurve,
      spin: spoolSpin,
      coils: lerp(4, 9.5, clamp01((coilTightness - 0.35) / 1.65)),
      gloss: threadGloss,
      open: openClose(0.06, 0.83, 0.95),
    },
  });

  // Gentle bench lamp light anchored on the spool & work zone (part of 'spool').
  fx.light({
    name: 'spool',
    at: 0.02,
    dur: 1.5,
    pos: [spoolX + 0.35, spoolY + 0.25],
    color: 'primary',
    intensity: keys([0, 0], [0.12, 0.8 * Math.min(1.4, threadGloss)], [0.75, 0.55], [1, 0]),
    radius: 2.8,
  });

  // 3. The unwinding sheep-gut ribbon: leaves the spool tangent cleanly (no V-kink), lifts in a sculptural
  // loose curl above the bench, and then unrolls to lie flat along the lute neck in a neat straight line.
  const threadHead = (u: number): number => ease.outCubic(clamp01(u / payoutEnd));
  const threadTail = (u: number): number => {
    // Keep the thread anchored to the spool through descent, then pull the lead snug onto the neck and clear cleanly.
    const snug = ease.inOut(clamp01((u - (settleStart + 0.05)) / Math.max(0.08, settleEnd - settleStart))) * 0.20;
    const clear = ease.in(clamp01((u - 0.81) / 0.14)) * 0.80;
    return clamp01(snug + clear);
  };

  // Parametric path shared by both the gut thread body and its specular gloss ribbon.
  const threadPoint = (s: number, u: number, glossOffset: number): readonly [number, number] => {
    const spoolU = clamp01((ribbonAt + u * ribbonDur) / spoolDur);
    const curGutR = lerp(0.42, 0.78, woundCurve(spoolU)) * spoolSize;
    const exitX = spoolX + curGutR * 0.28;
    const exitY = spoolY + curGutR * 0.82;
    const seatStartX = neckLeft + 0.04;
    const seatEndX = neckRight - 0.04;

    // Curl envelope: swells as the thread runs out, holds in an airy curl, then relaxes flat onto the neck.
    const rise = ease.outCubic(clamp01(u / Math.max(0.12, payoutEnd * 0.60)));
    const relax = 1 - ease.inOut(clamp01((u - settleStart) / Math.max(0.10, settleEnd - settleStart)));
    const curlEnv = rise * relax * (calm ? 0.36 : 1.0);

    // Settled path: smooth lead from spool tangent onto the left of the neck, then dead-flat along the neck.
    const knee = 0.20;
    let sx: number;
    let sy: number;
    if (s < knee) {
      const t = s / knee;
      sx = lerp(exitX, seatStartX, t);
      sy = lerp(exitY, neckY, ease.inOut(t));
    } else {
      const t = (s - knee) / (1 - knee);
      sx = lerp(seatStartX, seatEndX, t);
      sy = neckY;
    }

    // Lifted path (when curlEnv = 1): flows directly and tangentially out from the top-right of the spool,
    // arching gracefully above the bench with zero kink, and carrying a real curling loop!
    const lxBase = lerp(exitX, seatEndX, s);
    const lyBase = lerp(exitY, neckY + 0.14, ease.inOut(s));
    const arch = Math.sin(clamp01(s) * Math.PI);
    const loopWin = Math.sin(clamp01((s - 0.12) / 0.84) * Math.PI);

    // Parametric helical curl: at low coilTightness an open graceful wave; at default a clear sculptural
    // pigtail curl; at max coilTightness a tight double-loop spring coil.
    const turns = 0.78 + 1.18 * coilTightness;
    const travel = calm ? 0.7 : 3.1 * spoolSpeed;
    const phase = (s - 0.14) * turns * TAU - u * travel;
    const loopR = (0.16 + 0.24 * curlLift) * (0.44 + 0.44 * coilTightness) * loopWin;
    const lx = lxBase - Math.sin(phase) * loopR * 0.96;
    const ly = lyBase + curlLift * 0.80 * arch + (1 - Math.cos(phase)) * loopR * 0.56;

    // Blend smoothly between lifted curl and neat flat settled line.
    const bx = lerp(sx, lx, curlEnv);
    const by = lerp(sy, ly, curlEnv);

    // Brief crisp taut vibration right as the gut clicks flat onto the neck.
    const afterSettle = clamp01((u - settleEnd) / 0.13);
    const twang = calm ? 0 : Math.sin(afterSettle * TAU * 1.5) * (1 - afterSettle) * arch * 0.032;

    return [bx, by + twang + glossOffset];
  };

  // Main gut thread width: holds steady across payout and settle, then thins to 0 cleanly before the end.
  const baseW = threadWidth * (pixel ? 1.18 : 1.0);
  const gutWidth = keys([0, baseW * 0.88], [0.10, baseW], [0.80, baseW * 0.96], [0.94, 0]);
  const gutColor: Role | readonly Role[] = soft ? ['secondary', 'primary', 'primary'] : 'primary';

  // Flat/light backdrop under-line so a bright thread stays crisp when un-inked (pixel over light).
  if (!soft && fx.look.outline <= 0 && fx.look.backdrop === 'light') {
    fx.ribbon({
      name: 'gutThread',
      at: ribbonAt,
      dur: ribbonDur,
      path: (s, u) => threadPoint(s, u, 0),
      head: threadHead,
      tail: threadTail,
      width: (u) => gutWidth(u) + (gutWidth(u) > 0.005 ? 0.048 : 0),
      taper: (s) => 0.72 + 0.28 * Math.sin(s * Math.PI),
      color: 'secondary',
      alpha: 1,
      glow: 0,
      segments: 56,
    });
  }

  fx.ribbon({
    name: 'gutThread',
    at: ribbonAt,
    dur: ribbonDur,
    path: (s, u) => threadPoint(s, u, 0),
    head: threadHead,
    tail: threadTail,
    width: gutWidth,
    taper: (s) => 0.70 + 0.30 * Math.sin(s * Math.PI),
    color: gutColor,
    alpha: flat ? 1 : fall(0.84),
    glow: soft ? 0.58 : 0,
    segments: 56,
  });

  // 4. Lamp-lit specular gloss riding the upper crest of the gut thread + crisp settle glints.
  const glossW = baseW * clamp01(0.30 + 0.36 * threadGloss);
  const glossWidthCurve = keys([0, glossW * 0.65], [0.12, glossW], [0.78, glossW * 0.95], [0.91, 0]);
  const glossRoles: readonly Role[] = own('threadGloss')
    ? ['secondary', 'primary', 'primary']
    : fx.look.backdrop === 'light'
      ? ['accent', 'accent', 'core']
      : ['accent', 'core', 'accent'];

  fx.ribbon({
    name: 'threadGloss',
    at: ribbonAt + 0.02,
    dur: ribbonDur - 0.04,
    path: (s, u) => threadPoint(s, u, baseW * 0.20),
    head: threadHead,
    tail: threadTail,
    width: glossWidthCurve,
    taper: (s) => 0.48 + 0.52 * Math.sin(s * Math.PI),
    color: glossRoles,
    alpha: flat ? 1 : keys([0, 0.45], [0.12, Math.min(1, 0.60 + 0.32 * threadGloss)], [0.80, 0.88], [0.94, 0]),
    glow: soft ? Math.min(1, 0.55 + 0.35 * threadGloss) : 0,
    segments: 56,
  });

  // Crisp specular glints twinkling gently upward when the glossy gut snaps taut along the neck.
  const glintCount = Math.max(4, Math.round((4 + 5 * threadGloss) * fx.intensity));
  const glintSize = (0.085 + 0.055 * threadGloss) * (pixel ? 0.74 : 1);
  fx.sprites({
    name: 'threadGloss',
    sprite: 'flare',
    at: Math.max(0.16, settleSec - 0.14),
    emit: 0.24,
    count: glintCount,
    life: [0.24, 0.44],
    from: { shape: 'line', from: [neckLeft + 0.08, neckY + 0.05], to: [neckRight - 0.08, neckY + 0.05] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: calm ? [0.14, 0.36] : [0.32, 0.95],
    drag: 2.6,
    gravity: -1.25,
    size: [glintSize * 0.75, glintSize * 1.35],
    sizeOver: flat ? keys([0, 0.3], [0.26, 1], [0.70, 0.52], [0.72, 0]) : keys([0, 0.2], [0.28, 1], [1, 0]),
    rot: pixel ? 0 : [0, 1.5],
    spin: pixel || calm ? 0 : [-2.0, 2.0],
    color: own('threadGloss') ? ['primary', 'secondary'] : ['core', 'accent'],
    alphaOver: flat ? fade(0, 0) : fade(0.08, 0.35),
    glow: soft ? 0.92 : 0,
  });

  // 5. Fine pale rosin and gut flecks shaken loose onto the bench with real downward gravity.
  if (benchDust >= 1) {
    const dustTotal = benchDust * fx.intensity;
    const dustSize = flat ? ([0.062, 0.098] as const) : ([0.068, 0.115] as const);
    const dustLife: readonly [number, number] = [0.42, 0.74];
    const dustSizeOver = flat
      ? keys([0, 0.35], [0.18, 1], [0.70, 0.55], [0.72, 0])
      : keys([0, 0.35], [0.2, 1], [0.74, 0.78], [1, 0]);
    const dustAlphaOver = flat ? fade(0, 0) : fade(0.08, 0.32);

    // Flecks shed from the turning spool as the gut unwinds.
    fx.sprites({
      name: 'benchDust',
      sprite: 'mote',
      at: 0.06,
      emit: Math.max(0.28, payoutEnd * ribbonDur * 0.88),
      count: dustTotal * 0.55,
      life: dustLife,
      from: { shape: 'ring', r: spoolSize * 0.66, at: [spoolX, spoolY] },
      dir: -0.25,
      spread: 2.1,
      speed: calm ? [0.28, 0.7] : [0.55 * spoolSpeed, 1.45 * spoolSpeed],
      drag: 1.7,
      gravity: 3.1,
      size: dustSize,
      sizeOver: dustSizeOver,
      color: ['primary', 'secondary'],
      alphaOver: dustAlphaOver,
      glow: soft ? 0.65 : 0,
    });

    // Bright accent dust puffing gently off the curl and neck as the thread lays down flat.
    fx.sprites({
      name: 'benchDust',
      sprite: 'mote',
      at: Math.max(0.20, ribbonAt + settleStart * ribbonDur),
      emit: 0.28,
      count: dustTotal * 0.45,
      life: [0.34, 0.62],
      from: { shape: 'line', from: [neckLeft + 0.04, neckY + 0.16], to: [neckRight - 0.08, neckY + 0.24] },
      dir: Math.PI * 0.5,
      spread: 2.2,
      speed: calm ? [0.22, 0.55] : [0.45, 1.2],
      drag: 1.8,
      gravity: 3.2,
      size: dustSize,
      sizeOver: dustSizeOver,
      color: ['accent', 'secondary'],
      alphaOver: dustAlphaOver,
      glow: soft ? 0.72 : 0,
    });
  }

  // Tactile workshop audio and subtle settle cue.
  fx.sound('sweep', { at: 0.05, pitch: 0.92 + 0.18 * spoolSpeed, volume: 0.42 });
  fx.sound('sparkle', { at: Math.min(DURATION - 0.35, settleSec), pitch: 1.12, volume: 0.36 });
  fx.feel({ at: Math.min(DURATION - 0.35, settleSec), shake: 0.03, zoom: 0.014 });
}

export default defineEffect({
  id: 'ambient.lute-fret-binding',
  title: 'Lute Fret Binding',
  category: 'ambient',
  kind: 'cord',
  objects: ['neck', 'spool'],
  use: 'Play at a luthier bench or craft station as a spool of pale sheep gut unwinds in a loose curl and settles flat along the lute neck.',
  find: {
    en: ['lute fret binding', 'gut spool unwind', 'luthier craft', 'thread coil', 'string winding', 'workshop bench'],
    zh: ['鲁特琴品丝绑扎', '羊肠线卷轴', '制琴工艺', '琴颈缠线'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.65,
  source: 'lute-fret-binding/pale-gut-spool-unwind',
  params: {
    spoolSpeed: { default: 1.0, min: 0.55, max: 1.8, about: 'How fast the gut spool turns and feeds thread across the bench; higher values unwind and settle sooner.' },
    threadGloss: { default: 1.0, min: 0.25, max: 2.0, about: 'Strength and width of the lamp-lit sheen running along the pale gut thread and spool coils.' },
    coilTightness: { default: 1.0, min: 0.35, max: 2.0, about: 'How tightly the unwinding gut curls in the air and winds on the spool: 0.35 open arch, 2.0 springy coil.' },
    runLength: { default: 2.25, min: 1.65, max: 3.15, about: 'How far across the bench and along the lute neck the gut thread runs out, in units.' },
    curlLift: { default: 0.72, min: 0.25, max: 1.35, about: 'How high the loose gut curl lifts above the bench before lying flat on the neck, in units.' },
    threadWidth: { default: 0.135, min: 0.085, max: 0.24, about: 'Thickness of the unwound sheep-gut thread along the bench, in units.' },
    benchDust: { default: 12, min: 0, max: 28, about: 'How many fine pale rosin and gut flecks shake loose onto the bench as the spool turns; 0 for none.' },
  },
  variants: {
    gilded: {
      about: 'Warm amber-waxed gut with bright lamp sheen, brisk spool turn and rich bench motes, for fine masterwork crafting.',
      colors: ['#f5c96b', '#8f5222', '#fff0b3', '#ffffff'],
      params: { threadGloss: 1.8, spoolSpeed: 1.35, benchDust: 20 },
    },
    taut: {
      about: 'A brisk, low, clean run along a long lute neck with minimal curl and no bench dust, for crisp rigging cues.',
      speed: 1.3,
      params: { coilTightness: 0.4, curlLift: 0.28, runLength: 2.85, threadWidth: 0.095, benchDust: 0 },
      parts: { benchDust: { off: true } },
    },
    moonlit: {
      about: 'Cool silver-blue gut unwinding slowly in a high springy curl with soft glow and no wooden neck beneath.',
      colors: ['#9cd8ff', '#3a5fa8', '#e6f6ff'],
      speed: 0.75,
      glow: 1.4,
      params: { coilTightness: 1.85, curlLift: 1.2, threadGloss: 1.6, spoolSpeed: 0.7 },
      parts: { neck: { off: true } },
    },
    rawGut: {
      about: 'Thick, matte crimson-dyed bass gut with a heavy coil, subdued gloss and compact run across the bench.',
      colors: ['#d97b59', '#6e3226', '#f2c49b'],
      scale: 0.92,
      params: { threadWidth: 0.22, threadGloss: 0.35, coilTightness: 1.65, runLength: 1.70, benchDust: 18 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
