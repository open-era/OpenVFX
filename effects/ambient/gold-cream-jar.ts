import { defineEffect, fall, ease } from '../../core/index.ts';
import { creamJar } from '../../shapes/gold-cream-jar.ts';

export default defineEffect({
  id: 'ambient.gold-cream-jar',
  title: 'Gold to cream jar gradient',
  category: 'ambient',
  use: 'Centre on a pantry shelf or inventory slot to show a sealed jar of gold slowly blending into cream.',
  find: {
    en: ['gold to cream jar gradient', 'honey cream ombre', 'golden glass pot', 'swirling cream in a jar', 'two tone cosmetic jar'],
    zh: ['金色到奶油色渐变罐', '蜂蜜奶油渐变', '玻璃罐里的乳霜', '金色面霜罐'],
  },
  events: ['pickup.item'],
  kind: 'liquid',
  objects: ['glass', 'lid', 'reflection'],
  timing: 'loop', duration: 4, release: 0.42,
  center: [0, 1.2],
  extent: 1.55, extentMax: 2.05,
  params: {
    size: { default: 1.5, min: 0.95, max: 2, about: 'Half-size of the complete pot and its contents.' },
    breadth: { default: 0.72, min: 0.53, max: 0.9, about: 'Width of the pot relative to its height.' },
    level: { default: 0.35, min: 0.04, max: 0.43, about: 'Height of the cream surface below the lid.' },
    blendSpan: { default: 0.34, min: 0.11, max: 0.6, about: 'Depth of the soft transition from gold to cream.' },
    swell: { default: 0.065, min: 0.015, max: 0.13, about: 'Height of the folds rolling across the blend.' },
    flutes: { default: 19, min: 7, max: 29, about: 'Number of fine grip ridges across the cap.' },
    gleam: { default: 0.085, min: 0.04, max: 0.14, about: 'Width of the reflections curling down the glass.' },
  },
  variants: {
    honey: { about: 'A squat and nearly full honey pot with a narrow layer of pale foam.', colors: ['#ffa719', '#8a410b', '#ffe392', '#fff3cd'], params: { breadth: 0.89, level: 0.42, blendSpan: 0.14, flutes: 10 }, speed: 0.7 },
    rose: { about: 'A small rose balm jar with a broad pearly blush and fine lid grooves.', colors: ['#ed6390', '#8b2450', '#ffc3b9', '#fff2ef'], params: { size: 1.15, breadth: 0.84, level: 0.2, blendSpan: 0.55, flutes: 26 } },
    seaGlass: { about: 'A tall blue vial with a strong rolling tide for a potion shelf.', colors: ['#1ebcbe', '#17487c', '#9df6d8', '#e5fffe'], params: { breadth: 0.55, swell: 0.12, gleam: 0.12, level: 0.12 }, speed: 1.3 },
  },
  build(fx) {
    const { size, breadth, level, blendSpan, swell, flutes, gleam } = fx.p as Record<
      'size' | 'breadth' | 'level' | 'blendSpan' | 'swell' | 'flutes' | 'gleam', number>;
    const phase = (u: number) => Math.PI * 2 * u;
    const S = size * Math.sqrt(fx.intensity);
    const lift = 0.78 * S;
    const flat = fx.look.solid > 0;
    const shared = { breadth, level, blendSpan, swell, phase, flutes, gleam };
    const close = { size: fall(0, ease.outCubic) };
    const body = { size: S, pos: [0, lift] as const, close, glow: 0 };
    const meshBase = { size: S, pos: [0, 0, lift] as [number, number, number], close, fallback: 'none' as const };
    const glassLathe = {
      kind: 'lathe' as const, segments: 24,
      profile: [[breadth * 0.82, -0.78], [breadth * 0.95, -0.66], [breadth * 0.95, 0.34], [breadth * 0.78, 0.53]] as const,
    };
    const creamTop = Math.min(0.32, level);
    const creamLathe = {
      kind: 'lathe' as const, segments: 24,
      profile: [[breadth * 0.72, -0.7], [breadth * 0.82, -0.62], [breadth * 0.82, creamTop], [breadth * 0.76, creamTop + 0.04]] as const,
    };
    const lidLathe = {
      kind: 'lathe' as const, segments: 24,
      profile: [[breadth * 0.76, 0.52], [breadth * 0.81, 0.56], [breadth * 0.81, 0.75], [breadth * 0.72, 0.82]] as const,
    };
    const natural = fx.recoloured('cream') ? 0 : 1;
    // Draw the 3D lathe bodies first so 2D hosts keep creamJar's crisp shoulder and cap artwork on top.
    fx.mesh({
      ...meshBase, name: 'glass', geometry: glassLathe,
      color: 'secondary', color2: 'secondary', color3: 'primary',
      alpha: flat ? 1 : 0.42, rim: 0.55, emissive: 0.08,
    });
    fx.mesh({
      ...meshBase, name: 'cream', geometry: creamLathe,
      color: natural ? 'gold' : 'primary', color2: 'secondary', color3: 'accent',
      alpha: flat ? 1 : 0.8, rim: 0.38, emissive: 0.36,
    });
    fx.mesh({
      ...meshBase, name: 'lid', geometry: lidLathe,
      color: fx.recoloured('lid') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
      alpha: flat ? 1 : 0.86, rim: 0.52, emissive: 0.18,
    });
    fx.shape(creamJar, { ...body, name: 'glass', color: 'primary', color2: 'secondary', color3: 'core', p: { ...shared, layer: 0 } });
    fx.shape(creamJar, { ...body, name: 'cream', color: natural ? 'gold' : 'primary', color2: 'accent', color3: 'secondary', p: { ...shared, natural, layer: 1 } });
    fx.shape(creamJar, { ...body, name: 'lid', color: fx.recoloured('lid') ? 'primary' : 'gold', color2: 'accent', color3: 'core', p: { ...shared, layer: 2 } });
    const shine = fx.recoloured('reflection') ? 0 : 1;
    fx.shape(creamJar, { ...body, name: 'reflection', color: shine ? 'gold' : 'primary', color2: 'core', p: { ...shared, natural: shine, layer: 3 } });
    fx.sound('hit', { volume: 0.09, pitch: 1.45 });
  },
});
