import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { microlightMeadow, microlightWheels } from '../../shapes/nature-microlight-trike-field.ts';

type Params =
  | 'grassSpray'
  | 'rollSpeed'
  | 'wheelWidth'
  | 'stripLength'
  | 'grassHeight'
  | 'liftHeight'
  | 'reboundSpeed'
  | 'dustCount';

/** Shared builder for full and reduced-motion versions so both tell the same meadow take-off story. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { grassSpray, rollSpeed, wheelWidth, stripLength, grassHeight, liftHeight, reboundSpeed, dustCount } = fx.p;
  const dur = fx.duration;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = !flat;
  const k = Math.sqrt(fx.intensity);

  // Timeline: faster rollSpeed lifts off earlier along the strip, leaving a generous spring-back climb phase!
  const liftFrac = clamp01(0.57 - 0.14 * ((rollSpeed - 0.5) / 1.3));
  const liftAt = dur * liftFrac;
  const exitAt = dur * 0.78;

  // Clean entry from frame 0, then shrinks/fades smoothly to exact 0 by u = 0.87 for zero end pop in all themes.
  const sceneScale = keys([0, 0.94], [0.05, 1], [exitAt / dur, 1], [0.87, 0]);
  const sceneAlpha = soft ? keys([0, 0.88], [0.05, 1], [exitAt / dur, 1], [0.86, 0]) : 1;

  // Horizontal roll trajectory: accelerates cleanly across the hay strip, then climbs past liftoff.
  const xStart = -stripLength * 0.44;
  const xLift = stripLength * 0.14;
  const xEnd = stripLength * 0.46;
  const wheelXOf = (u: number): number => {
    if (u <= liftFrac) {
      const s = u / Math.max(1e-4, liftFrac);
      return lerp(xStart, xLift, ease.inOut(s) * 0.45 + s * s * 0.55);
    }
    const s = clamp01((u - liftFrac) / Math.max(1e-4, 0.87 - liftFrac));
    return lerp(xLift, xEnd, ease.out(s));
  };

  // Vertical tyre contact height on the meadow (-0.22) -> smooth climb into the air after liftFrac.
  const groundY = -0.22;
  const wheelYOf = (u: number): number => {
    if (u <= liftFrac) {
      const bounce = calm ? 0 : Math.sin(u * 38) * 0.018 * (1 - u / liftFrac);
      return groundY + bounce;
    }
    const s = clamp01((u - liftFrac) / Math.max(1e-4, 0.86 - liftFrac));
    return groundY + liftHeight * ease.inOut(s);
  };

  // Where the tyres last pressed the grass (clamps at xLift once airborne).
  const pressXOf = (u: number): number => wheelXOf(Math.min(u, liftFrac));
  const contactOf = (u: number): number => (u < liftFrac ? 1 : clamp01(1 - (u - liftFrac) / 0.05));
  const reboundOf = (u: number): number => (u <= liftFrac ? 0 : (u - liftFrac) * dur * reboundSpeed * (calm ? 0.65 : 1.15));

  // 1. Flat hay meadow strip with lush grass blades (`primary`) over meadow soil bank (`secondary`) and sunlit tips (`core`).
  const meadowW = stripLength * 0.56 + 0.55;
  const meadowH = 1.05 + 0.36 * grassHeight;
  fx.shape(microlightMeadow, {
    name: 'meadow',
    size: [(u) => meadowW * sceneScale(u), (u) => meadowH * sceneScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: sceneAlpha,
    glow: 0,
    p: {
      halfW: meadowW,
      halfH: meadowH,
      span: stripLength,
      wheelX: pressXOf,
      contact: contactOf,
      rebound: reboundOf,
      grassH: grassHeight,
      trackW: wheelWidth,
      solid: flat ? 1 : 0,
    },
  });

  // 2. Twin flattened grass-fan wake ribbons along the two parallel tyre tracks in `accent`, closing cleanly as stems rebound.
  const trackOff = 0.16 * wheelWidth;
  for (let tIdx = 0; tIdx < 2; tIdx += 1) {
    const yTrack = -0.44 + (tIdx === 0 ? -trackOff : trackOff);
    fx.ribbon({
      name: 'ruts',
      path: (s, u) => {
        const curX = pressXOf(u);
        const x = lerp(xStart - 0.12, curX, s);
        return [x, yTrack];
      },
      width: (u) => {
        const sc = sceneScale(u);
        if (sc <= 0.001 || u < 0.02) return 0;
        const grow = clamp01(u / 0.12);
        const rb = clamp01(reboundOf(u) * 1.15);
        const keep = 1 - ease.out(rb);
        return 0.24 * wheelWidth * grow * keep * sc;
      },
      taper: (s) => Math.sin(s * Math.PI * 0.92) ** 0.65,
      color: ['accent', 'accent', 'core'],
      alpha: (u) => {
        const sc = sceneScale(u);
        const rb = clamp01(reboundOf(u) * 1.15);
        const keep = 1 - ease.out(rb);
        if (sc <= 0.001 || keep <= 0.01) return 0;
        return soft ? 0.88 * keep * (typeof sceneAlpha === 'number' ? sceneAlpha : sceneAlpha(u)) : 1;
      },
      glow: soft ? 0.45 : 0,
      segments: 18,
    });
  }

  // 3. Twin small microlight trike wheels on a tubular V-strut, rolling across the hay then lifting off!
  const wheelQuad = 0.74 + 0.13 * wheelWidth;
  fx.shape(microlightWheels, {
    name: 'wheels',
    pos: (u) => [wheelXOf(u), wheelYOf(u) + 0.08],
    size: (u) => wheelQuad * sceneScale(u),
    rot: (u) => {
      if (u <= liftFrac) return 0;
      const s = clamp01((u - liftFrac) / Math.max(1e-4, 0.84 - liftFrac));
      return (calm ? 0.08 : 0.24) * ease.outCubic(s);
    },
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: sceneAlpha,
    glow: soft ? 0.16 : 0,
    p: {
      spin: (u) => {
        const dist = wheelXOf(u) - xStart;
        return -(dist * (calm ? 1.5 : 3.8) * rollSpeed);
      },
      tyreW: wheelWidth,
      solid: flat ? 1 : 0,
    },
  });

  // 4. Take-off air-lift slipstream arc sweeping beneath the climbing tyres right as they leave the meadow!
  const arcStart = Math.max(0.15, liftAt - 0.08);
  const arcDur = Math.max(0.35, dur * 0.85 - arcStart);
  fx.ribbon({
    name: 'liftArc',
    at: arcStart,
    dur: arcDur,
    path: (s, u) => {
      const uEff = (arcStart + u * arcDur) / dur;
      const x = lerp(xLift - 0.5, wheelXOf(Math.min(0.86, uEff)), s);
      const climb = ease.inOut(s) * (wheelYOf(Math.min(0.86, uEff)) - groundY);
      const swirl = (calm ? 0.03 : 0.09) * Math.sin(s * 6.5 - u * 4.0);
      return [x, groundY - 0.12 + climb + swirl];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.50)),
    tail: (u) => ease.inOut(clamp01((u - 0.20) / 0.74)),
    width: (u) => 0.17 * (0.7 + 0.3 * wheelWidth) * keys([0, 0], [0.15, 1], [0.7, 0.85], [0.95, 0])(u),
    taper: (s) => Math.sin(s * Math.PI) ** 0.75,
    color: ['accent', 'core', 'accent'],
    alpha: (u) => (soft ? 0.92 * keys([0, 0], [0.15, 1], [0.72, 0.82], [0.95, 0])(u) : keys([0, 1], [0.90, 1], [0.96, 0])(u)),
    glow: soft ? 0.82 : 0,
    segments: 20,
  });

  // 5. Grass-blade spray kicked up in a shallow fan behind the rolling tyres (2 staggered halves tracking the roll!).
  const sprayTotal = Math.round(grassSpray * k);
  const xMid = lerp(xStart, xLift, 0.45);
  const halfEmit = Math.max(0.14, (liftAt - 0.10) * 0.48);
  const sprayDur = Math.max(0.45, dur * 0.85 - 0.06);
  const sprayA = Math.round(sprayTotal * 0.5);
  const sprayB = sprayTotal - sprayA;
  fx.sprites({
    name: 'grassSpray',
    at: 0.06,
    dur: sprayDur,
    sprite: 'shard',
    count: sprayA,
    emit: halfEmit,
    life: [0.28, 0.46],
    from: { shape: 'line', from: [xStart, -0.44], to: [xMid, -0.44] },
    dir: 2.35,
    spread: 1.05,
    speed: [1.15 * rollSpeed, 2.35 * rollSpeed],
    drag: 2.2,
    gravity: 4.8,
    size: [0.075 * (pixel ? 0.85 : 1), 0.125 * (pixel ? 0.85 : 1)],
    aspect: pixel ? [1, 1.4] : [1.8, 3.0],
    spin: calm || pixel ? 0 : [-8, 8],
    sizeOver: fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.45) }),
    color: ['primary', 'accent'],
    glow: soft ? 0.55 : 0,
  });
  if (sprayB > 0) {
    fx.sprites({
      name: 'grassSpray',
      at: 0.06 + halfEmit * 0.92,
      dur: Math.max(0.35, dur * 0.86 - (0.06 + halfEmit * 0.92)),
      sprite: 'spark',
      count: sprayB,
      emit: halfEmit,
      life: [0.26, 0.44],
      from: { shape: 'line', from: [xMid, -0.40], to: [xLift, -0.40] },
      dir: 2.48,
      spread: 1.2,
      speed: [1.05 * rollSpeed, 2.2 * rollSpeed],
      drag: 2.3,
      gravity: 4.5,
      size: [0.068 * (pixel ? 0.85 : 1), 0.11 * (pixel ? 0.85 : 1)],
      aspect: pixel ? [1, 1.3] : [2.0, 3.2],
      sizeOver: fall(0.35),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'accent'],
      glow: soft ? 0.72 : 0,
    });
  }

  // 6. Dry hay pollen & topsoil dust specks lifted by the rolling tyres and liftoff rush, settling under real gravity.
  const dustTotal = Math.round(dustCount * k);
  fx.sprites({
    name: 'dust',
    at: 0.10,
    dur: Math.max(0.45, dur * 0.85 - 0.10),
    sprite: 'puff',
    count: dustTotal,
    emit: Math.max(0.20, liftAt - 0.10),
    life: [0.34, 0.52],
    from: { shape: 'line', from: [xStart, -0.44], to: [xLift, -0.42] },
    dir: 2.65,
    spread: 0.85,
    speed: [0.75 * rollSpeed, 1.55 * rollSpeed],
    drag: 2.0,
    gravity: 1.9,
    size: [0.088 * (pixel ? 0.8 : 1) * (0.75 + 0.25 * wheelWidth), 0.15 * (pixel ? 0.8 : 1) * (0.75 + 0.25 * wheelWidth)],
    sizeOver: keys([0, 0.5], [0.3, 1.15], [1, 0]),
    ...(flat ? {} : { alphaOver: keys([0, 0.75], [0.55, 0.55], [1, 0]) }),
    color: ['accent', 'core'],
    glow: soft ? 0.42 : 0,
  });

  // Meadow grass-brush roll sound, liftoff rise & whoosh, and subtle rolling/liftoff feel.
  fx.sound('sweep', { at: 0.08, pitch: 0.85 + 0.15 * rollSpeed, volume: 0.42 });
  fx.sound('rise', { at: liftAt, pitch: 1.05 + 0.12 * rollSpeed, volume: 0.55 });
  fx.sound('whoosh', { at: liftAt + 0.04, pitch: 1.18, volume: 0.34 });
  if (!calm) {
    fx.feel({ at: 0.12, shake: 0.035 });
    fx.feel({ at: liftAt, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'nature.microlight-trike-field',
  title: 'Microlight Trike Field',
  category: 'nature',
  kind: 'wave',
  objects: ['meadow', 'wheels'],
  use: 'Two small microlight wheels roll across a flat hay meadow, pressing grass blades into a shallow parting fan that springs back upright once the tyres lift off.',
  find: {
    en: ['microlight', 'trike field', 'grass parting', 'hay meadow', 'wheel roll', 'takeoff strip', 'grass rebound', 'tyre wake'],
    zh: ['超轻机起飞', '草地滑跑', '车轮压草', '干草草坪', '离地回弹'],
  },
  events: ['jump', 'dash'],
  timing: 'once',
  duration: 2.2,
  extent: 2.5,
  extentMax: 3.55,
  elemental: true,
  params: {
    grassSpray: { default: 18, min: 0, max: 34, about: 'Hay blades and meadow stems kicked up in a fan behind the rolling tyres; 0 for none.' },
    rollSpeed: { default: 1.0, min: 0.5, max: 1.8, about: 'How fast the twin microlight wheels accelerate down the meadow strip before lifting off.' },
    wheelWidth: { default: 1.0, min: 0.6, max: 1.6, about: 'Tyre thickness and track width of the two wheels; wider tyres press a broader grass fan.' },
    stripLength: { default: 3.4, min: 2.2, max: 4.6, about: 'Length of the flat hay meadow roll strip, in units.' },
    grassHeight: { default: 1.0, min: 0.55, max: 1.55, about: 'Height of the standing hay meadow stalks that part under the tyres and spring back up.' },
    liftHeight: { default: 0.95, min: 0.45, max: 1.55, about: 'How high the wheels climb above the meadow once the tyres leave the ground, in units.' },
    reboundSpeed: { default: 1.0, min: 0.45, max: 2.0, about: 'How briskly the flattened fan of grass stems springs back upright after liftoff.' },
    dustCount: { default: 10, min: 0, max: 22, about: 'Dry meadow dust and hay pollen puffs lifted behind the tyres; 0 for none.' },
  },
  variants: {
    goldenHay: {
      about: 'Late-summer golden hay meadow with tall stalks, crimson wheel hubs and heavy kicked-up chaff spray.',
      colors: ['#e8b948', '#6b4f35', '#ff5c4d'],
      params: { grassSpray: 30, grassHeight: 1.4, dustCount: 18, wheelWidth: 1.25 },
    },
    dewPasture: {
      about: 'Fresh morning clover pasture in emerald and sky mist with a gentle roll and brisk grass rebound.',
      colors: ['#52d67a', '#2d4f44', '#6ee7ff'],
      params: { reboundSpeed: 1.85, rollSpeed: 0.75, grassHeight: 1.25, dustCount: 6 },
      speed: 0.85,
      volume: 0.75,
    },
    bushTires: {
      about: 'Chunky wide tundra tyres pressing a broad fan down a long strip before a brisk steep take-off climb.',
      colors: ['#c8d858', '#3e424c', '#ff9b3d'],
      params: { wheelWidth: 1.55, stripLength: 4.4, liftHeight: 1.45, rollSpeed: 1.55, grassSpray: 28 },
      pitch: 0.88,
      shake: 1.4,
    },
    shortHop: {
      about: 'A quick compact meadow hop with narrow tyres and a low gentle lift.',
      params: { stripLength: 2.3, wheelWidth: 0.65, liftHeight: 0.55, grassSpray: 10, dustCount: 4 },
      speed: 1.15,
      volume: 0.7,
    },
    cleanRoll: {
      about: 'Only the parting hay meadow, twin rolling wheels and flattened grass ruts, with spray and dust switched off.',
      parts: { grassSpray: { off: true }, dust: { off: true } },
      params: { grassHeight: 1.3, wheelWidth: 1.2 },
    },
  },
  source: 'microlight-trike-field/microlight-wheel-roll-grass-parting',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
