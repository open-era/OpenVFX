import { clamp01, defineEffect, keys, lerp, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { sawGrip, sawInlay, sawSteel } from '../../shapes/serrated-blade-pulse.ts';

const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function bladeOutline(teeth: number, bite: number, breadth: number): readonly Vec2[] {
  const out: Vec2[] = [
    [-0.54, -0.142 * breadth],
    [-0.42, -0.142 * breadth],
  ];
  const dx = 1.1 / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const x0 = -0.42 + i * dx;
    out.push([x0 + 0.25 * dx, (-0.142 - bite) * breadth]);
    out.push([x0 + dx, -0.142 * breadth]);
  }
  out.push([0.965, 0.137 * breadth]);
  out.push([0.72, 0.207 * breadth]);
  out.push([-0.54, 0.174 * breadth]);
  return out;
}

function guardOutline(breadth: number): readonly Vec2[] {
  const out: Vec2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i += 1) {
    const y = lerp(-0.32, 0.32, i / steps);
    const h = Math.abs(y);
    out.push([-0.533 + 0.85 * y * h + (0.063 - 0.09 * h), y * breadth]);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const y = lerp(-0.32, 0.32, i / steps);
    const h = Math.abs(y);
    out.push([-0.533 + 0.85 * y * h - (0.063 - 0.09 * h), y * breadth]);
  }
  return out;
}

export default defineEffect({
  id: 'arcane.serrated-blade-pulse',
  title: 'Serrated blade pulse',
  category: 'arcane',
  use: 'Center on an enchanted weapon while its attack buff is active to send pulses down the wavy marks on its saw edge.',
  find: {
    en: ['serrated blade pulsing wavy marks', 'sawtooth sword', 'rippling blade markings', 'enchanted knife', 'glowing wavy inlay'],
    zh: ['锯齿刀波纹脉动', '剑身波浪纹', '发光刀纹', '附魔锯齿剑'],
  },
  events: ['buff.attack'],
  timing: 'loop', duration: 2, attack: 0.12, release: 0.4,
  extent: 2.3, center: [0, 0.72], extentMax: 2.85,
  kind: 'pathpulse', objects: ['blade', 'hilt'], elemental: true,
  params: {
    length: { default: 4.5, min: 3.2, max: 5.6, about: 'Overall length of the weapon in game units.' },
    breadth: { default: 1, min: 0.78, max: 1.26, about: 'Width of the steel, grip and engraved channel.' },
    teeth: { default: 8, min: 5, max: 12, about: 'Number of teeth between the guard and the point.' },
    bite: { default: 0.125, min: 0.08, max: 0.19, about: 'How far the saw teeth project below the bevel.' },
    bends: { default: 3.6, min: 2, max: 5, about: 'Waves along the twin grooves.' },
    curl: { default: 0.048, min: 0.025, max: 0.064, about: 'Height of a ripple across the steel.' },
    weight: { default: 0.021, min: 0.014, max: 0.029, about: 'Thickness of the luminous cuts.' },
    crest: { default: 0.26, min: 0.16, max: 0.4, about: 'Span of each pulse along the inlay.' },
    beats: { default: 2, min: 1, max: 4, about: 'Pulses from the guard to the tip in two seconds.' },
  },
  variants: {
    cleaver: { about: 'A broad heavy cleaver with five deep teeth and a slow amber surge.',
      colors: ['#dc6531', '#592039', '#ffcb53'], params: { teeth: 5, breadth: 1.26, bite: 0.19, beats: 1, bends: 2.2 } },
    viper: { about: 'A short venomous knife with a quick green ripple over fine teeth.',
      colors: ['#44b669', '#153b44', '#cafb64'], params: { length: 3.3, breadth: 0.83, teeth: 11, bends: 5, beats: 3 } },
    frost: { about: 'Long frost-blue steel with a wide white pulse along shallow cuts.',
      colors: ['#52b8ff', '#222f77', '#a4f6ed'], params: { length: 5.45, bite: 0.085, crest: 0.39, curl: 0.03, weight: 0.027 } },
  },
  build(fx) {
    const { length, breadth, teeth, bite, bends, curl, weight, crest, beats } = fx.p as Record<
      'length' | 'breadth' | 'teeth' | 'bite' | 'bends' | 'curl' | 'weight' | 'crest' | 'beats', number>;
    const shift = fx.rand.range(0, 1);
    const calm = fx.reduced;
    const scale = length * 0.5 * Math.sqrt(fx.intensity);
    const toothCount = Math.round(teeth);
    const beatRate = calm ? 1 : Math.round(beats);
    // Lift the weapon so the lower quillon tip sits clear of the floor plane (z = 0 in three.js).
    const baseY = 0.34 * breadth * scale;
    const shrink = { size: keys([0, 1], [0.24, 0.93], [0.7, 0.16], [0.87, 0], [1, 0]) };
    const ribbonClose = {
      size: keys([0, 1], [0.16, 0.7], [0.32, 0], [1, 0]),
      alpha: keys([0, 1], [0.15, 0.8], [0.32, 0], [1, 0]),
    };
    const common = {
      facing: 'upright' as const,
      size: scale,
      close: shrink,
    };
    const meshCommon = {
      pos: [0, 0, baseY] as Vec3,
      size: scale,
      variation: 0,
      rot: 0,
      close: shrink,
      fallback: 'none' as const,
    };
    const cuts = {
      breadth, bends, curl, weight, crest,
      phase: (u: number) => shift + (calm ? 0 : u),
      beat: (u: number) => beatRate * u + 0.15 * shift,
    };
    const gripProfile: readonly Vec2[] = [
      [0, -0.963],
      [0.07 * breadth, -0.963],
      [0.098 * breadth, -0.935],
      [0.098 * breadth, -0.895],
      [0.07 * breadth, -0.867],
      [0.067 * breadth, -0.865],
      [0.067 * breadth, -0.55],
      [0, -0.55],
    ];
    const bossOutline: readonly Vec2[] = [
      [-0.533, -0.154 * breadth],
      [-0.413, 0],
      [-0.533, 0.154 * breadth],
      [-0.653, 0],
    ];

    // Solid serrated steel blade + detailed front face.
    fx.mesh({
      ...meshCommon, name: 'blade',
      geometry: { kind: 'extrude', outline: bladeOutline(toothCount, bite, breadth), depth: 0.1 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.85, emissive: 0.18,
    });
    fx.shape(sawSteel, {
      ...common, pos: [0, baseY, 0.052 * scale], name: 'blade',
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { teeth: toothCount, bite, breadth },
    });

    // Turned grip and pommel, extruded swept crossguard, proud diamond boss + detailed front hilt face.
    fx.mesh({
      ...meshCommon, name: 'hilt', tilt: Math.PI / 2,
      geometry: { kind: 'lathe', profile: gripProfile, segments: 12 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.72, emissive: 0.14,
    });
    fx.mesh({
      ...meshCommon, name: 'hilt',
      geometry: { kind: 'extrude', outline: guardOutline(breadth), depth: 0.16 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.78, emissive: 0.16,
    });
    fx.mesh({
      ...meshCommon, name: 'hilt',
      geometry: { kind: 'extrude', outline: bossOutline, depth: 0.21, bevel: 0.015 },
      color: 'primary', color2: 'accent', color3: 'core', rim: 0.9, emissive: 0.42,
    });
    fx.shape(sawGrip, {
      ...common, pos: [0, baseY, 0.082 * scale], name: 'hilt',
      color: 'secondary', color2: 'primary', color3: 'accent', p: { breadth },
    });

    // Twin wavy engraved grooves and pulse on front face, plus spatial pulse ribbons along the back face.
    fx.shape(sawInlay, {
      ...common, pos: [0, baseY, 0.055 * scale], name: 'grooves',
      color: 'primary', color2: 'accent', color3: 'secondary', p: cuts,
    });
    fx.shape(sawInlay, {
      ...common, pos: [0, baseY, 0.058 * scale], name: 'pulse',
      color: 'accent', color2: 'core', glow: 0.42, p: { ...cuts, flare: 1 },
    });
    const pulseAt = (u: number): number => ((((beatRate * u + 0.15 * shift) / 0.72) % 1) + 1) % 1;
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'pulse', segments: 28,
        path: (s, u): Vec3 => {
          const end = smooth(0, 0.09, s) * smooth(0, 0.16, 1 - s);
          const wave = TAU * (bends * s - (shift + (calm ? 0 : u)));
          const spine = 0.02 + 0.046 * smooth(0.84, 1, s);
          const gap = (0.045 + 0.008 * Math.cos(wave)) * end;
          const x = (-0.416 + 1.192 * s) * scale;
          const y = baseY + (spine + curl * end * Math.sin(wave) + side * gap) * breadth * scale;
          return [x, y, -0.062 * scale];
        },
        head: (u) => clamp01(pulseAt(u) + crest * 0.45),
        tail: (u) => clamp01(pulseAt(u) - crest * 0.45),
        width: () => weight * 2.2 * scale,
        taper: (q) => Math.sin(Math.PI * q) ** 0.5,
        color: ['accent', 'core', 'accent'],
        glow: 0.45,
        close: ribbonClose,
      });
    }
    fx.sound('hit', { volume: 0.22, pitch: 1.35 });
  },
});
