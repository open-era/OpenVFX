import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dryingSunArc, mudPalmCrust } from '../../shapes/liquid-mud-crack-drying-body.ts';

type Param =
  | 'sheenGloss'
  | 'handSpread'
  | 'tighteningSpeed'
  | 'palmSize'
  | 'crackDensity'
  | 'dripCount'
  | 'flakeCount'
  | 'dustCount';

/** Total play length in seconds: wet ochre gleam, inward surface tightening & cracking, then flat dusty settle. */
const DURATION = 1.25;

/** Shared builder for full and reduced motion (`calm`: calms particle fall/swirl speed while keeping the drying arc). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { sheenGloss, handSpread, tighteningSpeed, palmSize, crackDensity, dripCount, flakeCount, dustCount } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const hotFor = (part: string, fallback: Role): Role =>
    fx.recoloured(part, true) || onLight ? fallback : 'core';

  const endAt = 1.16;
  const spreadHalf = handSpread * 0.4 * k;
  const palmHalfW = 0.56 * palmSize * k;
  const palmHalfH = 0.64 * palmSize * k;
  // Approximate time when the clay finishes tightening into dry matte plates.
  const driedAt = Math.min(0.9, Math.max(0.32, 0.14 + 0.66 / Math.max(0.5, 0.55 + 0.45 * tighteningSpeed)));

  // ---- 1. Overhead desert sun-glaze (`sunGlaze`): warm solar sheen & ray fan above the lifted cupped palms,
  // bathing the wet ochre early and fading gently as the mud cures to flat dusty earth.
  fx.shape(dryingSunArc, {
    name: 'sunGlaze',
    dur: endAt * 0.9,
    pos: [0, 0.52 * palmSize * k],
    size: [(spreadHalf + palmHalfW * 0.92), palmHalfH * 1.05],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat ? 1 : 0.9,
    glow: soft ? Math.min(0.9, 0.44 + 0.26 * sheenGloss) : 0,
    p: { gloss: sheenGloss, tighten: tighteningSpeed, solid: flat ? 1 : 0 },
  });

  // ---- 2. Pair of cupped mud-coated hands (`cuppedHands`): left & right cupped palms tilted open upward toward
  // the sun (`\  /`), visibly drawing inward and cracking into bold polygonal matte plates as the wet sheen dulls.
  const sheenRole = hotFor('cuppedHands', 'accent');
  for (const side of [-1, 1] as const) {
    fx.shape(mudPalmCrust, {
      name: 'cuppedHands',
      dur: endAt,
      pos: (u) => {
        const pull = ease.inOut(Math.min(1, Math.max(0, (u - 0.12) * tighteningSpeed)));
        const lift = ease.outCubic(Math.min(1, u * 1.6)) * 0.14 * k;
        return [side * spreadHalf * (1 - 0.14 * pull), -0.22 * k + lift];
      },
      rot: (u) => {
        const pull = ease.inOut(Math.min(1, Math.max(0, (u - 0.12) * tighteningSpeed)));
        // Positive tilt on right, negative on left -> palms open upward like a vessel catching sunlight, cupping tighter as they dry.
        return side * (0.28 - 0.1 * pull);
      },
      size: [palmHalfW, palmHalfH],
      color: 'primary',
      color2: 'secondary',
      color3: sheenRole,
      alpha: flat ? 1 : 0.98,
      glow: soft ? Math.min(0.75, 0.22 + 0.26 * sheenGloss) : 0,
      p: {
        side,
        gloss: sheenGloss,
        tighten: tighteningSpeed,
        cracks: crackDensity,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 3. Surface-tightening tension arcs (`tightenLines`): inward-drawing clay contraction ripples curling
  // gracefully around the outer cupped palm contours as moisture pulls out and the crust draws tight.
  const lineDur = Math.max(0.38, Math.min(0.74, 0.68 / (0.65 + 0.35 * tighteningSpeed)));
  const lineW = (flat ? 0.095 : 0.1) * (0.74 + 0.26 * palmSize) * k;
  const lineHead = ramp(0, 1, ease.outCubic);
  const lineTail = keys([0, 0], [0.56, 0], [1, 1]);
  const lineWidth = keys([0, lineW * 0.4], [0.42, lineW], [0.85, 0]);
  const lineTaper = (s: number): number => Math.sin(Math.min(1, s) * Math.PI) ** 0.78;

  for (const side of [-1, 1] as const) {
    for (let j = 0; j < 2; j += 1) {
      const ySign = j === 0 ? 1 : -1;
      const rOuter = palmHalfW * 1.34;
      const rInner = palmHalfW * 0.72;
      fx.ribbon({
        name: 'tightenLines',
        at: 0.14 + j * 0.05,
        dur: lineDur,
        path: (s, u) => {
          const ang = lerp(ySign * 1.15, ySign * 0.12, s);
          const rad = lerp(rOuter, rInner, ease.out(s) * (0.68 + 0.32 * u));
          return [side * (spreadHalf * 0.88 + Math.cos(ang) * rad * 0.72), Math.sin(ang) * rad * 0.92 - 0.1 * k];
        },
        head: lineHead,
        tail: lineTail,
        width: lineWidth,
        taper: lineTaper,
        color: flat ? 'accent' : ['accent', 'primary'],
        alpha: flat ? 1 : keys([0, 0], [0.28, 0.56], [0.75, 0.42], [1, 0]),
        glow: soft ? 0.62 : 0,
        segments: 14,
      });
    }
  }

  // Signal the exact moment the wet clay finishes setting into matte crust.
  fx.signal('dried', driedAt);

  // ---- 4. Early wet ochre mud drips (`wetDrips`): glossy droplets slipping off the lifted palms before the mud
  // firms, falling downward under real gravity (so `gravity: 0` floats them -> forces-kept).
  if (dripCount >= 1) {
    const dripHot = hotFor('wetDrips', 'accent');
    const dripSize: readonly [number, number] = pixel ? [0.052, 0.08] : flat ? [0.058, 0.09] : [0.072, 0.115];
    const dripSizeOver = flat
      ? keys([0, 0.55], [0.22, 1], [0.72, 0.7], [0.75, 0])
      : bump(0.24);

    fx.sprites({
      name: 'wetDrips',
      sprite: 'mote',
      at: 0.03,
      count: dripCount * n,
      emit: Math.min(0.3, driedAt * 0.45),
      life: [0.26, 0.4],
      from: { shape: 'box', w: (spreadHalf * 2 + palmHalfW * 0.8), h: palmHalfH * 0.4, at: [0, -palmHalfH * 0.72] },
      dir: Math.PI * 1.5,
      spread: 0.55,
      speed: calm ? [0.24, 0.58] : [0.42, 1.05],
      drag: 0.9,
      gravity: calm ? 4.8 : 9.0,
      size: dripSize,
      aspect: pixel ? 1 : [0.72, 1.38],
      sizeOver: dripSizeOver,
      alphaOver: flat ? fade(0, 0) : fall(0.45),
      color: flat ? 'primary' : [dripHot, 'primary', 'secondary'],
      glow: soft ? 0.72 : 0,
    });
  }

  // ---- 5. Shedding dry clay flakes (`clayFlakes`): crisp angular baked earth chips peeling free from the
  // cracking palms and tumbling downward under real gravity as the surface turns flat and matte.
  if (flakeCount >= 1) {
    const flakeHot = hotFor('clayFlakes', 'accent');
    const flakeSize: readonly [number, number] = pixel ? [0.054, 0.082] : flat ? [0.062, 0.098] : [0.075, 0.12];
    const flakeSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.7, 0.65], [0.73, 0])
      : bump(0.25);

    fx.sprites({
      name: 'clayFlakes',
      sprite: 'shard',
      at: Math.max(0.24, driedAt * 0.54),
      count: flakeCount * n,
      emit: 0.28,
      life: [0.26, 0.38],
      from: { shape: 'box', w: (spreadHalf * 2 + palmHalfW * 1.05), h: palmHalfH * 0.95, at: [0, -0.18 * k] },
      dir: Math.PI * 1.5,
      spread: 1.35,
      speed: calm ? [0.28, 0.7] : [0.55, 1.35],
      drag: 1.8,
      gravity: calm ? 2.6 : 5.2,
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-5.5, 5.5],
      size: flakeSize,
      aspect: pixel ? 1 : [1.15, 1.75],
      sizeOver: flakeSizeOver,
      alphaOver: flat ? fade(0, 0) : fall(0.46),
      color: flat ? 'accent' : [flakeHot, 'accent', 'secondary'],
      glow: soft ? 0.64 : 0,
    });
  }

  // ---- 6. Evaporating moisture & matte clay dust wisps (`dryDust`): fine desert dust curling softly upward off
  // the upper finger rims under negative buoyant gravity, keeping the cracked palms clearly visible below.
  if (dustCount >= 1) {
    const themePuff = pixel ? 0.54 : soft ? 1.05 : 0.72;
    const pScale = (0.82 * palmSize / Math.sqrt(chunk)) * themePuff * Math.sqrt(k);
    const puffOver = flat
      ? keys([0, 0.35], [0.22, 1.02], [0.66, 0.88], [0.74, 0.52], [0.75, 0])
      : keys([0, 0.28], [0.22, 1.1], [0.68, 1.02], [1, 0.3]);
    const puffAlpha = flat ? fade(0, 0) : keys([0, 0], [0.14, 0.74], [0.62, 0.64], [1, 0]);

    fx.sprites({
      name: 'dryDust',
      sprite: 'puff',
      at: Math.max(0.22, driedAt * 0.46),
      count: dustCount * n,
      emit: 0.3,
      life: [0.3, 0.42],
      from: { shape: 'box', w: (spreadHalf * 2 + palmHalfW * 0.88), h: palmHalfH * 0.42, at: [0, 0.28 * palmSize * k] },
      dir: Math.PI * 0.5,
      spread: 1.1,
      speed: calm ? [0.24, 0.5] : [0.42, 0.98],
      drag: 2.1,
      gravity: calm ? -0.8 : -1.55,
      wobble: calm ? undefined : { amp: 0.05, freq: 2.0 },
      size: [0.14 * pScale, 0.24 * pScale],
      sizeOver: puffOver,
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-1.0, 1.0],
      alpha: flat ? 1 : 0.78,
      alphaOver: puffAlpha,
      color: flat ? 'secondary' : ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.32 : 0,
    });
  }

  // ---- 7. Warm solar earth-glaze light, tactile tightening feel, and wet-to-crack audio cues.
  const glossPeak = Math.min(0.45, 0.16 / Math.max(0.5, tighteningSpeed * 0.6 + 0.4));
  fx.light({
    name: 'earthLight',
    dur: endAt,
    pos: [0, 0.22 * k],
    color: 'primary',
    intensity: keys([0, 0], [glossPeak, (calm ? 0.72 : 1.18) * (0.6 + 0.4 * sheenGloss)], [0.72, 0.35], [1, 0]),
    radius: (2.2 + 0.6 * handSpread) * k,
  });

  if (!calm) {
    fx.feel({ zoom: 0.015 });
  }
  fx.sound('sweep', { at: 0.02, pitch: 0.82, volume: 0.52 });
  fx.sound('pop', { at: driedAt * 0.68, pitch: 0.74, volume: 0.48 });
  fx.sound('pop', { at: driedAt * 0.92, pitch: 0.92, volume: 0.42 });
}

export default defineEffect({
  id: 'liquid.mud-crack-drying-body',
  title: 'Mud Crack Drying Body',
  category: 'liquid',
  kind: 'creep',
  objects: ['cuppedHands'],
  use: 'Wet ochre mud glistens across cupped hands lifted toward the sun, then dulls, tightens inward and fractures into a matte dusty crust. Place over the caster or raised hands.',
  find: {
    en: [
      'mud crack',
      'drying mud',
      'wet clay sheen',
      'ochre hands',
      'earthwright',
      'clay crust',
      'playa drying',
      'hardening mud',
      'dusty clay',
      'earth ritual',
    ],
    zh: ['泥裂干结', '湿泥反光', '陶土皲裂', '泥土收紧', '干涸龟裂', '赭石泥掌'],
  },
  events: ['charge.release', 'shield.hit', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  center: [0, 0.02],
  // At max handSpread 1.75, palmSize 1.45, all layers stay comfortably inside 2.35 while keeping reach >= 60%.
  extentMax: 2.35,
  elemental: true,
  params: {
    sheenGloss: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Brightness and intensity of the early wet ochre specular sheen and overhead solar glaze.',
    },
    handSpread: {
      default: 1.1,
      min: 0.65,
      max: 1.75,
      about: 'Horizontal separation between the pair of cupped mud-coated palms lifted toward the sun, in units.',
    },
    tighteningSpeed: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How quickly the wet mud sheen dulls, draws inward and cracks into dry matte earth plates.',
    },
    palmSize: {
      default: 1,
      min: 0.6,
      max: 1.45,
      about: 'Scale of the cupped mud palms, contracting tension arcs and rising clay dust.',
    },
    crackDensity: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Density of the tessellated drying mud-crack lattice opening across the hardened clay surface.',
    },
    dripCount: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Number of heavy wet mud droplets slipping from the cupped hands before the crust sets; 0 for none.',
    },
    flakeCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Number of crisp dried clay flakes peeling off the cracking palms as the surface turns matte; 0 for none.',
    },
    dustCount: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Number of fine dusty clay wisps rising into the warm air as the mud dries; 0 for none.',
    },
  },
  variants: {
    playaOchreRite: {
      about: 'Classic sun-baked desert ochre rite: rich burnt-sienna mud, golden wet sheen and crisp flaking clay crust.',
      colors: ['#d47b2a', '#6b3e26', '#ffe08a'],
      params: { sheenGloss: 1.45, crackDensity: 1.35, flakeCount: 24, dustCount: 16 },
    },
    saltFlatCrust: {
      about: 'Alkali white-and-slate salt playa curing: rapid crystallization, dense crack lattice and pale mineral flakes.',
      colors: ['#d8e2e8', '#526575', '#8be4ff'],
      speed: 1.2,
      params: { tighteningSpeed: 1.6, crackDensity: 1.7, handSpread: 1.45, dripCount: 0, flakeCount: 28 },
      parts: { wetDrips: { off: true } },
    },
    riverbedSilt: {
      about: 'Heavy damp riverbank clay: deep olive-umber mud, slow glossy drying, abundant wet drips and wide cupped stance.',
      colors: ['#8c7a3e', '#3b3522', '#d2f078'],
      speed: 0.84,
      params: { sheenGloss: 1.65, tighteningSpeed: 0.62, handSpread: 1.55, palmSize: 1.28, dripCount: 26, dustCount: 6 },
    },
    amberGloss: {
      about: 'A wet amber coating drips from cupped palms and loses its bright gloss as it dries.',
      colors: ['#ffbf00', '#b65304', '#ffe798'],
      speed: 0.78,
      glow: 0.12,
      params: {
        sheenGloss: 1.12, tighteningSpeed: 0.52, crackDensity: 0.5, handSpread: 1.04, palmSize: 1.2,
        dripCount: 12, flakeCount: 0, dustCount: 0,
      },
      parts: { sunGlaze: { off: true }, tightenLines: { off: true }, earthLight: { off: true }, wetDrips: { size: 1.4 } },
    },
    amberToGrey: {
      about: 'A glossy amber coating drips from cupped hands and dries to a dull grey crust.',
      colors: ['#f69c00', '#707980', '#ffd565'],
      speed: 0.78,
      glow: 0,
      params: {
        sheenGloss: 0.84, tighteningSpeed: 1.18, crackDensity: 0.5, palmSize: 1.28,
        dripCount: 10, flakeCount: 0, dustCount: 0,
      },
      parts: {
        wetDrips: { size: 1.4, colors: ['#ffb000', '#be6200', '#ffe494'] },
        sunGlaze: { off: true }, tightenLines: { off: true }, earthLight: { off: true },
      },
    },
    skySheen: {
      about: 'Wet brown mud on cupped hands catches a pale blue sky reflection as it drips.',
      colors: ['#815236', '#39271f', '#99d6ff'],
      speed: 0.72,
      glow: 0,
      params: {
        sheenGloss: 0.85, tighteningSpeed: 0.5, crackDensity: 0.5, handSpread: 1.15, palmSize: 1.4,
        dripCount: 14, flakeCount: 0, dustCount: 0,
      },
      parts: {
        cuppedHands: { colors: ['#815236', '#39271f', '#99d6ff'] },
        wetDrips: { size: 1.5, colors: ['#825237', '#39271f', '#bde5ff'] },
        sunGlaze: { off: true }, tightenLines: { off: true }, earthLight: { off: true },
      },
    },
    kilnBakedTile: {
      about: 'Quick kiln-hardened terracotta: close cupped palms, matte clay finish and warm rising dust with no wet drips.',
      colors: ['#d95836', '#5e231c', '#ffd6a5'],
      params: { sheenGloss: 0.55, handSpread: 0.78, palmSize: 0.84, tighteningSpeed: 1.55, dripCount: 0, dustCount: 22 },
      parts: { wetDrips: { off: true } },
    },
    paleDryingFront: {
      about: 'Clay pales to chalky white from the outer edges inward, with a soft pale drying front and only faint cracks.',
      colors: ['#c29a70', '#e8dfcc', '#fff3d8'],
      speed: 1.05,
      glow: 0.05,
      params: {
        sheenGloss: 0.45, tighteningSpeed: 0.52, crackDensity: 0.5, handSpread: 1.35, palmSize: 1.15,
        dripCount: 0, flakeCount: 0, dustCount: 6,
      },
      parts: {
        wetDrips: { off: true },
        clayFlakes: { off: true },
        tightenLines: { colors: ['#ffe9c2', '#fff2d6'], size: 1.45 },
      },
    },
    wetClayGrey: {
      about: 'Glossy wet clay on cupped hands loses its sheen as the surface pales evenly to a flat pale grey crust.',
      colors: ['#877a68', '#d4d8db', '#eceff1'],
      speed: 0.86,
      glow: 0.03,
      params: {
        sheenGloss: 1.12, tighteningSpeed: 0.68, crackDensity: 0.9, handSpread: 1.22, palmSize: 1.08,
        dripCount: 10, flakeCount: 13, dustCount: 10,
      },
      parts: {
        wetDrips: { colors: ['#877a68', '#6b6155', '#dce0e3'] },
        clayFlakes: { colors: ['#e1e4e7', '#d4d8db', '#f0f2f4'] },
        dryDust: { colors: ['#d4d8db', '#e0e3e6', '#eef0f2'] },
      },
    },
  },
  source: 'mud-crack-drying-body/ochre-wet-sheen-hands',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
