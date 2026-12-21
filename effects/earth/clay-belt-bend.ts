import { defineEffect, ease } from '../../core/index.ts';
import { clayBeam, clayConveyor, clayDie } from '../../shapes/clay-belt.ts';

const progress = (u: number, start: number, end: number) =>
  ease.smooth(Math.max(0, Math.min(1, (u - start) / (end - start))));

export default defineEffect({
  id: 'earth.clay-belt-bend',
  title: 'Clay beam bending toward a belt',
  category: 'earth',
  use: 'Place at the centre of an extrusion station as a fresh clay bar bends down and catches on the conveyor.',
  find: {
    en: ['clay beam bending toward belt', 'wet clay extrusion', 'soft bar drooping onto conveyor', 'bending clay slab'],
    zh: ['黏土梁向传送带弯曲', '挤出湿泥条', '黏土下垂', '输送带接泥坯'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.4, extent: 2.35, extentMax: 2.45,
  kind: 'deform', objects: ['belt', 'die'],
  params: {
    height: { default: 0.9, min: 0.46, max: 1.04, about: 'Height of the die above the station centre.' },
    thickness: { default: 0.3, min: 0.19, max: 0.39, about: 'Half the depth of the freshly pressed clay.' },
    bendTime: { default: 0.57, min: 0.43, max: 0.69, about: 'Fraction of the cycle before the clay touches the tread.' },
    curve: { default: 1, min: 0.3, max: 2, about: 'How far back the shoulder starts to bend.' },
    speed: { default: 1.35, min: 0.55, max: 2.5, about: 'Travel of the conveyor in units per second.' },
    rollers: { default: 5, min: 3, max: 6, about: 'Number of drive rollers under the belt.' },
    radius: { default: 0.3, min: 0.22, max: 0.38, about: 'Radius of the return at each end of the conveyor.' },
    reach: { default: 0.86, min: 0.35, max: 1.22, about: 'Length of the tongue carried away after contact.' },
  },
  variants: {
    terracotta: { about: 'A heavy red earthenware beam settles slowly onto large drums.',
      colors: ['#d97045', '#64372c', '#ffbf7a', '#ffe3b4'], params: { thickness: 0.38, bendTime: 0.67, rollers: 4, radius: 0.37 } },
    porcelain: { about: 'A fine white porcelain strip runs quickly over small blue wheels.',
      colors: ['#c9e3ed', '#436691', '#739ac1', '#f4ffff'], params: { thickness: 0.2, speed: 2.4, rollers: 6, radius: 0.23, reach: 1.16 } },
    shortDrop: { about: 'A low die lays down a short slab with very little clearance.',
      params: { height: 0.46, curve: 1.9, bendTime: 0.44, reach: 0.39, rollers: 3 }, speed: 1.25 },
    wetSag: { about: 'A damp, dark clay lip sags gently at its edge and stops short on the belt.',
      colors: ['#6e5344', '#281a13', '#a98a70', '#e8dbcd'],
      params: { height: 0.46, thickness: 0.39, curve: 0.3, bendTime: 0.66, reach: 0.35, radius: 0.27, rollers: 5 }, speed: 0.72 },
  },
  build(fx) {
    const { height, thickness, bendTime, curve, speed, rollers, radius, reach } = fx.p as
      Record<'height' | 'thickness' | 'bendTime' | 'curve' | 'speed' | 'rollers' | 'radius' | 'reach', number>;
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const envelope = (u: number) => scale * progress(u, 0, 0.1) * (1 - progress(u, 0.78, 0.96));
    const size = [(u: number) => 2.3 * envelope(u), (u: number) => 1.65 * envelope(u)] as const;
    const feed = (u: number) => (calm ? 0.72 : 0.13) + (calm ? 0.28 : 0.87) * progress(u, 0.04, bendTime * 0.86);
    const bend = (u: number) => (calm ? 0.6 : 0) + (calm ? 0.4 : 1) * progress(u, bendTime * 0.33, bendTime);
    fx.shape(clayConveyor, {
      name: 'belt', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { travel: u => u * fx.duration * speed * (calm ? 0.12 : 1), count: Math.round(rollers), radius },
    });
    fx.shape(clayBeam, {
      name: 'clay', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { high: height, thick: thickness, grain: curve, phase, feed, bend,
        reach: u => reach * progress(u, bendTime * 0.94, 0.85) },
    });
    fx.shape(clayDie, {
      name: 'die', size, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { high: height, thick: thickness },
    });
    fx.sound('hit', { at: fx.duration * bendTime, pitch: 0.57, volume: 0.32 });
  },
});
