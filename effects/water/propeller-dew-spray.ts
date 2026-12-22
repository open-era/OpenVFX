import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { dewCrownRing, propBlades, spinnerCone } from '../../shapes/water-propeller-dew-spray.ts';

type Params =
  | 'dropletCount'
  | 'spinSpeed'
  | 'coneRadius'
  | 'crownReach'
  | 'dropletSize'
  | 'blades'
  | 'sprayArcs'
  | 'glints';

const DURATION = 1.55;

function make(fx: Fx<Params>, calm: boolean): void {
  const dropCount = fx.p.dropletCount;
  const spin = fx.p.spinSpeed;
  const coneR = fx.p.coneRadius;
  const reach = fx.p.crownReach;
  const dropS = fx.p.dropletSize;
  const bladeCount = Math.max(2, Math.min(4, Math.round(fx.p.blades)));
  const arcCount = Math.round(fx.p.sprayArcs);
  const glintCount = fx.p.glints;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();
  const baseAngle = phase * TAU;
  const by = (a: number, b: number, s: number): [number, number] => [a * s, b * s];

  // Prop crank rotation over the play: starts resting with overnight dew, cranks smoothly into spin.
  const propDur = 1.38;
  const totalSpin = (calm ? 0.85 : 2.35) * spin * TAU;
  const propAngle = (u: number): number => baseAngle + totalSpin * (u < 0.28 ? 0.14 * ease.inCubic(u / 0.28) : 0.14 + 0.86 * ease.out((u - 0.28) / 0.72));
  const propScale = (u: number): number => {
    if (u < 0.08) return 0.55 + 0.45 * ease.outCubic(u / 0.08);
    if (u < 0.74) return 1;
    const s = 1 - ease.in(Math.min(1, (u - 0.74) / 0.26));
    return flat && s < 0.22 ? 0 : s;
  };

  // ---- 1. Light-aircraft propeller blades turning over behind the spinner cone.
  const bladeQuad = coneR * 2.55;
  fx.shape(propBlades, {
    name: 'blades',
    at: 0,
    dur: propDur,
    size: (u) => bladeQuad * propScale(u),
    rot: propAngle,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.2,
    alpha: flat ? 1 : keys([0, 0.35], [0.08, 0.94], [0.72, 0.88], [0.96, 0]),
    p: {
      blades: bladeCount,
      blur: (u) => (calm ? 0 : ease.outCubic(Math.max(0, (u - 0.22) / 0.45)) * Math.min(1, spin * 0.75)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Curved metallic spinner cone holding overnight dew beads that gather into a rim ring as it turns.
  const coneQuad = coneR / 0.76;
  fx.shape(spinnerCone, {
    name: 'spinner',
    at: 0,
    dur: propDur,
    size: (u) => coneQuad * propScale(u),
    color: 'secondary',
    color2: 'core',
    color3: 'primary',
    glow: 0.38,
    alpha: flat ? 1 : keys([0, 0.4], [0.08, 0.98], [0.72, 0.94], [0.96, 0]),
    p: {
      gather: (u) => ease.inOut(Math.max(0, Math.min(1, (u - 0.14) / 0.26))),
      // Overnight dew beads shine brightly on the cone, gather to the rim, then break away once flung off.
      beads: keys([0, 1], [0.34, 1], [0.46, 0.12], [0.6, 0]),
      angle: propAngle,
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 3. Bright scalloped liquid dew crown flaring off the spinner rim as the blades pick up speed.
  const launchAt = 0.3;
  const crownDur = 0.56;
  const crownQuad = coneR * (1.85 + 0.72 * reach);
  fx.shape(dewCrownRing, {
    name: 'dewCrown',
    at: launchAt,
    dur: crownDur,
    size: crownQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.88,
    alpha: flat ? 1 : keys([0, 0.92], [0.3, 0.9], [0.96, 0]),
    p: {
      radius: ramp(Math.min(0.42, (coneR * 0.92) / crownQuad), 0.76, ease.outCubic),
      width: ramp(flat ? 0.15 : 0.13, 0, ease.out),
      spikes: 10 + bladeCount * 2,
      spin: (u) => (calm ? 0.2 : 1.15 * spin) * u,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Centrifugal water-whip spray arcs curving tangentially off the spinner rim.
  if (arcCount > 0) {
    const arcDur = 0.54;
    for (let i = 0; i < arcCount; i += 1) {
      const a0 = baseAngle + (i / arcCount) * TAU;
      const maxR = coneR * (1.35 + 0.85 * reach);
      const twist = (calm ? 0.28 : 0.75 + 0.42 * spin) * (i % 2 === 0 ? 1 : 0.85);
      const pal: readonly Role[] = i % 2 === 0 ? ['core', 'primary', 'accent'] : ['core', 'accent', 'primary'];

      fx.ribbon({
        name: 'sprayArcs',
        at: launchAt + 0.02 + (i % 2) * 0.02,
        dur: arcDur,
        segments: 18,
        path: (s, u): Vec2 => {
          const prog = s * (0.3 + 0.7 * ease.outCubic(u));
          const rad = coneR * 0.94 + (maxR - coneR * 0.94) * prog;
          const ang = a0 + twist * prog + (calm ? 0 : 0.55 * spin * u);
          return [Math.cos(ang) * rad, Math.sin(ang) * rad];
        },
        head: ramp(0.12, 1, ease.outCubic),
        tail: ramp(0, 0.98, ease.inOut),
        width: (u) => (0.068 + 0.045 * dropS) * (pix ? 1.2 : 1) * keys([0, 0.8], [0.22, 1], [0.76, 0.35], [0.95, 0])(u),
        taper: (s) => 0.28 + 0.72 * Math.sin(s * Math.PI),
        color: pal,
        alpha: flat ? keys([0, 1], [0.94, 1], [0.96, 0]) : keys([0, 0.92], [0.68, 0.88], [0.96, 0]),
        glow: 0.85,
      });
    }
  }

  // ---- 5. Bright crown of flying dew droplets & backlit dawn mist flung radially/tangentially off the rim.
  // Real downward gravity so the spray crown arcs out and falls cleanly (respects gravity, wind, and floor).
  const neonBoost = flat ? 1 : 1.24;
  const dropScale = dropS * (pix ? 0.9 : neonBoost);
  const speedLo = (1.3 + 0.75 * reach) * (0.75 + 0.25 * spin) * (calm ? 0.65 : 1);
  const speedHi = (2.15 + 1.15 * reach) * (0.75 + 0.25 * spin) * (calm ? 0.7 : 1);
  const sizeOver = pix
    ? keys([0, 0.5], [0.15, 1], [0.75, 0.75], [0.95, 0])
    : keys([0, 0.5], [0.14, 1], [0.75, 0.8], [1, 0]);
  const alphaOver = flat ? undefined : fade(0.08, 0.32);

  fx.sprites({
    name: 'droplets',
    at: launchAt + 0.02,
    emit: 0.2,
    sprite: 'drop',
    count: Math.max(4, Math.round(dropCount * 0.55 * fx.intensity)),
    life: [0.46, 0.86],
    from: { shape: 'ring', r: coneR * 0.95 },
    speed: [speedLo, speedHi],
    orbit: calm ? 0 : [0.55 * spin, 1.35 * spin],
    gravity: 2.9,
    drag: 2.1,
    size: by(0.072, 0.12, dropScale),
    aspect: pix ? [1, 1.4] : [1.3, 2.2],
    rot: 'velocity',
    sizeOver,
    ...(alphaOver ? { alphaOver } : {}),
    color: ['core', 'primary'],
    glow: 0.82,
  });
  fx.sprites({
    name: 'droplets',
    at: launchAt + 0.05,
    emit: 0.22,
    sprite: 'mote',
    count: Math.max(4, Math.round(dropCount * 0.45 * fx.intensity)),
    life: [0.42, 0.82],
    from: { shape: 'ring', r: coneR * 1.02 },
    speed: [speedLo * 0.85, speedHi * 0.92],
    orbit: calm ? 0 : [0.45 * spin, 1.1 * spin],
    gravity: 2.1,
    drag: 2.5,
    size: by(0.055, 0.09, dropScale),
    sizeOver,
    ...(alphaOver ? { alphaOver } : {}),
    color: ['accent', 'primary'],
    glow: 0.75,
  });

  // ---- 6. Crisp dawn glints catching the breaking spray crown + cool morning light pulse.
  if (glintCount > 0) {
    fx.sprites({
      name: 'dawnGlint',
      at: launchAt + 0.04,
      emit: 0.24,
      sprite: 'flare',
      count: Math.max(2, Math.round(glintCount * fx.intensity)),
      life: [0.28, 0.58],
      from: { shape: 'ring', r: coneR * (1.05 + 0.28 * reach) },
      speed: by(0.35, 1.05, 0.75 + 0.25 * reach),
      gravity: 0.9,
      drag: 2.8,
      size: by(0.08, 0.135, dropScale),
      spin: calm || pix ? 0 : [-5, 5],
      sizeOver: pix ? fall(0.35) : bump(0.3),
      ...(flat ? {} : { alphaOver: bump(0.3) }),
      color: ['core', 'accent'],
      glow: 0.95,
    });
  }
  fx.light({
    name: 'dawnGlint',
    at: launchAt,
    dur: 0.62,
    color: 'core',
    radius: coneR * (2.6 + reach),
    intensity: (u) => (0.85 + 0.3 * spin) * k * keys([0, 0.3], [0.16, 1], [1, 0])(u),
  });

  // ---- Dawn engine-crank & dew spray audio + tactile feel
  fx.sound('whoosh', { at: 0.14, volume: 0.48, pitch: 0.82 + 0.12 * spin });
  fx.sound('rain', { at: launchAt + 0.02, volume: 0.64, pitch: 1.12 });
  fx.sound('sparkle', { at: launchAt + 0.1, volume: 0.38, pitch: 1.28 });
  if (!calm) {
    fx.feel({ at: launchAt + 0.02, shake: 0.055, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'water.propeller-dew-spray',
  title: 'Propeller Dew Spray',
  category: 'water',
  kind: 'spray',
  objects: ['blades', 'spinner'],
  use: 'Overnight dew beads on a light aircraft spinner cone gather into a spinning rim ring as the propeller turns over and fling off in a bright crown of dawn spray.',
  find: {
    en: [
      'propeller dew spray',
      'spinner cone',
      'dew crown',
      'water spray',
      'aircraft start',
      'centrifugal spray',
      'morning dew',
      'spinning droplets',
    ],
    zh: ['螺旋桨露水飞溅', '整流罩露珠', '水花光环', '离心水雾', '清晨露珠', '螺旋桨启动'],
  },
  events: ['water.splash', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.5,
  source: 'propeller-dew-spray/spinner-cone-dew-crown',
  params: {
    dropletCount: {
      default: 42,
      min: 14,
      max: 84,
      about: 'Dew droplets and dawn mist beads flung off the spinner rim in the spray crown.',
    },
    spinSpeed: {
      default: 1,
      min: 0.45,
      max: 2,
      about: 'How briskly the propeller turns over and whips the dew crown tangentially outward.',
    },
    coneRadius: {
      default: 0.68,
      min: 0.45,
      max: 1.05,
      about: 'Radius of the curved aircraft spinner cone and hub scale in units.',
    },
    crownReach: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'Outward reach of the liquid dew crown ring and tangential water-whip arcs.',
    },
    dropletSize: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Size of the flying dew droplets, mist beads and spray-arc ribbons.',
    },
    blades: {
      default: 2,
      min: 2,
      max: 4,
      about: 'Number of propeller blades turning behind the spinner cone; rounded to a whole number.',
    },
    sprayArcs: {
      default: 4,
      min: 0,
      max: 6,
      about: 'Curved centrifugal water-whip arcs streaming off the spinner rim; 0 for none. Rounded to a whole number.',
    },
    glints: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Dawn light sparkles catching the breaking crown of spray; 0 for none.',
    },
  },
  variants: {
    dawnSilver: {
      about: 'Cool silver-blue grey-dawn dew flung as a fine sparkling mist off a classic two-blade prop.',
      colors: ['#bce4ff', '#586e85', '#f2fbff'],
      params: { dropletCount: 54, spinSpeed: 0.85, dropletSize: 0.8, glints: 22 },
      speed: 0.9,
    },
    sunbreakGold: {
      about: 'Low golden sunrise lighting a brisk three-blade prop with wide amber-tipped spray arcs and crisp glints.',
      colors: ['#74e0ff', '#576275', '#ffd166'],
      params: { blades: 3, spinSpeed: 1.55, crownReach: 1.35, sprayArcs: 6, dropletCount: 68, glints: 26 },
      shake: 1.5,
      pitch: 1.12,
    },
    heavySoak: {
      about: 'Thick overnight rain beads flung off a broad four-blade spinner in heavy falling drops with no glints.',
      colors: ['#38b6ff', '#2a4666', '#8fe2ff'],
      params: { blades: 4, coneRadius: 0.95, dropletCount: 74, dropletSize: 1.45, glints: 0 },
      parts: { dawnGlint: { off: true } },
      pitch: 0.85,
    },
    quickCrank: {
      about: 'A compact, brisk starter-crank puff of dew with tight crown reach suited to a small bush aircraft.',
      params: { coneRadius: 0.52, dropletCount: 22, spinSpeed: 1.4, crownReach: 0.7, sprayArcs: 2, glints: 8 },
      speed: 1.25,
      volume: 0.7,
    },
    fuelSpray: {
      about: 'A burst of fine amber fuel droplets glitters as it spreads and falls.',
      colors: ['#f5a331', '#b5712c', '#ffe78b'],
      params: {
        coneRadius: 0.45, spinSpeed: 0.5, crownReach: 1.4, sprayArcs: 0,
        dropletCount: 84, dropletSize: 1.04, glints: 19,
      },
      parts: {
        blades: { off: true },
        spinner: { off: true },
        dewCrown: { off: true },
        dawnGlint: { size: 1.55 },
      },
      scale: 1.25,
      speed: 1.2,
      shake: 0,
    },
    tireSpray: {
      about: 'Fine blue spray curls off a spinning tire in short arcs and falls in scattered drops.',
      colors: ['#58bdec', '#202731', '#caedff'],
      params: { coneRadius: 0.92, spinSpeed: 1.85, crownReach: 0.6, sprayArcs: 6, dropletCount: 84, dropletSize: 1.1 },
      parts: {
        blades: { off: true },
        spinner: { colors: ['#0a1019', '#8997a6', '#151a23'] },
        dewCrown: { off: true },
        dawnGlint: { off: true },
      },
      glow: 0.32,
      speed: 1.18,
    },
    washerDrum: {
      about: 'A white perforated washer drum spins fast and sprays cold blue water out through its round rim without any propeller blades.',
      colors: ['#3aa6e0', '#c0ced8', '#7cc9f5', '#e4f4ff'],
      params: {
        coneRadius: 0.95, spinSpeed: 1.75, crownReach: 1.15, sprayArcs: 6,
        dropletCount: 84, dropletSize: 1.05, glints: 8,
      },
      parts: {
        blades: { off: true },
      },
      glow: 0.55,
      scale: 1.1,
      speed: 1.08,
    },
    bristleRoll: {
      about: 'A tan bristle brush roll spins fast and flings wide fanning arcs of water droplets from its wet rim without propeller blades.',
      colors: ['#3fa9e0', '#2b7ea8', '#9fe3ff', '#eafaff'],
      params: {
        coneRadius: 0.88, spinSpeed: 1.9, crownReach: 1.4, sprayArcs: 6,
        dropletCount: 84, dropletSize: 1.28, glints: 0,
      },
      parts: {
        blades: { off: true },
        spinner: { colors: ['#8a6a3a', '#c9a66b', '#f7ecd2'] },
        dewCrown: { off: true },
        dawnGlint: { off: true },
      },
      glow: 0.35,
      speed: 1.12,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
