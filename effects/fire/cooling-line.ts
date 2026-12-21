import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Rgb, Role, Vec2 } from '../../core/index.ts';
import { coolingBloom, coolingCore, coolingCrust, moltenTip } from '../../shapes/cooling-line.ts';

type Params = 'length' | 'width' | 'curve' | 'tipSize' | 'coolSpeed' | 'roughness' | 'sparks' | 'smoke';

const DURATION = 2.0;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared by normal and reduced-motion builds so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const len = fx.p.length;
  const halfLen = len * 0.5;
  const width = fx.p.width;
  const curve = fx.p.curve;
  const tipR = fx.p.tipSize;
  const coolSpeed = fx.p.coolSpeed;
  const rough = fx.p.roughness;
  const sparkCount = fx.p.sparks;
  const smokeCount = fx.p.smoke;
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const flatScale = pix ? 1.12 : flat ? 1.08 : 1;

  // On light backdrops some themes invert core to deep ink; use accent for hot centres unless part-recoloured.
  const hotCore: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.primary) ? 'core' : 'accent';
  const lineCoreRole: Role = fx.recoloured('coreLine', true) ? 'primary' : hotCore;
  const tipCoreRole: Role = fx.recoloured('tip', true) ? 'primary' : hotCore;

  // Quad sizing leaves generous room around the curved line, rough crust and heat bloom so nothing clips.
  const quadH = Math.max(0.9, Math.abs(curve) + width * 1.9 + 0.42);
  const quadW = Math.max(1.25, halfLen + width * 1.5 + 0.48);
  const halfLenUv = halfLen / quadH;
  const curveUv = curve / quadH;
  const crustWidthUv = (width * 1.12 * flatScale) / quadH;
  const coreWidthUv = (width * 0.86 * flatScale) / quadH;
  const bloomSpreadUv = ((soft ? width * 1.95 + 0.26 : width * 1.35 + 0.14) * flatScale) / quadH;

  // Timeline: fast incandescent trace -> cooling wave from red/hot to grey crust -> clean shrink to zero.
  const traceDur = calm ? 0.36 : 0.26;
  const coolSpan = 1.44 / Math.max(0.45, coolSpeed);
  const coolStart = traceDur * 0.65;

  const progressAt = (tSec: number): number => ease.outCubic(clamp01(tSec / traceDur));
  const coolAt = (tSec: number): number => {
    const raw = clamp01((tSec - coolStart) / coolSpan);
    return ease.out(raw);
  };

  // Position and tangent along the curved line path.
  const pointAt = (s: number): Vec2 => [lerp(-halfLen, halfLen, s), curve * Math.sin(s * Math.PI)];
  const angleAt = (s: number): number => Math.atan2(curve * Math.PI * Math.cos(s * Math.PI), Math.max(0.2, len));

  // ---- 1. Radiant heat bloom behind the hot line (recedes as the line cools to grey) + synced light.
  const bloomDur = 1.56;
  fx.shape(coolingBloom, {
    name: 'bloom',
    at: 0,
    dur: bloomDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : onLight ? 0.34 : 0.94,
    alpha: flat ? 1 : keys([0, 0.25], [0.12, 0.92], [0.58, 0.62], [0.85, 0.12], [0.94, 0], [1, 0]),
    p: {
      halfLen: halfLenUv,
      spread: (u) => bloomSpreadUv * keys([0, 0.65], [0.16, 1.05], [0.66, 0.72], [0.84, 0.16], [0.92, 0], [1, 0])(u),
      curve: curveUv,
      progress: (u) => progressAt(u * bloomDur),
      cool: (u) => coolAt(u * bloomDur),
    },
  });

  fx.light({
    name: 'bloom',
    at: 0,
    dur: bloomDur,
    pos: [halfLen * 0.25, curve * 0.5],
    color: 'primary',
    intensity: (u) => (1.15 - 0.85 * coolAt(u * bloomDur)) * keys([0, 0.4], [0.15, 1], [0.82, 0.25], [1, 0])(u),
    radius: Math.max(2.0, len * 0.95),
  });

  // ---- 2. Solidifying cooling crust: turns from warm ember edges into dull ash-grey slag before shrinking cleanly.
  const crustDur = 1.88;
  const crustRecoloured = fx.recoloured('crust');
  const crustOwnColour = fx.recoloured('crust', true);
  // Default cools to neutral ash-grey; whole-effect recolour keeps smoky cool grey; part-only recolour stays saturated.
  const ashMix = crustOwnColour ? 0 : crustRecoloured ? 0.78 : 0.94;

  fx.shape(coolingCrust, {
    name: 'crust',
    at: 0,
    dur: crustDur,
    size: [quadW, quadH],
    color: 'secondary',
    color2: crustRecoloured ? 'primary' : 'dark',
    color3: crustRecoloured ? 'accent' : 'light',
    glow: flat ? 0 : 0.14,
    alpha: flat ? 1 : keys([0, 0.4], [0.08, 1], [0.76, 0.96], [0.87, 0.36], [0.93, 0], [1, 0]),
    p: {
      halfLen: halfLenUv,
      width: crustWidthUv,
      curve: curveUv,
      rough,
      progress: (u) => progressAt(u * crustDur),
      cool: (u) => coolAt(u * crustDur),
      ash: ashMix,
      closeScale: keys([0, 0.5], [0.06, 1], [0.76, 1], [0.85, 0.38], [0.9, 0], [1, 0]),
    },
  });

  // ---- 3. Incandescent glowing core line: blazes bright hot, then narrows and fractures as it cools to grey.
  const coreDur = 1.66;
  fx.shape(coolingCore, {
    name: 'coreLine',
    at: 0,
    dur: coreDur,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: lineCoreRole,
    glow: flat ? 0 : onLight ? 0.42 : 0.98,
    alpha: flat ? 1 : keys([0, 0.65], [0.08, 1], [0.68, 0.9], [0.86, 0.25], [0.93, 0], [1, 0]),
    p: {
      halfLen: halfLenUv,
      width: (u) => coreWidthUv * keys([0, 0.72], [0.1, 1.06], [0.72, 0.78], [0.84, 0.16], [0.9, 0], [1, 0])(u),
      curve: curveUv,
      rough,
      progress: (u) => progressAt(u * coreDur),
      cool: (u) => coolAt(u * coreDur),
      bloom: soft ? 0.92 : 0,
    },
  });

  // ---- 4. Glowing molten tip riding the leading end of the line, holding hot and cooling from molten to deep red/ash.
  const tipDur = 1.84;
  const tipQuad = tipR * 1.85;
  const tipTraceU = traceDur / tipDur;
  const tipOwnColour = fx.recoloured('tip', true);
  const tipAsh = tipOwnColour ? 0 : fx.recoloured('tip') ? 0.62 : 0.88;
  fx.shape(moltenTip, {
    name: 'tip',
    at: 0,
    dur: tipDur,
    pos: (u) => pointAt(ease.outCubic(clamp01(u / tipTraceU))),
    rot: (u) => angleAt(ease.outCubic(clamp01(u / tipTraceU))),
    size: tipQuad,
    color: 'primary',
    color2: 'accent',
    color3: tipCoreRole,
    glow: flat ? 0 : onLight ? 0.45 : 1.0,
    alpha: flat ? 1 : keys([0, 0.75], [0.08, 1], [0.76, 0.95], [0.87, 0.3], [0.93, 0], [1, 0]),
    p: {
      radius: keys([0, 0.38], [0.08, 0.54], [0.22, 0.55], [0.76, 0.48], [0.85, 0.18], [0.9, 0], [1, 0]),
      cool: (u) => clamp01(coolAt(u * tipDur) * (tipOwnColour ? 0.84 : 1.0)),
      crust: 0.6,
      ash: tipAsh,
      bloom: soft ? 0.92 : 0,
    },
  });

  // ---- 5. Hot sparks snapping off the line and molten tip, arcing down under real gravity + wind.
  if (sparkCount > 0) {
    const lineSparks = Math.max(1, Math.round(sparkCount * 0.58 * n));
    const tipSparks = Math.max(1, Math.round(sparkCount * 0.42 * n));
    const sparkSizeOver = pix
      ? keys([0, 0.68], [0.16, 1], [0.72, 0.78], [1, 0])
      : keys([0, 0.58], [0.15, 1], [0.76, 0.72], [1, 0]);
    const sparkAlphaOver = pix ? undefined : fade(0.05, 0.32);

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.02,
      count: lineSparks,
      emit: calm ? 0.55 : 0.46,
      life: [0.26, 0.48],
      from: { shape: 'line', from: [-halfLen * 0.92, curve * 0.3], to: [halfLen * 0.92, curve * 0.3] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 0.82,
      speed: calm ? [0.9, 1.9] : [1.5, 3.2],
      gravity: 5.4,
      drag: 1.4,
      size: [0.068, 0.115],
      aspect: [2.2, 4.2],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['primary', 'secondary', 'secondary'],
      glow: flat ? 0 : 0.98,
    });

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: traceDur * 0.65,
      count: tipSparks,
      emit: calm ? 0.44 : 0.36,
      life: [0.24, 0.46],
      from: { shape: 'disc', r: Math.max(0.12, tipR * 0.42), at: [halfLen, 0] },
      dir: Math.PI * 0.32,
      spread: Math.PI * 0.95,
      speed: calm ? [0.9, 2.0] : [1.5, 3.3],
      gravity: 5.0,
      drag: 1.5,
      size: [0.068, 0.118],
      aspect: [2.2, 3.9],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 1.0,
    });
  }

  // ---- 6. Thin cooling smoke wisps rising off the line under buoyant negative gravity as heat fades to grey.
  if (smokeCount > 0) {
    const puffSizeOver = flat
      ? keys([0, 0.35], [0.22, 1], [0.68, 0.68], [0.88, 0.22], [1, 0])
      : keys([0, 0.35], [0.28, 1], [0.82, 1.28], [1, 0.72]);
    const puffAlphaOver = pix ? undefined : flat ? fade(0.06, 0.14) : fade(0.16, 0.44);
    const smokeCol: Role[] = fx.recoloured('smoke') ? ['secondary', 'accent'] : ['secondary', 'light'];

    fx.sprites({
      name: 'smoke',
      sprite: 'puff',
      at: 0.22,
      count: Math.max(1, Math.round(smokeCount * n)),
      emit: 0.92,
      life: [0.42, 0.66],
      from: { shape: 'line', from: [-halfLen * 0.9, curve * 0.32], to: [halfLen * 0.92, curve * 0.32] },
      dir: Math.PI * 0.5,
      spread: 0.46,
      speed: [0.34, 0.78],
      gravity: -1.75,
      drag: 1.7,
      wobble: calm ? undefined : { amp: 0.09, freq: 2.6 },
      size: [0.115, 0.21],
      sizeOver: puffSizeOver,
      alphaOver: puffAlphaOver,
      color: smokeCol,
      alpha: flat ? 1 : 0.42,
      glow: 0,
    });
  }

  // ---- Feel and sound: initial searing sweep, hot crackle, soft cooling hiss.
  fx.feel({ shake: 0.08 });
  fx.sound('sweep', { at: 0, volume: 0.52, pitch: 1.32 });
  fx.sound('sparkle', { at: 0.16, volume: 0.32, pitch: 0.88 });
  fx.sound('whoosh', { at: 0.78, volume: 0.24, pitch: 0.56 });
}

export default defineEffect({
  id: 'fire.cooling-line',
  title: 'Cooling glowing line',
  category: 'fire',
  use: 'A freshly seared glowing line or molten seam that cools from incandescent hot red into dull ash-grey crust with sparks and rising heat smoke. Place along a cut, weld or heated edge.',
  find: {
    en: [
      'glowing red line cooling grey',
      'glowing line cooling',
      'cooling red line',
      'hot line cooling to grey',
      'molten seam cooling',
      'cooling weld line',
      'laser cut cooling',
      'glowing molten tip cooling red',
      'molten tip cooling',
      'red hot seam',
    ],
    zh: ['红热冷却线', '发光红线变灰', '熔融冷却缝', '激光切口冷却', '熔融尖端冷却变红', '焊缝冷却'],
  },
  events: ['attack.slash', 'bullet.impact'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [0, 0.22],
  // Max length 3.8 (half 1.9) + tipSize 0.82 + bloom/sparks reach ~3.45; rising smoke at max curve 0.55 reaches ~3.1.
  extentMax: 3.6,
  elemental: true,
  kind: 'rim',
  objects: [],
  params: {
    length: { default: 3.0, min: 1.0, max: 3.8, about: 'Length of the glowing cooling line, in units.' },
    width: { default: 0.3, min: 0.12, max: 0.52, about: 'Thickness of the heated line and its cooling crust, in units.' },
    curve: { default: 0.14, min: -0.55, max: 0.55, about: 'Upward or downward bow along the line; 0 draws a straight line.' },
    tipSize: { default: 0.22, min: 0.12, max: 0.82, about: 'Radius of the glowing molten tip at the leading end of the line, in units.' },
    coolSpeed: { default: 1.0, min: 0.55, max: 1.65, about: 'How fast the incandescent glow cools into dull grey crust along the line.' },
    roughness: { default: 0.72, min: 0.1, max: 1.5, about: 'How jagged and fractured the cooling slag crust and ember veins look.' },
    sparks: { default: 18, min: 0, max: 36, about: 'Hot sparks snapping off the line as it ignites and cools; 0 for none.' },
    smoke: { default: 14, min: 0, max: 28, about: 'Cooling smoke wisps rising from the line as it turns grey; 0 for none.' },
  },
  variants: {
    moltenTip: {
      about: 'A glowing molten tip at the front of a heated rod that cools from white-hot orange down to deep glowing red.',
      colors: ['#ff4a14', '#a81208', '#ffd24d'],
      params: { length: 1.55, width: 0.28, curve: 0, tipSize: 0.68, coolSpeed: 0.74, roughness: 0.55, sparks: 22, smoke: 10 },
      parts: {
        crust: { colors: ['#a61408', '#5c0804', '#d92b12'] },
        tip: { colors: ['#d61a0c', '#ff881a', '#fff49c'] },
      },
    },
    laserCut: {
      about: 'A razor-thin glowing red laser score that flashes bright and cools swiftly into a dark grey seam.',
      colors: ['#ff2424', '#7a1212', '#ff8c66'],
      speed: 1.25,
      params: { length: 3.6, width: 0.14, curve: 0, tipSize: 0.16, coolSpeed: 1.48, roughness: 0.25, sparks: 28, smoke: 8 },
    },
    razorHairline: {
      about: 'A razor leaves a straight, glowing silver-blue hairline that fades without smoke or sparks.',
      colors: ['#3989ec', '#2543ae', '#c1efff'],
      glow: 0.7,
      params: { length: 3.8, width: 0.12, curve: 0, coolSpeed: 0.55, roughness: 0.1, sparks: 0, smoke: 0 },
      parts: {
        crust: { colors: ['#3854b5', '#1f3994', '#5089ed'] },
        tip: { off: true },
        bloom: { off: true },
      },
    },
    weldBead: {
      about: 'A thick, arched glowing orange-red weld bead with heavy sparks and rising smoke that hardens into rough grey slag.',
      colors: ['#ff621a', '#8c1d0c', '#ffe47a'],
      params: { length: 2.9, width: 0.46, curve: 0.38, tipSize: 0.42, coolSpeed: 0.85, roughness: 1.35, sparks: 30, smoke: 22 },
    },
    plasmaScar: {
      about: 'A searing cyan and violet plasma slash bowing downward that flickers and cools into a dull smoky seam.',
      colors: ['#38e8ff', '#5c24d9', '#ff5ce6'],
      params: { length: 3.2, width: 0.24, curve: -0.32, tipSize: 0.32, coolSpeed: 1.15, roughness: 0.9, sparks: 20, smoke: 14 },
    },
    emberCrack: {
      about: 'A slow-cooling crimson ember seam with minimal tip flare, lingering heat veins and quiet drifting smoke.',
      colors: ['#e62e19', '#6e0e08', '#ff9933'],
      speed: 0.8,
      params: { length: 2.6, width: 0.32, curve: 0.24, tipSize: 0.14, coolSpeed: 0.6, roughness: 1.25, sparks: 0, smoke: 18 },
      parts: { bloom: { off: true } },
    },
    goldMetal: {
      about: 'A sleek glowing gold line etched across dark brushed metal with a warm metallic sheen and fine sparks.',
      colors: ['#ffc824', '#4d5866', '#fff2a6'],
      glow: 1.15,
      params: { length: 3.4, width: 0.2, curve: 0.12, tipSize: 0.14, coolSpeed: 0.6, roughness: 0.2, sparks: 8, smoke: 0 },
      parts: {
        crust: { colors: ['#525e6b', '#2b323b', '#9aa8b8'] },
        coreLine: { colors: ['#ffd033', '#ff9d00', '#fff8cc'] },
        tip: { colors: ['#ffbe1a', '#ffe066', '#fffbe0'] },
      },
    },
    concreteReflection: {
      about: 'A dim, soft amber weld glow mirrored across a rough grey concrete slab that fades without sparks or smoke.',
      colors: ['#e6a25c', '#8a7a68', '#ffe0b8'],
      glow: 0.48,
      params: { length: 3.3, width: 0.44, curve: 0.08, tipSize: 0.12, coolSpeed: 0.6, roughness: 1.15, sparks: 0, smoke: 0 },
      parts: {
        bloom: { colors: ['#e2a468', '#8a6a52', '#ffe0b8'], opacity: 0.5 },
        crust: { colors: ['#8d8780', '#4d4a46', '#b0aaa1'], glow: 0.5 },
        coreLine: { colors: ['#e6a25c', '#b36a35', '#ffe2b8'], opacity: 0.72, glow: 0.6 },
        tip: { off: true },
      },
    },
    foamKerfScorch: {
      about: 'A matte brown scorched kerf slowly browning along a rough porous foam cut edge, with no molten glow or sparks.',
      colors: ['#99552b', '#4a2610', '#a9683a'],
      speed: 0.75,
      glow: 0.15,
      params: { length: 3.2, width: 0.46, curve: 0.1, tipSize: 0.12, coolSpeed: 0.55, roughness: 1.5, sparks: 0, smoke: 3 },
      parts: {
        bloom: { off: true },
        crust: { colors: ['#99552b', '#4a2610', '#a9683a'], glow: 0.35 },
        coreLine: { off: true },
        tip: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
