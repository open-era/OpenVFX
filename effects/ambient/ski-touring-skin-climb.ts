import { bump, clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { adhesiveGlueStripe, climbingSkinStrip, glueTubeNozzle } from '../../shapes/ambient-ski-touring-skin-climb.ts';

type Params =
  | 'glueBeadSize'
  | 'stripeLength'
  | 'sheenStrength'
  | 'spreadWidth'
  | 'coolRate'
  | 'squeezeSpeed'
  | 'skinWidth'
  | 'frostMotes';

const DURATION = 1.25;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const beadSize = fx.p.glueBeadSize;
  const L = fx.p.stripeLength;
  const sheen = fx.p.sheenStrength;
  const spread = fx.p.spreadWidth;
  const coolRate = fx.p.coolRate;
  const spd = fx.p.squeezeSpeed;
  const skinW = fx.p.skinWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Timing phases: 1) squeeze bead left-to-right along nylon edge, 2) spread & cool from glossy to matte, 3) clean retract.
  const extrudeEnd = clamp01(0.56 / Math.pow(spd, 0.45));
  const holdEnd = Math.min(0.82, Math.max(0.7, extrudeEnd + 0.2));
  const mainDur = DURATION * 0.92;

  const quadW = L * 0.78 * (0.92 + 0.08 * k);
  const quadH = Math.max(skinW * 1.65, L * 0.36) * (0.92 + 0.08 * k);
  const stripHalfH = Math.min(0.5, Math.max(0.24, (skinW / Math.max(quadH, 0.1)) * 0.82));

  const extrudeCurve = (u: number): number => {
    const t = clamp01(u / Math.max(extrudeEnd, 0.16));
    return calm ? ease.outCubic(t) : ease.inOut(t);
  };
  const coolAgeCurve = (u: number): number => {
    if (u <= extrudeEnd * 0.35) return 0;
    return clamp01((u - extrudeEnd * 0.35) / Math.max(holdEnd - extrudeEnd * 0.35, 0.2));
  };
  const closeCurve = (u: number): number => {
    if (u <= holdEnd) return 0;
    return ease.inCubic(clamp01((u - holdEnd) / (0.95 - holdEnd)));
  };

  // World-space x of the advancing glue bead tip along the skin strip.
  const headX = (u: number): number => (-0.58 + 1.16 * extrudeCurve(u)) * quadW;
  const edgeYWorld = 0.025 * quadW;

  // ---- 1. Soft morning-light gloss bloom gliding behind the freshly squeezed adhesive (soft themes only, inside glueStripe part)
  if (soft) {
    fx.shape(glow, {
      name: 'glueStripe',
      dur: mainDur * 0.9,
      pos: (u) => [headX(u) * 0.75, edgeYWorld],
      size: [quadW * 0.65, quadH * 0.8],
      color: 'primary',
      color2: 'accent',
      glow: 0.85,
      alpha: (u) => 0.36 * Math.min(1.4, sheen) * keys([0, 0.25], [0.2, 1], [extrudeEnd + 0.12, 0.65], [0.94, 0])(u),
      p: { power: 1.9 },
    });
  }

  // ---- 2. Woven nylon climbing skin strip with stitched edge & ski-tip bail clip
  fx.shape(climbingSkinStrip, {
    name: 'skinStrip',
    dur: mainDur,
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.26 : 0.06,
    alpha: flat ? 1 : keys([0, 0.55], [0.06, 1], [holdEnd, 0.95], [0.95, 0]),
    p: {
      close: closeCurve,
      stripHalfH,
    },
  });

  // ---- 3. Squeezed bead of tacky adhesive spreading into a glossy ribbon and turning dull matte as it cools
  fx.shape(adhesiveGlueStripe, {
    name: 'glueStripe',
    dur: mainDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.62 : 0.14,
    alpha: flat ? 1 : keys([0, 0.5], [0.06, 1], [holdEnd, 0.96], [0.96, 0]),
    p: {
      extrude: extrudeCurve,
      beadSize,
      spread,
      sheen,
      coolRate,
      coolAge: coolAgeCurve,
      close: closeCurve,
    },
  });

  // ---- 4. Angled squeeze-tube applicator nozzle gliding along the advancing bead, then lifting away cleanly
  const nozzleDur = Math.min(mainDur * 0.86, mainDur * (extrudeEnd + 0.22));
  const nozzleSize = Math.min(1.05, Math.max(0.62, L * 0.28 + beadSize * 0.1)) * (0.92 + 0.08 * k);
  fx.shape(glueTubeNozzle, {
    name: 'nozzle',
    dur: nozzleDur,
    pos: (u) => {
      const mainU = (u * nozzleDur) / mainDur;
      const liftOff = u > 0.72 ? ease.outCubic((u - 0.72) / 0.28) * 0.28 : 0;
      return [headX(mainU) + nozzleSize * 0.24, edgeYWorld + nozzleSize * 0.42 + liftOff];
    },
    size: nozzleSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.36 : 0.08,
    alpha: flat ? 1 : keys([0, 0.6], [0.08, 1], [0.76, 0.92], [0.94, 0]),
    p: {
      squeeze: (u) => (u < 0.72 ? 0.85 + 0.15 * Math.sin(u * 14) : 0),
      close: (u) => (u <= 0.74 ? 0 : ease.inCubic(clamp01((u - 0.74) / 0.22))),
    },
  });

  // ---- 5. Liquid-gloss specular sheen ribbon riding the wet cooling wave crest along the adhesive stripe
  const sheenDur = Math.min(mainDur * 0.9, mainDur * (extrudeEnd + 0.28 / Math.sqrt(coolRate)));
  const sheenW = (0.045 + 0.032 * beadSize * Math.min(1.5, sheen)) * (calm ? 0.65 : 1) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'sheen',
    at: 0.03,
    dur: sheenDur,
    segments: 22,
    path: (s) => {
      const cx = -0.58 + 1.16 * s;
      const y = (0.025 + 0.018 * Math.sin(cx * 9.5 + 1.2)) * quadW + 0.028 * beadSize;
      return [cx * quadW, y];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.62)),
    tail: (u) => ease.inCubic(clamp01((u - 0.16 / Math.sqrt(coolRate)) / 0.76)),
    width: (u) => sheenW * keys([0, 0.25], [0.2, 1], [0.74, 0.55], [0.92, 0])(u),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.7,
    color: ['accent', 'core', 'primary'],
    alpha: flat ? 1 : keys([0, 0.2], [0.15, 0.92], [0.74, 0.62], [0.94, 0]),
    glow: 0.92,
  });

  // ---- 6. Cool trailhead solvent/warm-glue vapour lifting softly off the fresh stripe (negative buoyancy gravity)
  const puffSizeOver = pix ? keys([0, 0.38], [0.2, 1], [0.72, 0.6], [1, 0]) : keys([0, 0.28], [0.22, 1], [1, 0.25]);
  fx.sprites({
    name: 'coolVapour',
    sprite: 'puff',
    at: 0.05,
    emit: Math.min(0.46, Math.max(0.22, mainDur * extrudeEnd * 0.78)),
    count: Math.round((8 + 6 * beadSize) * fx.intensity),
    life: [0.24, 0.42],
    from: { shape: 'line', from: [-0.55 * quadW, edgeYWorld], to: [0.55 * quadW, edgeYWorld] },
    dir: UP,
    spread: 1.4,
    speed: [0.25, 0.65],
    gravity: -1.15,
    drag: 2.3,
    size: [0.075, 0.135],
    sizeOver: puffSizeOver,
    alphaOver: pix ? undefined : fade(0.14, 0.42),
    color: ['primary', 'secondary'],
    glow: 0.35,
  });

  // ---- 7. Crisp glossy specular flecks & cold edge sparks popping off the extruded bead (positive falling gravity)
  const sparkSizeOver = pix ? keys([0, 0.52], [0.2, 1], [0.74, 0.55], [1, 0]) : fall(0.28);
  fx.sprites({
    name: 'frostFlecks',
    sprite: 'spark',
    at: 0.05,
    emit: Math.max(0.24, mainDur * extrudeEnd * 0.95),
    count: Math.round((10 + 6 * sheen) * fx.intensity),
    life: [0.2, 0.38],
    from: { shape: 'line', from: [-0.52 * quadW, edgeYWorld], to: [0.56 * quadW, edgeYWorld] },
    dir: UP,
    spread: 2.2,
    speed: [0.55, 1.35],
    gravity: 2.9,
    drag: 2.5,
    size: [0.048, 0.08],
    aspect: [2.0, 3.4],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: pix ? undefined : fade(0.08, 0.34),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 8. Drifting alpine trailhead snow/frost motes floating around the skin prep (0 for none)
  if (fx.p.frostMotes >= 1) {
    const moteSizeOver = pix ? keys([0, 0.35], [0.18, 1], [0.72, 0.6], [1, 0]) : keys([0, 0.2], [0.2, 1], [1, 0.22]);
    fx.sprites({
      name: 'snowMotes',
      sprite: 'mote',
      at: 0.06,
      emit: 0.32,
      count: fx.p.frostMotes * fx.intensity,
      life: [0.34, 0.52],
      from: { shape: 'box', w: quadW * 1.45, h: quadH * 1.15, at: [0, 0.12] },
      dir: -UP,
      spread: 1.8,
      speed: [0.18, 0.52],
      gravity: 0.95,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.11, freq: 1.4 },
      size: [0.052, 0.098],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- 9. Glossy morning light & tactile squeeze/cooling audio
  fx.light({
    name: 'light',
    dur: mainDur,
    pos: [0, 0.1],
    color: 'primary',
    intensity: (u) => 1.0 * Math.min(1.5, sheen) * bump(Math.min(0.55, extrudeEnd))(u),
    radius: L * 1.3 + 1,
  });

  fx.sound('whoosh', { at: 0.04, volume: 0.45, pitch: 1.05 + 0.2 * spd });
  fx.sound('sweep', { at: Math.max(0.12, mainDur * extrudeEnd * 0.4), volume: 0.42, pitch: 1.18 });
  fx.sound('sparkle', { at: mainDur * extrudeEnd, volume: 0.32, pitch: 1.25 });
}

export default defineEffect({
  id: 'ambient.ski-touring-skin-climb',
  title: 'Ski Touring Skin Climb',
  category: 'ambient',
  kind: 'creep',
  objects: ['nozzle', 'skinStrip'],
  source: 'ski-touring-skin-climb/touring-skin-glue-stripe',
  use: 'A bead of tacky adhesive is squeezed along the nylon edge of a climbing skin, spreading into a glossy ribbon that turns matte as it cools; play along the ski base during trailhead prep.',
  find: {
    en: [
      'ski touring',
      'climbing skin',
      'skin glue',
      'adhesive stripe',
      'glue bead',
      'ski prep',
      'klister wax',
      'backcountry ski',
    ],
    zh: ['滑雪登山', '攀登皮', '止滑胶条', '涂胶', '雪板打蜡', '户外滑雪'],
  },
  events: ['ui.ready', 'pickup.item', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.1],
  // At stripeLength 3.8, skinWidth 0.95, glueBeadSize 1.8, spreadWidth 1.75 and frostMotes 36, skin quad (2.96) and nozzle/motes stay within 3.65 units.
  extentMax: 3.65,
  elemental: true,
  params: {
    glueBeadSize: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Thickness of the squeezed adhesive bead and the glossy ribbon it spreads into along the nylon edge.',
    },
    stripeLength: {
      default: 2.6,
      min: 1.5,
      max: 3.8,
      about: 'Length of the climbing skin strip and extruded adhesive stripe along +x in units.',
    },
    sheenStrength: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Brightness of the wet liquid-gloss sheen before the adhesive cools matte to the touch.',
    },
    spreadWidth: {
      default: 1,
      min: 0.4,
      max: 1.75,
      about: 'How widely the tacky adhesive bead flattens outward into a smooth ribbon behind the nozzle.',
    },
    coolRate: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How quickly the freshly squeezed glossy ribbon cools and turns matte behind the applicator.',
    },
    squeezeSpeed: {
      default: 1,
      min: 0.6,
      max: 1.65,
      about: 'How briskly the tube nozzle travels down the climbing skin edge laying the stripe.',
    },
    skinWidth: {
      default: 0.62,
      min: 0.38,
      max: 0.95,
      about: 'Half-width of the woven nylon climbing skin strip in units.',
    },
    frostMotes: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Cold trailhead frost motes drifting around the climbing skin prep; 0 for none.',
    },
  },
  variants: {
    alpineDawn: {
      about: 'Crisp morning trailhead prep: bright glacier-gold adhesive stripe spreading across slate-blue nylon with vivid gloss sheen and frost motes.',
      colors: ['#ffcf54', '#2b4266', '#9ae8ff', '#ffffff'],
      params: { sheenStrength: 1.6, frostMotes: 28, spreadWidth: 1.25 },
    },
    heavyReglue: {
      about: 'Thick backcountry repair bead: heavy amber resin squeezed slowly into a wide tacky ribbon with warm vapour and rich sheen.',
      colors: ['#ff8c2e', '#3d2438', '#ffe078', '#fff7db'],
      params: { glueBeadSize: 1.65, spreadWidth: 1.65, squeezeSpeed: 0.68, coolRate: 0.62, stripeLength: 3.3 },
    },
    quickPatch: {
      about: 'Fast compact trailside touch-up: narrow short mint-teal stripe laid briskly with quick matte cooling, no vapour and no frost motes.',
      colors: ['#4ce6b8', '#22384a', '#b8fff0', '#ffffff'],
      params: { stripeLength: 1.8, glueBeadSize: 0.68, squeezeSpeed: 1.55, coolRate: 1.65, frostMotes: 0 },
      parts: { coolVapour: { off: true } },
    },
    coldKlister: {
      about: 'Sub-zero violet-silver klister wax stripe: icy high-gloss ribbon cooling rapidly across a broad midnight-blue skin with drifting snow specks.',
      colors: ['#b57cff', '#1f2854', '#7ce8ff', '#ffffff'],
      params: { skinWidth: 0.85, sheenStrength: 1.75, coolRate: 1.55, frostMotes: 32 },
      speed: 0.88,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
