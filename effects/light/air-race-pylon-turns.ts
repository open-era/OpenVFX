import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { pylonPad, pylonRings, racePylon, tipBeacon } from '../../shapes/light-air-race-pylon-turns.ts';

/** 2 s loop divides cleanly into exact frames at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
const RELEASE = 0.55;
const ATTACK = 0.2;
/** The course pylon stands on the floor: the tarmac pad lies at y = 0 and the column base meets it there. */
const BASE_Y = 0;
/** Framing centre after moving the base from -1.1 to the floor: the 2D sheet stays where it was. */
const CENTRE_Y = 1.18;

type Params =
  | 'ringRadius'
  | 'glowStrength'
  | 'stripeCount'
  | 'pylonHeight'
  | 'pylonWidth'
  | 'flashBoost'
  | 'arcWidth'
  | 'slipstream';

function closeSizeSoft(e: number): number {
  if (e < 0.14) return 1 + 0.04 * ease.out(e / 0.14);
  const k = clamp01((e - 0.14) / 0.56);
  return k >= 1 ? 0 : 1.04 * (1 - ease.in(k));
}

function closeSizeFlat(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  if (e > 0.5) return 0;
  const k = clamp01((e - 0.12) / 0.38);
  return lerp(1.04, 0.38, ease.in(k));
}

/** Beacon tucks cleanly into the pylon tip ahead of the column close in both flat and soft themes. */
function closeBeaconFlat(e: number): number {
  if (e < 0.08) return 1 + 0.04 * ease.out(e / 0.08);
  if (e > 0.32) return 0;
  const k = clamp01((e - 0.08) / 0.24);
  return lerp(1.04, 0.42, ease.in(k));
}

function closeBeaconSoft(e: number): number {
  if (e < 0.08) return 1 + 0.04 * ease.out(e / 0.08);
  const k = clamp01((e - 0.08) / 0.34);
  return k >= 1 ? 0 : 1.04 * (1 - ease.in(k));
}

function buildPylon(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const ringR = fx.p.ringRadius;
  const glow = fx.p.glowStrength;
  const stripes = Math.max(3, Math.min(8, Math.round(fx.p.stripeCount)));
  const height = fx.p.pylonHeight;
  const halfH = height * 0.5;
  const baseW = fx.p.pylonWidth;
  const flashBoost = calm ? fx.p.flashBoost * 0.4 : fx.p.flashBoost;
  const arcW = fx.p.arcWidth;

  const centerY = BASE_Y + halfH;
  const topY = BASE_Y + height;

  // Seamless periodic cycle over u in 0..1:
  // 0.00..0.52: rings light up sequentially from base (0) to tip (1)
  // 0.52..0.72: all rings hold a soft glow
  // 0.72..0.88: aircraft whips round the pylon -> rings brighten for an instant (peak at u = 0.78)
  // 0.88..1.00: rings ease cleanly back down to base state for seamless wrap at u = 0!
  const climbCurve = (u: number): number => {
    if (u < 0.52) return ease.out(u / 0.52);
    if (u < 0.86) return 1;
    return Math.max(0, 1 - ease.in((u - 0.86) / 0.14));
  };

  const flashCurve = (u: number): number => {
    const d = (u - 0.76) / (calm ? 0.095 : 0.068);
    return Math.exp(-d * d) * flashBoost;
  };

  const closeSize = flat ? closeSizeFlat : closeSizeSoft;
  const closeAlpha = flat ? 1 : (e: number): number => Math.max(0, 1 - ease.out(clamp01(e / 0.78)));
  const closeTelescopeSize = (e: number): number => (flat ? (e > 0.5 ? 0 : 1) : e > 0.72 ? 0 : 1);
  const closeRibbonAlpha = (e: number): number =>
    flat ? (e > 0.5 ? 0 : 1 - ease.in(clamp01(e / 0.5))) : Math.max(0, 1 - ease.out(clamp01(e / 0.78)));

  // ---- The pylon is a solid tapered block standing in space. Its front face is flush behind the painted card
  // and its depth tapers from a broad base to a slim top. Flat hosts draw the front silhouette squashed by
  // sqrt(0.75); keeping that silhouette inside the card's fully opaque core hides the solid in 2D, while at 45
  // degrees the block's deep sides emerge clearly behind the foreshortened painted face. The 0-degree camera
  // looks down ~25 degrees, so the back of the solid projects upward onto the card: its radius is also clamped
  // to the card's opaque body at that shifted height, so it never peeks into the soft glow halo at 0 degrees.
  const dBase = baseW * 0.9;
  const dTop = baseW * 0.4;
  const yFront = -dBase * 0.5;
  const zFront = dBase * 0.5 + 0.004;
  const topW = baseW * 0.34;
  // Inset from the card's painted SDF edge, clear of its soft edge so the solid never tints the face in flat hosts.
  const MESH_INSET = 0.085;
  // Lowest local height whose projected 2D silhouette (squashed by sqrt(0.75)) clears the card's soft foot edge.
  const MESH_BASE = 0.095;
  const cardWidth = (y: number): number => baseW + (topW - baseW) * Math.pow(clamp01(y / height), 0.88);
  const depthAt = (h: number): number => dBase + (dTop - dBase) * Math.pow(clamp01(h / height), 0.88);
  // tan(elevation) for the 0-degree sheet camera (2.15 up over 4.55 out): how far up the screen one unit of
  // depth behind the card shifts a point.
  const VIEW_SLOPE = 2.15 / 4.55;
  const solidRadius = (h: number): number => Math.max(
    0.025, Math.min(cardWidth(h * Math.sqrt(0.75)), cardWidth(h + VIEW_SLOPE * (0.004 + depthAt(h)))) - MESH_INSET,
  );
  let topZ = height - 0.1;
  for (let i = 0; i < 24; i += 1) topZ = Math.max(MESH_BASE + 0.1, height - 0.085 - VIEW_SLOPE * (0.004 + depthAt(topZ)));
  const RINGS = 8;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= RINGS; i += 1) {
    const h = MESH_BASE + (topZ - MESH_BASE) * (i / RINGS);
    const rx = solidRadius(h);
    const yb = yFront + depthAt(h);
    // FL, FR, BR, BL at each ring, local axes [right, away, up].
    positions.push(-rx, yFront, h, rx, yFront, h, rx, yb, h, -rx, yb, h);
  }
  for (let i = 0; i < RINGS; i += 1) {
    const a = i * 4, b = a + 4;
    // Front face (outward -away), back face (+away), right (+right), left (-right).
    indices.push(a, a + 1, b + 1, a, b + 1, b);
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 3, a, b, a + 3, b, b + 3);
  }
  const top = RINGS * 4;
  indices.push(top, top + 1, top + 2, top, top + 2, top + 3);
  indices.push(0, 3, 2, 0, 2, 1);

  // 1. Airfield tarmac marker pad anchored at the base of the pylon.
  const padR = Math.max(0.82, ringR * 1.15);
  const padHw = padR + 0.25;
  const padHh = padR * 0.28 + 0.2;
  fx.shape(pylonPad, {
    name: 'basePad',
    dur: PERIOD,
    space: 'ground',
    pos: [0, BASE_Y, 0.02],
    size: [padHw, padHh],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.28 * Math.min(1.4, glow) : 0.05,
    close: { size: closeSize, alpha: closeAlpha },
    p: {
      hw: padHw,
      hh: padHh,
      padR,
      spill: (u) => (0.35 + 0.45 * climbCurve(u) + 0.7 * flashCurve(u)) * glow,
    },
  });

  fx.mesh({
    name: 'pylon',
    dur: PERIOD,
    // Start once the card is opaque (after its attack fade) and drop out at stop: a solid behind a fading
    // translucent card would tint it in flat hosts, so it only exists while the painted face is fully opaque.
    at: ATTACK,
    close: { size: closeSize, alpha: (e: number): number => (e > 0 ? 0 : 1) },
    geometry: { kind: 'custom', positions, indices },
    size: 1,
    pos: [0, 0, 0],
    color: 'secondary',
    color2: 'primary',
    color3: own('pylon') ? 'primary' : 'core',
    rim: 0.55,
    emissive: 0.08,
    fallback: 'none',
  });

  // 2. Tall tapered course pylon: tight quad centred at centerY, telescoping straight down into basePad via close.p.open!
  const pylonHw = baseW + (soft ? 0.34 : 0.22);
  const pylonHh = halfH + 0.26;
  fx.shape(racePylon, {
    name: 'pylon',
    dur: PERIOD,
    pos: [0, centerY, zFront],
    facing: 'upright',
    size: [pylonHw, pylonHh],
    color: 'primary',
    color2: 'secondary',
    color3: own('pylon') ? 'primary' : 'core',
    alpha: 1,
    // Opaque painted face: the solid block sits right behind it, so an additive share would pick up the block
    // instead of the scene and change this layer's colour. The ring glow lives in the shape's own paint and p.glow.
    glow: 0,
    close: { size: closeTelescopeSize, p: { open: closeSize }, alpha: closeAlpha },
    p: {
      hw: pylonHw,
      hh: pylonHh,
      halfH,
      baseW,
      stripes,
      climb: climbCurve,
      flash: flashCurve,
      glow,
      open: 1,
    },
  });

  // 3. Projected luminous halo rings encircling the pylon, telescoping cleanly down into basePad together with the column.
  const ringsHw = ringR * 1.24 + 0.22;
  const ringsHh = halfH + 0.32;
  fx.shape(pylonRings, {
    name: 'haloRings',
    dur: PERIOD,
    pos: [0, centerY, zFront + 0.01],
    facing: 'upright',
    size: [ringsHw, ringsHh],
    color: 'accent',
    color2: 'primary',
    color3: own('haloRings') ? 'primary' : 'core',
    alpha: 1,
    glow: soft ? 0.86 * Math.min(1.4, glow) : 0.12,
    close: { size: closeTelescopeSize, p: { open: closeSize }, alpha: closeAlpha },
    p: {
      hw: ringsHw,
      hh: ringsHh,
      halfH,
      ringR,
      stripes,
      climb: climbCurve,
      flash: flashCurve,
      glow,
      open: 1,
    },
  });

  // 4. Twin banked aircraft turn-wake arcs whipping round the pylon at u = 0.64..0.96 (triggering the pass flash!).
  const arcColor: readonly Role[] = own('turnArc')
    ? ['secondary', 'primary']
    : soft
      ? ['accent', 'primary', 'core']
      : ['accent', 'primary'];

  for (let w = 0; w < 2; w += 1) {
    const yOff = w === 0 ? 0.2 : -0.16;
    const radScale = w === 0 ? 1.08 : 0.92;
    fx.ribbon({
      name: 'turnArc',
      dur: PERIOD,
      head: (u) => clamp01(ease.out((u - 0.62) / 0.22)),
      tail: (u) => clamp01(ease.in((u - 0.7) / 0.25)),
      width: (u) => {
        const active = keys([0.6, 0], [0.69, 1], [0.85, 0.85], [0.96, 0])(u);
        return arcW * active * (w === 0 ? 1 : 0.75) * (calm ? 0.65 : 1);
      },
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 1.05,
      path: (s): Vec3 => {
        // Tight banked turn sweeping in front of the pylon from left (-2.55 rad) round to right (+0.55 rad).
        const ang = lerp(-2.55, 0.55, s);
        const rx = ringR * 1.15 * radScale;
        const ry = rx * 0.28;
        const bankTilt = (s - 0.5) * 0.42;
        // The wake bows out around the pylon in real depth: front-left of the turn swings toward the viewer,
        // right end passes behind the column.
        return [Math.cos(ang) * rx, centerY + yOff + Math.sin(ang) * ry + bankTilt, -Math.sin(ang) * rx];
      },
      color: arcColor,
      alpha: flat ? 1 : 0.94,
      glow: soft ? 0.92 : 0.14,
      segments: 22,
      close: { size: closeSize, alpha: closeRibbonAlpha },
    });
  }

  // 5. Apex aviation marker beacon crowning the tall course pylon.
  fx.shape(tipBeacon, {
    name: 'beacon',
    dur: PERIOD,
    pos: [0, topY + 0.02, zFront + 0.02],
    facing: 'upright',
    size: 0.24 + 0.08 * Math.min(1.5, glow),
    color: 'accent',
    color2: own('beacon') ? 'primary' : 'core',
    alpha: 1,
    glow: soft ? 0.92 : 0.14,
    close: { size: flat ? closeBeaconFlat : closeBeaconSoft, alpha: flat ? 1 : (e) => Math.max(0, 1 - ease.out(clamp01(e / 0.42))) },
    p: {
      pulse: (u) => clamp01(0.25 + 0.45 * climbCurve(u) + 0.75 * flashCurve(u)),
      glow,
    },
  });

  // 6. Rising slipstream sparks & buoyant air motes around the pylon (max life 1 s divides 2 s period; real negative gravity!).
  const totalRate = Math.max(1.5, fx.p.slipstream * fx.intensity * (pixel ? 0.7 : 1) * (calm ? 0.55 : 1));
  const moteSizeOver = flat
    ? keys([0, 0.45], [0.22, 1], [0.7, 0.6], [0.78, 0.46], [0.785, 0])
    : keys([0, 0.35], [0.22, 1], [0.75, 0.75], [1, 0]);
  const moteAlphaOver = flat ? fade(0, 0) : fade(0.12, 0.36);
  const moteClose = { size: keys([0, 1], [0.34, 0]) };

  fx.sprites({
    name: 'slipstream',
    dur: PERIOD,
    sprite: 'mote',
    rate: totalRate * 0.65,
    life: [0.45, 1.0],
    from: { shape: 'box', w: ringR * 1.45, h: height * 0.75, at: [0, centerY] },
    dir: Math.PI / 2,
    spread: 1.1,
    speed: [0.28, 0.82],
    drag: 1.8,
    gravity: calm ? -0.5 : -1.15,
    wobble: { amp: calm ? 0.08 : 0.2, freq: 2.8 },
    depthOffset: (p) => (p.r[3] - 0.5) * ringR * 1.25 * p.u,
    size: pixel ? [0.048, 0.078] : [0.052, 0.09],
    sizeOver: moteSizeOver,
    color: own('slipstream') ? ['primary', 'secondary'] : soft ? ['core', 'primary', 'accent'] : ['primary', 'accent'],
    alpha: soft ? 0.9 : 1,
    alphaOver: moteAlphaOver,
    glow: soft ? 0.88 : 0.14,
    close: moteClose,
  });

  fx.sprites({
    name: 'slipstream',
    dur: PERIOD,
    sprite: 'flare',
    rate: totalRate * 0.35,
    life: [0.4, 1.0],
    from: { shape: 'box', w: ringR * 1.35, h: height * 0.65, at: [0, centerY + 0.1] },
    dir: Math.PI / 2,
    spread: 1.2,
    speed: [0.2, 0.62],
    drag: 2.0,
    gravity: calm ? -0.4 : -0.95,
    depthOffset: (p) => (p.r[3] - 0.5) * ringR * 1.25 * p.u,
    size: pixel ? [0.052, 0.085] : [0.062, 0.112],
    sizeOver: flat ? keys([0, 0.3], [0.28, 1], [0.7, 0.54], [0.72, 0]) : keys([0, 0.2], [0.3, 1], [0.72, 0.75], [1, 0]),
    rot: pixel ? 0 : [0, 1.5],
    spin: pixel || calm ? 0 : [-1.8, 1.8],
    color: own('slipstream') ? ['primary', 'secondary'] : ['accent', 'secondary'],
    alpha: soft ? 0.88 : 1,
    alphaOver: moteAlphaOver,
    glow: soft ? 0.85 : 0.14,
    close: moteClose,
  });

  // Light layer moved after the sprites so every pre-existing layer keeps its original index (and particle seed).
  // Course marker light sharing the pylon part name for lit 2D/3D hosts.
  fx.light({
    name: 'pylon',
    dur: PERIOD,
    pos: [0, centerY + 0.1],
    color: 'primary',
    radius: ringR * 3.1,
    intensity: (u) => (0.42 + 0.48 * climbCurve(u) + 0.85 * flashCurve(u)) * glow,
    close: { alpha: closeAlpha },
  });

  // Course pylon marker hum + release whoosh + subtle pass-by feel.
  fx.sound('charge', { loop: true, pitch: 0.92, volume: 0.24 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.15, volume: 0.34 });
  fx.feel({ at: 1.56, shake: 0.035, zoom: 0.012 });
}

export default defineEffect({
  id: 'light.air-race-pylon-turns',
  title: 'Air Race Pylon Turns',
  category: 'light',
  use: 'A tall tapered course pylon carries painted marker rings that light up one by one from the base, hold a soft glow, and brighten for an instant as an aircraft whips round the turn. Use for racing checkpoints, turn gates or course beacons.',
  find: {
    en: [
      'air race pylon turns', 'race pylon', 'course marker', 'pylon rings',
      'turn gate', 'racing checkpoint', 'airfield beacon', 'banked turn pylon',
    ],
    zh: ['竞速标塔', '航空绕标', '赛场标柱', '光环标塔', '转弯信标', '飞行检查点'],
  },
  events: ['objective', 'ui.target', 'buff.speed'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.05,
  center: [0, CENTRE_Y],
  // At pylonHeight 2.95, ringRadius 1.32, pylonWidth 0.58, glowStrength 1.8, flashBoost 1.85.
  extentMax: 3.05,
  elemental: true,
  source: 'air-race-pylon-turns/pylon-ring-marking-glow',
  params: {
    ringRadius: {
      default: 0.82,
      min: 0.48,
      max: 1.32,
      about: 'Horizontal radius of the glowing projected marker rings and turn-wake arc around the pylon, in units.',
    },
    glowStrength: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Brightness of the sequentially lit painted stripes, marker rings and base spill.',
    },
    stripeCount: {
      default: 5,
      min: 3,
      max: 8,
      about: 'How many painted marker rings stack up the tall course pylon (rounded to a whole number).',
    },
    pylonHeight: {
      default: 2.32,
      min: 1.65,
      max: 2.95,
      about: 'Standing height of the tapered course pylon in units.',
    },
    pylonWidth: {
      default: 0.42,
      min: 0.28,
      max: 0.58,
      about: 'Base half-width of the tapered pylon column in units.',
    },
    flashBoost: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'How brightly the pylon rings flare for an instant when the aircraft rounds the turn.',
    },
    arcWidth: {
      default: 0.115,
      min: 0.05,
      max: 0.19,
      about: 'Thickness of the twin banked aircraft turn-wake arcs sweeping around the pylon.',
    },
    slipstream: {
      default: 12,
      min: 2,
      max: 30,
      about: 'Illuminated slipstream motes and glints rising around the pylon per second.',
    },
  },
  variants: {
    nightRace: {
      about: 'A vivid neon-cyan and magenta night air-race gate with wide marker rings and bright turn flashes.',
      colors: ['#3cf0ff', '#5c2dff', '#ff3ea5', '#ffffff'],
      params: { glowStrength: 1.6, flashBoost: 1.65, ringRadius: 1.15, slipstream: 24 },
    },
    dayTarmac: {
      about: 'International-orange and slate daytime airfield pylon with bold stripes and steady high-contrast glow.',
      colors: ['#ff6a1a', '#354866', '#ffd23f', '#fffaf0'],
      params: { stripeCount: 6, pylonWidth: 0.5, glowStrength: 1.25, flashBoost: 0.8 },
    },
    tightTurn: {
      about: 'A rapid, high-G hairpin turn pylon with thick twin wake arcs and brisk slipstream sparks.',
      speed: 1.35,
      params: { ringRadius: 1.05, arcWidth: 0.15, flashBoost: 1.75, slipstream: 26 },
    },
    beaconOnly: {
      about: 'A tall slender course marker holding its sequential glowing stripes without sweeping aircraft wake.',
      params: { pylonHeight: 2.75, pylonWidth: 0.32, stripeCount: 7, glowStrength: 1.3 },
      parts: { turnArc: { off: true } },
    },
  },
  build(fx) {
    buildPylon(fx, false);
  },
  reduced(fx) {
    buildPylon(fx, true);
  },
});
