import { clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { towPost, towRope } from '../../shapes/ambient-ski-rope-tow-line.ts';

type Params =
  | 'span'
  | 'slope'
  | 'sagDepth'
  | 'tensionSheen'
  | 'strandCount'
  | 'ropeThickness'
  | 'snow'
  | 'sparks';

// 5/3 s: exact whole number of frames in toon (25 at 15 fps) and pixel (20 at 12 fps), so loops never stutter.
const PERIOD = 5 / 3;
// Seconds the tow posts and taut rope take to draw in before the standing loop begins.
const OPEN = 0.25;
// Seconds the tow brakes and shuts down after stop().
const RELEASE = 0.6;
// Everything standing is cleanly gone by GONE of RELEASE so flat/pixel themes never leave a ghost.
const GONE = 0.76;
const DOWN = -Math.PI / 2;

/** Closing size scale over release: brief brake-tension kick then swift shrink to zero. */
function brakeShut(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
    const x = clamp01((e - 0.12) / (GONE - 0.12));
    const s = 1.05 * (1 - ease.in(x));
    return flat && s < 0.42 ? 0 : Math.max(0, s);
  };
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const span = fx.p.span;
  const slope = fx.p.slope;
  const sagD = fx.p.sagDepth;
  const sheen = fx.p.tensionSheen;
  const strands = Math.round(fx.p.strandCount);
  const thick = fx.p.ropeThickness;
  const snowRate = fx.p.snow;
  const sparkRate = fx.p.sparks;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const cycles = calm ? 1 : 2;
  const shut = brakeShut(flat);
  // Keep the rope anchored to both pulley posts during release so it never detaches into a floating bar.
  const ropeClose = pix
    ? { alpha: keys([0, 1], [0.42, 1], [0.52, 0]) }
    : { alpha: keys([0, 1], [0.14, 1], [0.58, 0]) };
  const postClose = soft
    ? { size: keys([0, 1], [0.12, 1.04], [0.74, 0.56], [GONE, 0]), alpha: keys([0, 1], [0.16, 1], [0.72, 0]) }
    : { size: shut };
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.39, 1], [0.41, 0]) };
  const introOpen = (u: number): number => 0.28 + 0.72 * ease.outBack(u);
  const ropeDrawIn = (u: number): number => 0.18 + 0.82 * ease.outCubic(u);

  // World endpoints of the diagonal tow rope between anchor posts.
  const xEnd = span * k;
  const yEnd = slope * k;
  const maxSagWorld = 0.52 * sagD * k;

  // Rope quad sized so x = +-0.82 lands exactly on +-xEnd, with generous headroom for slope + sag + bloom.
  const ropeHalfW = xEnd / 0.82;
  const ropeHalfH = Math.max(1.08 * k, (slope + 0.68 * sagD + 0.48) * k);
  const uvSlope = Math.min(0.68, yEnd / Math.max(ropeHalfH, 0.1));
  const uvSag = Math.min(0.45, maxSagWorld / Math.max(ropeHalfH, 0.1));
  const ropeUvW = Math.min(
    0.12,
    (0.082 * thick * (0.9 + 0.04 * strands) * Math.min(1.18, Math.sqrt(chunk))) * k / Math.max(ropeHalfH * 0.72, 0.2),
  );

  // Anchor post quads sized and positioned so their spinning pulley centers sit dead-on (-xEnd, -yEnd) and (+xEnd, +yEnd).
  const lowQuad = 0.78 * thick * k;
  const highQuad = 0.94 * thick * k;
  const lowPos: readonly [number, number] = [-xEnd, -yEnd - 0.24 * lowQuad];
  const highPos: readonly [number, number] = [xEnd, yEnd - 0.24 * highQuad];

  // ---- 1. Braided multi-strand catenary tow rope (intro + standing loop)
  const ropeParams = {
    slope: uvSlope,
    sag: uvSag,
    width: Math.max(ropeUvW, pix ? 0.056 : 0.044),
    strands,
    sheen,
    cycles,
  };
  fx.shape(towRope, {
    name: 'rope',
    loop: false,
    dur: OPEN,
    size: [ropeHalfW, ropeHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.52 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.2, 0)(u)) : 0),
    p: { ...ropeParams, open: ropeDrawIn },
  });
  fx.shape(towRope, {
    name: 'rope',
    at: OPEN,
    size: [ropeHalfW, ropeHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.52 : 0,
    p: { ...ropeParams, open: 1 },
    close: ropeClose,
  });

  if (soft) {
    const breathe = pulse(cycles);
    fx.shape(glow, {
      name: 'rope',
      at: OPEN,
      pos: [0.25 * xEnd, 0.25 * yEnd],
      size: [1.15 * xEnd, (0.65 * slope + 0.55) * k],
      color: 'primary',
      color2: 'core',
      alpha: (u) => 0.12 + 0.14 * Math.min(1.5, sheen) * breathe(u),
      glow: 1,
      p: { power: 1.85 },
      close: { alpha: keys([0, 1], [GONE, 0]) },
    });
  }

  // ---- 2. Lower anchor post & upper spinning drive-sheave post (c0 secondary post, c1 accent wheel, c2 core glint)
  const lowPostParams = { wheelR: 0.34, turns: calm ? 1 : 2, glint: sheen * 0.85 };
  const highPostParams = { wheelR: 0.42, turns: calm ? 1 : 2, glint: sheen * 1.1 };

  for (const [pos, quad, params] of [
    [lowPos, lowQuad, lowPostParams],
    [highPos, highQuad, highPostParams],
  ] as const) {
    fx.shape(towPost, {
      name: 'posts',
      loop: false,
      dur: OPEN,
      pos,
      size: quad,
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: soft ? 0.6 : 0,
      alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.18, 0)(u)) : 0),
      p: { ...params, open: introOpen },
    });
    fx.shape(towPost, {
      name: 'posts',
      at: OPEN,
      pos,
      size: quad,
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: soft ? 0.6 : 0,
      p: { ...params, open: 1 },
      close: postClose,
    });
  }

  // ---- 3. Twin traveling uphill tension-sheen ribbons riding the exact catenary sag curve toward the top sheave
  const sheenDur = PERIOD / cycles;
  const sheenW = (0.056 + 0.042 * sheen) * thick * k * (pix ? 0.85 : Math.min(1.08, Math.sqrt(chunk)));
  for (const offset of [-1, 1] as const) {
    const phaseShift = offset > 0 ? 0 : 0.5;
    const startAt = OPEN + sheenDur * phaseShift;
    fx.ribbon({
      name: 'sheen',
      at: startAt,
      dur: sheenDur,
      segments: 22,
      path: (s, u) => {
        // Sync ribbon phase with the rope's exact load-tightening catenary curve (accounting for phaseShift!).
        const load = 0.5 - 0.5 * Math.cos((u + phaseShift) * TAU);
        const activeSag = maxSagWorld * (1 - 0.68 * load);
        const x = -xEnd + 2 * xEnd * s;
        const yBase = -yEnd + 2 * yEnd * s - 4 * activeSag * s * (1 - s);
        const strandWave =
          offset * (0.026 + 0.014 * sheen) * thick * k * Math.sin(s * strands * Math.PI - u * TAU);
        return [x, yBase + strandWave];
      },
      head: ramp(0.14, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, sheenW * 0.3], [0.22, sheenW], [0.76, sheenW * 0.4], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.7,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.9 : 0,
      close: ribbonClose,
    });
  }

  // ---- 4. Shedding alpine snow crystals & rime frost drifting down off the vibrating tow rope (real gravity!)
  const chunkDiv = 1 / Math.sqrt(chunk);
  if (snowRate >= 1) {
    const sagDrop = -0.26 * maxSagWorld;
    fx.sprites({
      name: 'snow',
      sprite: 'mote',
      rate: snowRate * n,
      life: [PERIOD / 4, PERIOD / 2],
      from: { shape: 'line', from: [-xEnd * 0.88, -yEnd * 0.88 + sagDrop], to: [xEnd * 0.88, yEnd * 0.88 + sagDrop] },
      dir: DOWN,
      spread: 1.3,
      speed: calm ? [0.22 * k, 0.62 * k] : [0.42 * k, 1.08 * k],
      drag: 1.4,
      gravity: (calm ? 1.2 : 2.3) * k,
      size: [0.056 * chunkDiv, 0.102 * chunkDiv],
      sizeOver: pix
        ? keys([0, 0.6], [0.18, 1], [0.74, 0.78], [1, 0])
        : keys([0, 0.4], [0.2, 1], [0.76, 0.78], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.1, 0.36),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
      color: ['core', 'primary', 'secondary'],
      glow: 0.88,
      close: shrinkOut,
    });
  }

  // ---- 5. Upper drive-sheave entry groove friction sparks with real downward gravity + brake stop shower
  if (sparkRate >= 1) {
    const entryPos: readonly [number, number] = [xEnd - 0.2 * thick * k, yEnd - 0.12 * thick * k];
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate * n,
      life: [PERIOD / 4, PERIOD / 2],
      from: { shape: 'ring', r: 0.16 * thick * k, at: entryPos },
      dir: Math.PI * 1.12,
      spread: 1.45,
      speed: calm ? [0.85 * k, 1.65 * k] : [1.35 * k, 2.75 * k],
      drag: 2.6,
      gravity: (calm ? 3.2 : 5.8) * k,
      size: [0.036 * chunkDiv, 0.064 * chunkDiv],
      aspect: [2.0, 3.1],
      sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.72, 0.72], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });

    // Brake-halt spark shower off the upper drive sheave when stop() cuts the tow motor.
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(sparkRate * 0.65 * n)),
      emit: 0.06,
      life: [0.18, 0.32],
      from: { shape: 'ring', r: 0.18 * thick * k, at: entryPos },
      dir: Math.PI * 1.15,
      spread: 1.8,
      speed: calm ? [1.1 * k, 2.1 * k] : [2.0 * k, 3.8 * k],
      drag: 3.0,
      gravity: (calm ? 3.4 : 6.2) * k,
      size: [0.042 * chunkDiv, 0.072 * chunkDiv],
      aspect: [2.1, 3.3],
      sizeOver: keys([0, 0.65], [0.18, 1], [0.74, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Upper drive-sheave lamp light, gentle hum audio, and brake stop cue
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [xEnd, yEnd],
    color: 'accent',
    radius: (2.2 + span) * k,
    intensity: (u) => 0.7 + 0.32 * Math.min(1.5, sheen) * (0.5 - 0.5 * Math.cos(u * TAU * cycles)),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN * 1.2,
    pos: [xEnd, yEnd],
    color: 'primary',
    radius: (2.2 + span) * k,
    intensity: keys([0, 0.2], [0.55, 1.1], [1, 0]),
  });

  fx.feel(calm ? { at: 0.04, hitstop: 15 } : { at: 0.04, shake: 0.06, zoom: 0.012 });
  fx.sound('charge', { loop: true, volume: 0.32, pitch: 0.85 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.ski-rope-tow-line',
  title: 'Ski Rope Tow Line',
  category: 'ambient',
  kind: 'cord',
  objects: ['rope', 'posts'],
  source: 'ski-rope-tow-line/ski-rope-tow-strand-tension',
  use: 'Braided ski rope tow stretched uphill between steel anchor posts and spinning pulley sheaves, tightening from its catenary sag under load as a tension sheen travels up the strands and frost sheds into the snow.',
  find: {
    en: [
      'ski rope tow',
      'rope tow',
      'ski lift',
      'taut cable',
      'catenary rope',
      'pulley sheave',
      'alpine tow',
      'strand tension',
      'winter slope',
    ],
    zh: ['滑雪拖牵', '拖牵绳索', '悬链绳索', '滑轮组', '雪坡缆绳', '绳股张力'],
  },
  events: ['weather.snow', 'slide'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.6,
  // At span 2.4 + slope 1.25 + ropeThickness 1.5 the anchor posts, drive sheave and brake sparks reach ~4.0 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    span: {
      default: 1.65,
      min: 0.95,
      max: 2.4,
      about: 'Half-length of the ski rope tow span between its lower and upper anchor posts, in units.',
    },
    slope: {
      default: 0.72,
      min: 0.25,
      max: 1.25,
      about: 'Vertical climb of the tow line from the lower anchor post to the upper drive sheave, in units.',
    },
    sagDepth: {
      default: 0.68,
      min: 0.15,
      max: 1.3,
      about: 'How deeply the tow rope sags in a catenary curve between posts before pulling taut under load.',
    },
    tensionSheen: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Brightness and ribbon width of the traveling tension sheen gliding uphill along the taut strands.',
    },
    strandCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of twisted fibre strands braided along the moving tow rope; rounded to a whole number.',
    },
    ropeThickness: {
      default: 0.95,
      min: 0.55,
      max: 1.5,
      about: 'Thickness of the braided tow rope and scale of its spinning anchor sheaves.',
    },
    snow: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Alpine snow crystals and rime frost shedding off the vibrating rope per second; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Grip-clamp and drive-sheave metallic sparks per second; 0 for none.',
    },
  },
  variants: {
    frayingReel: {
      about: 'A spinning reel sheds wisps of loose hemp fiber as it pulls in braided rope.',
      colors: ['#b27b43', '#523522', '#c59058', '#e7be89'],
      scale: 1.24,
      speed: 1.15,
      density: 1.45,
      glow: 0,
      params: {
        span: 1.06, slope: 0.41, sagDepth: 0.19, strandCount: 5,
        ropeThickness: 1.28, tensionSheen: 0.25, snow: 0, sparks: 26,
      },
      parts: {
        sheen: { off: true }, light: { off: true },
        sparks: { size: 1.22, stretch: [1.95, 0.67] },
      },
    },
    cargoCable: {
      about: 'A braided steel cargo cable pulls taut under load as a glint runs along the strands.',
      colors: ['#909da8', '#30363d', '#cbd4db', '#f7fdff'],
      speed: 0.84,
      glow: 0.08,
      params: {
        span: 2.25, slope: 0.27, sagDepth: 1.15, strandCount: 6,
        ropeThickness: 1.45, tensionSheen: 0.52, snow: 0, sparks: 0,
      },
      parts: { rope: { off: false }, posts: { off: true }, light: { off: true } },
    },
    vibratingRope: {
      about: 'A stretched hemp rope quivers rapidly between two fixed ends under tension.',
      colors: ['#c08a52', '#59301c', '#eeb36c', '#fff0ce'],
      speed: 3.1,
      glow: 0.2,
      params: { span: 2.25, slope: 0.25, sagDepth: 0.55, strandCount: 4, tensionSheen: 0.25, snow: 0, sparks: 0 },
      parts: { rope: { off: false }, posts: { off: true }, light: { off: true }, sheen: { off: true } },
    },
    warmLights: {
      about: 'A row of amber and golden lights drifts down and flickers out.',
      colors: ['#ff9a2d', '#ff511b', '#ffbf50', '#fff5b2'],
      speed: 0.74,
      glow: 1.45,
      params: { span: 2.28, slope: 0.25, sagDepth: 0.15, snow: 32, sparks: 0 },
      parts: {
        posts: { off: true },
        light: { off: true },
        rope: { off: true },
        sheen: { off: true },
        snow: { size: 3.8, stretch: [1, 0.68] },
      },
    },
    dawnFrost: {
      about: 'Quiet dawn frost tow: warm rose-gold sunrise sheen gliding over icy blue-silver strands with gentle sag and no sparks.',
      colors: ['#8fd4ff', '#2c4a73', '#ff9b7a', '#fff7f0'],
      speed: 0.82,
      params: { sagDepth: 1.05, tensionSheen: 1.45, snow: 28 },
      parts: { sparks: { off: true } },
    },
    steepHaul: {
      about: 'Heavy steep-slope haul: taut six-strand amber-steel cable climbing sharply at high speed with intense drive-sheave sparks.',
      colors: ['#ffaa33', '#4d3018', '#ff5733', '#fffbe6'],
      speed: 1.28,
      params: { slope: 1.18, sagDepth: 0.22, strandCount: 6, tensionSheen: 1.6, sparks: 26, snow: 10 },
    },
    nightLamp: {
      about: 'Night-skiing floodlit tow: deep cobalt stanchions, glowing cyan pulley sheaves and shimmering snow crystals drifting through the lamp cone.',
      colors: ['#3be0ff', '#272a73', '#b85cff', '#f0fdff'],
      params: { span: 1.95, ropeThickness: 1.25, tensionSheen: 1.35, snow: 32, sparks: 12 },
    },
    bunnyHill: {
      about: 'A short beginner-hill rope tow: compact low-incline span with chunky three-strand braid, soft sag and light snow.',
      scale: 0.78,
      speed: 0.88,
      params: { span: 1.1, slope: 0.35, strandCount: 3, sagDepth: 0.85, snow: 8, sparks: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
