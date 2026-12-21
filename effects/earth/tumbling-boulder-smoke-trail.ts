import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import { boulderShade, groundDust, smokeBank, stoneChip, tumblingBoulder } from '../../shapes/tumbling-boulder.ts';

type Param = 'size' | 'travel' | 'bounce' | 'turns' | 'smoke' | 'puffs' | 'linger' | 'chips' | 'spread';

/** Total length in seconds: two hops, a short rolling skid, the crash and the smoke lingering after it. */
const DURATION = 2.32;
/** Seconds of the first hop, second hop, and the crash where the boulder bursts. */
const T1 = 0.5;
const T2 = 0.86;
const T3 = 1.38;
/** Seconds the boulder body is drawn; it bursts inside the crash cloud just after T3. */
const BOULDER_DUR = 1.46;
/** Seconds the crash smoke volume holds. */
const CRASH_DUR = 0.9;
/** Smoke trail stations laid along the path behind the boulder. */
const STATIONS = 4;
const STATION_FIRST = 0.16;
const STATION_LAST = 1.26;

export default defineEffect({
  id: 'earth.tumbling-boulder-smoke-trail',
  title: 'Tumbling boulder smoke trail',
  category: 'earth',
  use: 'Place at the first ground contact of a heavy boulder that tumbles forward across the ground, hops twice and bursts into a thick rolling smoke trail.',
  find: {
    en: [
      'tumbling boulder smoke trail',
      'rolling boulder leaving smoke',
      'boulder tumbling with smoke wake',
      'rock tumbling dust and smoke',
      'heavy stone roll smoke plume',
    ],
    zh: ['翻滚巨石烟尘拖尾', '滚石冒烟', '巨石翻滚带烟雾', '巨石滚过扬尘', '滚落岩石浓烟'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 4.9,
  center: [1.75, 0.9],
  kind: 'vapour',
  objects: ['boulder'],
  params: {
    size: { default: 0.52, min: 0.34, max: 0.72, about: 'Half size of the tumbling boulder and its stone chips.' },
    travel: { default: 3.1, min: 2.2, max: 4.2, about: 'Distance the boulder tumbles forward before it bursts.' },
    bounce: { default: 0.85, min: 0.42, max: 1.35, about: 'Height of the first hop in boulder half sizes; the second hop is about half as high.' },
    turns: { default: 1, min: 0.4, max: 1.85, about: 'Tumble turns relative to a rock rolling without slipping.' },
    smoke: { default: 1, min: 0.55, max: 1.55, about: 'Size of the rolling smoke bank, the crash cloud and the dust puffs.' },
    puffs: { default: 1, min: 0.45, max: 1.9, about: 'Amount of trailing smoke and kicked-up dust puffs.' },
    linger: { default: 0.82, min: 0.5, max: 1, about: 'Seconds the longest smoke puff hangs in the air.' },
    chips: { default: 10, min: 3, max: 22, about: 'Number of tumbling rock chips and grit grains thrown out at each contact.' },
    spread: { default: 1, min: 0.55, max: 1.6, about: 'Speed dust and chips fan out from each contact, and the size of its ground ring.' },
  },
  variants: {
    colossus: {
      about: 'A hulking granite boulder hops low and slow, bursting into a towering cloud of grey soot.',
      colors: ['#cfd5e0', '#454d66', '#9db3d8', '#f6f8ff'],
      speed: 0.82,
      params: { size: 0.7, travel: 2.7, bounce: 1.25, turns: 0.72, smoke: 1.48, puffs: 1.3, linger: 1, chips: 20, spread: 0.82 },
    },
    pebbleSkid: {
      about: 'A small warm pebble skips fast and far with a thin, brief wisp of smoke.',
      colors: ['#f2c37a', '#7a4a2a', '#ffe3a8', '#fff8e6'],
      scale: 0.86,
      speed: 1.28,
      params: { size: 0.35, travel: 4, bounce: 1.32, turns: 1.7, smoke: 0.58, puffs: 0.6, linger: 0.5, chips: 5, spread: 1.25 },
    },
    sootBelch: {
      about: 'A squat boulder barely hops and belches out a dense, slow black-brown smoke wall.',
      colors: ['#a08f7f', '#3a2e2a', '#d9c5a8', '#fff0d8'],
      speed: 0.9,
      params: { size: 0.55, travel: 3, bounce: 0.5, turns: 0.65, smoke: 1.55, puffs: 1.9, linger: 1, chips: 8, spread: 0.9 },
    },
    downhill: {
      about: 'A heavy earth-brown boulder bounces in steadily lower hops with thick rolling dust, as if coming down a slope.',
      colors: ['#b9a68a', '#4f4033', '#d9c6a4', '#f5ecda'],
      speed: 0.84,
      params: { size: 0.7, travel: 3.5, bounce: 1.28, turns: 0.55, smoke: 1.4, puffs: 1.5, linger: 0.95, chips: 18, spread: 1.15 },
    },
    bareRoll: {
      about: 'The rolling smoke and dust trail alone, for a game that already draws its own boulder.',
      parts: { boulder: { off: true } },
      params: { smoke: 1.1, puffs: 1.25, spread: 1.05 },
    },
  },
  build(fx) {
    const { size, travel, bounce, turns, smoke, puffs, linger, chips, spread } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const R = size * k;
    const cloud = smoke * k;
    const drift = calm ? 0.55 : 1;
    const speedK = (0.62 + 0.38 * spread) * (calm ? 0.45 : 1) * k;

    // ---- Tumble path: a ground start at the origin, two ballistic hops, a decelerating roll and the crash at `travel`.
    const restY = 0.74 * R;
    const H1 = 1.08 * bounce * R * (calm ? 0.35 : 1);
    const H2 = 0.48 * H1;
    const hop1X = 0.34 * travel;
    const hop2X = 0.6 * travel;
    const xAt = (age: number): number => {
      if (age <= 0) return 0;
      if (age <= T1) return hop1X * (age / T1);
      if (age <= T2) return hop1X + (hop2X - hop1X) * ((age - T1) / (T2 - T1));
      if (age <= T3) {
        const v = (age - T2) / (T3 - T2);
        return hop2X + (travel - hop2X) * (1.35 * v - 0.35 * v * v);
      }
      return travel;
    };
    const yAt = (age: number): number => {
      if (age <= 0) return restY;
      if (age <= T1) {
        const v = age / T1;
        return restY + 4 * H1 * v * (1 - v);
      }
      if (age <= T2) {
        const v = (age - T1) / (T2 - T1);
        return restY + 4 * H2 * v * (1 - v);
      }
      if (age <= T3) {
        const v = (age - T2) / (T3 - T2);
        return restY + 0.16 * bounce * R * Math.abs(Math.sin(v * Math.PI * 2.5)) * (1 - v) * (calm ? 0.25 : 1);
      }
      return restY;
    };
    const turn0 = fx.rand.range(0, TAU);
    const turnSpan = (travel / Math.max(0.2, 0.78 * R)) * turns * (calm ? 0.3 : 1);
    const turnAt = (age: number): number => turn0 - (xAt(age) / travel) * turnSpan;
    const ageOf = (u: number): number => u * BOULDER_DUR;
    const bodySize = keys([0, 0.55], [0.06, 1], [0.915, 1], [0.96, 0.6], [1, 0]);
    const shadowSize = (u: number): number =>
      R * 0.86 * bodySize(u) / (1 + 0.42 * Math.max(0, (yAt(ageOf(u)) - restY) / R));
    const boulderSeed = fx.rand.next();

    // Ground contacts: start, both hop landings and the crash, weighted for their dust and chips.
    const contacts = [
      { t: 0, x: 0, w: 1, ringDur: 0.74, ring: true, grit: true, chips: true },
      { t: T1, x: hop1X, w: 0.62, ringDur: 0.56, ring: false, grit: false, chips: true },
      { t: T2, x: hop2X, w: 0.5, ringDur: 0.5, ring: false, grit: false, chips: false },
      { t: T3, x: travel, w: 1.35, ringDur: 0.85, ring: true, grit: true, chips: true },
    ];

    // 1. Broken dust bursts pushed out flat along the ground at the first impact and the crash.
    for (const c of contacts) {
      if (c.ring) {
        const reach = R * (1.35 + 1.0 * c.w) * (0.62 + 0.38 * spread);
        fx.shape(groundDust, {
          name: 'dust',
          space: 'ground',
          at: c.t,
          dur: c.ringDur,
          pos: [c.x, 0],
          size: u => reach * keys([0, 0.34], [0.12, 0.82], [0.6, 1], [1, 0])(u),
          color: 'core',
          color2: 'primary',
          color3: 'secondary',
          material: 'earth',
          alpha: flat ? 1 : keys([0, 0], [0.08, 0.92], [0.52, 0.6], [1, 0]),
          glow: soft ? 0.2 : 0,
          p: { spread: ramp(0.16, 0.94, ease.outCubic), breakup: keys([0, 0.22], [0.45, 0.52], [1, 0.96]) },
        });
      }
    }

    // 2. Early smoke bank: an upright procedural volume rolling up over the first stretch of trail behind the boulder.
    fx.volume({
      name: 'smokeTrail',
      material: 'smoke',
      fallback: smokeBank,
      at: 0.06,
      dur: 1.62,
      pos: u => [xAt(0.2 + 0.6 * u) - 0.14, 0.4 + 0.36 * ease.outCubic(u)],
      size: u => cloud * (0.46 + 0.52 * ease.outCubic(u)),
      thickness: 0.78,
      density: 1.05,
      turbulence: 1,
      flow: 0.55,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: keys([0, 0], [0.16, 0.88], [0.62, 0.68], [1, 0]),
      p: { age: u => 0.08 + 0.86 * u, light: u => 1.9 - 0.6 * u, billow: 1 },
    });

    // 3. Late smoke bank: rolls up behind the boulder as it skids to the crash point and joins the crash cloud.
    fx.volume({
      name: 'smokeTrail',
      material: 'smoke',
      fallback: smokeBank,
      at: 0.72,
      dur: 0.95,
      pos: u => [xAt(0.78 + 0.54 * u) - 0.06, 0.46 + 0.38 * ease.outCubic(u)],
      size: u => cloud * (0.38 + 0.46 * ease.outCubic(u)),
      thickness: 0.8,
      density: 1.08,
      turbulence: 1.05,
      flow: 0.58,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: keys([0, 0], [0.18, 0.88], [0.64, 0.66], [1, 0]),
      p: { age: u => 0.1 + 0.82 * u, light: u => 1.85 - 0.55 * u, billow: 0.95 },
    });

    // 4. Crash cloud: the thick bank that blooms where the boulder bursts apart.
    fx.volume({
      name: 'smokeTrail',
      material: 'smoke',
      fallback: smokeBank,
      at: T3,
      dur: CRASH_DUR,
      pos: u => [travel + 0.05 * Math.sin(u * 2.6), 0.46 + 0.44 * ease.outCubic(u)],
      size: u => cloud * (0.52 + 0.66 * ease.outCubic(u)),
      thickness: 0.85,
      density: 1.15,
      turbulence: 1.1,
      flow: 0.62,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: keys([0, 0], [0.1, 0.95], [0.62, 0.82], [1, 0]),
      p: { age: u => 0.06 + 0.9 * u, light: u => 1.8 - 0.6 * u, billow: 1.05 },
    });

    // 5. Trailing smoke puffs: 3D puff spheres emitted from stations along the path, rising and curling backward.
    const trailLinger = Math.min(linger, DURATION - STATION_LAST - 0.03);
    const smokeLifeMin = Math.max(0.3, trailLinger * 0.7);
    const smokeSizeCurve = keys([0, 0.26], [0.14, 0.78], [0.42, 1], [0.76, 0.9], [1, 0]);
    const smokeAlphaCurve = keys([0, 0], [0.1, 0.86], [0.5, 0.72], [0.84, 0.34], [1, 0]);
    const stationCount = Math.max(2, Math.round(15 * puffs * n));
    for (let i = 0; i < STATIONS; i++) {
      const t = STATION_FIRST + (STATION_LAST - STATION_FIRST) * (i / (STATIONS - 1));
      const x = xAt(t) - 0.12 * R;
      const y = yAt(t) * 0.78 + 0.06;
      fx.field({
        name: 'smokeTrail',
        sprite: 'puff',
        at: t,
        emit: 0.13,
        count: stationCount,
        life: [smokeLifeMin, Math.min(trailLinger, DURATION - t - 0.03)],
        from3d: { shape: 'sphere', r: 0.2 * cloud, at: [x, y, 0.05] },
        dir: 2.35,
        spread: 1.7,
        tilt: 0.52,
        speed: [0.42 * speedK, 1.35 * speedK],
        gravity: [-0.5 * drift, 0.55 * drift],
        gravityZ: 0.22 * drift,
        drag: 1.9,
        dragZ: 1.9,
        flow: { strength: 0.26, scale: 0.9, scroll: 1, z: 0.22 },
        size: [0.24 * cloud, 0.5 * cloud],
        sizeOver: smokeSizeCurve,
        alphaOver: smokeAlphaCurve,
        color: ['secondary', 'primary', 'accent'],
        material: 'smoke',
        glow: soft ? 0.22 : 0,
      });
    }

    // 5. Crash smoke puffs: a broad billow thrown up and out of the burst, lingering as the bank fades.
    const crashLinger = Math.min(linger, DURATION - T3 - 0.04);
    fx.field({
      name: 'smokeTrail',
      sprite: 'puff',
      at: T3,
      emit: 0.1,
      count: Math.max(2, Math.round(15 * puffs * n)),
      life: [Math.max(0.32, crashLinger * 0.78), crashLinger],
      from3d: { shape: 'sphere', r: 0.32 * cloud, at: [travel, restY * 0.85, 0.04] },
      dir: Math.PI * 0.5,
      spread: 2.6,
      tilt: 0.55,
      speed: [0.72 * speedK, 2.15 * speedK],
      gravity: [-0.38 * drift, 0.62 * drift],
      gravityZ: 0.2 * drift,
      drag: 1.8,
      dragZ: 1.8,
      flow: { strength: 0.3, scale: 0.95, scroll: 1.05, z: 0.24 },
      size: [0.26 * cloud, 0.56 * cloud],
      sizeOver: keys([0, 0.2], [0.14, 0.72], [0.42, 1], [0.76, 0.88], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.92], [0.48, 0.78], [0.84, 0.36], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      material: 'smoke',
      glow: soft ? 0.22 : 0,
    });

    // 6. The boulder: a soft contact shadow under it, then the faceted rock itself tumbling end over end.
    fx.shape(boulderShade, {
      name: 'boulder',
      dur: BOULDER_DUR,
      glow: 0,
      color: 'dark',
      pos: u => [xAt(ageOf(u)), 0.035],
      size: shadowSize,
      alpha: flat ? 1 : 0.58,
    });
    fx.shape(tumblingBoulder, {
      name: 'boulder',
      dur: BOULDER_DUR,
      pos: u => [xAt(ageOf(u)), yAt(ageOf(u))],
      size: u => R * bodySize(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.14 : 0,
      p: { turn: u => turnAt(ageOf(u)), rough: 0.33, chip: 0.55, seed: boulderSeed },
    });

    // 7. Contact dust, grit and tumbling rock chips thrown out from each bounce and from the burst.
    const dustSizeCurve = keys([0, 0.32], [0.16, 0.82], [0.42, 1], [0.76, 0.84], [1, 0]);
    const dustAlphaCurve = keys([0, 0], [0.1, 0.9], [0.55, 0.72], [1, 0]);
    for (const c of contacts) {
      const cw = c.w;
      const dustMax = Math.min(0.86, DURATION - c.t - 0.04);
      fx.field({
        name: 'dust',
        sprite: 'puff',
        at: c.t,
        emit: 0.06,
        count: Math.max(1, Math.round(10 * puffs * cw * n)),
        life: [Math.max(0.3, dustMax * 0.58), dustMax],
        from3d: { shape: 'sphere', r: 0.13 * R, at: [c.x, 0.12 * R + 0.02, 0.04] },
        dir: Math.PI * 0.5,
        spread: 2.2,
        tilt: 0.42,
        speed: [0.9 * speedK * cw, 2.3 * speedK * (0.65 + 0.35 * cw)],
        gravity: [-0.35 * drift, 0.48 * drift],
        gravityZ: 0.24 * drift,
        drag: 2.7,
        dragZ: 2.7,
        flow: { strength: 0.2, scale: 0.7, scroll: 1.15, z: 0.22 },
        size: [0.15 * cloud * (0.72 + 0.28 * cw), 0.32 * cloud * (0.72 + 0.28 * cw)],
        sizeOver: dustSizeCurve,
        alphaOver: dustAlphaCurve,
        color: ['core', 'accent', 'secondary'],
        material: 'earth',
        glow: soft ? 0.26 : 0,
      });
      if (c.grit) fx.field({
        name: 'grit',
        sprite: 'shard',
        at: c.t,
        emit: 0.05,
        count: Math.max(1, Math.round(chips * 1.15 * cw * n)),
        life: [0.34, Math.min(0.62, DURATION - c.t - 0.04)],
        from3d: { shape: 'sphere', r: 0.09 * R, at: [c.x, 0.14 * R + 0.02, 0.03] },
        dir: Math.PI * 0.5,
        spread: 2.1,
        tilt: 0.36,
        speed: [1.6 * speedK, 4.2 * speedK],
        gravity: 6.6,
        drag: 1.15,
        size: [0.036 * R, 0.086 * R],
        aspect: [0.9, 1.5],
        spin: [-7, 7],
        sizeOver: keys([0, 0.7], [0.14, 1], [0.78, 0.82], [1, 0]),
        alphaOver: keys([0, 0], [0.06, 1], [0.72, 0.85], [1, 0]),
        color: ['core', 'primary', 'secondary'],
        material: 'earth',
        glow: 0.14,
      });

      if (c.chips) {
        const chipR = 0.32 * R * (0.7 + 0.3 * cw);
        const chipCurve = keys([0, 0.72], [0.1, 1], [0.62, 1], [0.9, 0.4], [1, 0]);
        fx.mesh({
          name: 'chips',
          geometry: 'chunks',
          at: c.t,
          dur: 0.55,
          count: Math.max(1, Math.round(chips * 0.42 * cw * n)),
          pos: [c.x, 0, 0.06],
          size: u => chipR * chipCurve(u),
          variation: 0.45,
          speed: 1.6 * speedK,
          lift: 2.7 * speedK * (calm ? 0.9 : 1),
          gravity: 6.2 * (0.55 + 0.45 * spread),
          drag: 0.8,
          spin: calm ? 2.2 : 8,
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          rim: 0.5,
          emissive: 0.12,
          fallback: {
            shape: stoneChip,
            spec: {
              at: c.t,
              dur: 0.55,
              size: u => chipR * chipCurve(u),
              color: 'core',
              color2: 'primary',
              color3: 'secondary',
              material: 'earth',
              p: { turn: u => turn0 + u * 7.5 },
            },
          },
        });
      }
    }

    // Camera feel and sound: a thud at each landing and a heavy report when the boulder bursts.
    if (!calm) {
      fx.feel({ at: 0, shake: 0.16 });
      fx.feel({ at: T1, shake: 0.09 });
      fx.feel({ at: T2, shake: 0.07 });
      fx.feel({ at: T3, shake: 0.2, hitstop: 22 });
    }
    fx.sound('heavy', { at: 0, volume: 0.58, pitch: 0.78 });
    fx.sound('hit', { at: T1, volume: 0.4, pitch: 0.82 });
    fx.sound('hit', { at: T2, volume: 0.32, pitch: 0.88 });
    fx.sound('boom', { at: T3, volume: 0.68, pitch: 0.7 });
    fx.sound('whoosh', { at: 0.04, volume: 0.3, pitch: 0.82 });
  },
});
