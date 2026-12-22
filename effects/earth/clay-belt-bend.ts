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
    const env = (u: number) => scale * progress(u, 0, 0.1) * (1 - progress(u, 0.78, 0.96));
    const size = [(u: number) => 2.3 * env(u), (u: number) => 1.65 * env(u)] as const;
    const feed = (u: number) => (calm ? 0.72 : 0.13) + (calm ? 0.28 : 0.87) * progress(u, 0.04, bendTime * 0.86);
    const bend = (u: number) => (calm ? 0.6 : 0) + (calm ? 0.4 : 1) * progress(u, bendTime * 0.33, bendTime);
    const reachAt = (u: number) => reach * progress(u, bendTime * 0.94, 0.85);
    const travelAt = (u: number) => u * fx.duration * speed * (calm ? 0.12 : 1);
    const clayHalfZ = 0.22 + 0.25 * thickness;
    const dieHalfZ = clayHalfZ + 0.1;
    const beltHalfZ = 0.36 + 0.14 * radius;
    const beltSpan = 1.78;
    const ribDur = fx.duration * 0.95;
    const ribAlpha = (base: number) => (u: number) => {
      const e = env(u * 0.95);
      return fx.look.solid > 0 ? (e > 0.04 ? 1 : 0) : base * Math.min(1, e * 3.5);
    };
    const beltSpec = (z: number, alpha = 1) => ({
      name: 'belt', facing: 'upright' as const, size, alpha,
      pos: (u: number): [number, number, number] => [0, 0, z * env(u)],
      color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const, glow: 0,
      p: { travel: travelAt, count: Math.round(rollers), radius },
    });
    const clayProfile = (qx: number, u: number) => {
      const span = 0.41 + curve * 0.54;
      const t = Math.max(0, Math.min(1, (qx + span) / (span + 0.95)));
      const f = t * t * (3 - 2 * t);
      const b = bend(u);
      const drop = (height + 0.65 - thickness) * b;
      const neck = Math.sin(Math.PI * t);
      const press = ease.smooth(Math.max(0, Math.min(1, (b - 0.84) / 0.16))) * f * f;
      const center = height - drop * f - press * thickness * 0.22;
      const h = thickness * (1 - 0.21 * neck * b + 0.09 * f * b);
      return {
        top: Math.max(-0.62, center + h - 0.055),
        bot: Math.max(-0.645, center - h + 0.055),
      };
    };
    const tipAt = (u: number) => -1.67 + 2.75 * feed(u) + 0.74 * reachAt(u);
    const claySpec = (z: number, alpha = 1) => ({
      name: 'clay', facing: 'upright' as const, size, alpha,
      pos: (u: number): [number, number, number] => [0, 0, z * env(u)],
      color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const, glow: 0,
      p: { high: height, thick: thickness, grain: curve, phase, feed, bend, reach: reachAt },
    });
    const dieSpec = (z: number, alpha = 1) => ({
      name: 'die', facing: 'upright' as const, size, alpha,
      pos: (u: number): [number, number, number] => [0, 0, z * env(u)],
      color: 'secondary' as const, color2: 'accent' as const, color3: 'core' as const, glow: 0,
      p: { high: height, thick: thickness },
    });
    // Conveyor: front, mid and back upright roller frames joined by moving top and bottom 3D tread ribbons.
    fx.shape(clayConveyor, beltSpec(beltHalfZ));
    fx.shape(clayConveyor, beltSpec(0, fx.look.solid > 0 ? 1 : 0.88));
    fx.shape(clayConveyor, beltSpec(-beltHalfZ, fx.look.solid > 0 ? 1 : 0.86));
    for (const [sign, yOff] of [[1, -0.65 - 0.05], [-1, -0.65 - 2 * radius + 0.05]] as const) {
      fx.ribbon({
        name: 'belt', dur: ribDur, segments: 49, head: 1, tail: 0, taper: () => 1,
        path: (s, u) => {
          const gu = u * 0.95;
          const e = env(gu);
          const qx = -beltSpan + s * 2 * beltSpan;
          const slat = Math.sin((qx - sign * travelAt(gu)) * 3.8 * Math.PI);
          return [qx * e, yOff * e, beltHalfZ * 0.9 * slat * e];
        },
        width: u => Math.max(0.02, 0.095 * env(u * 0.95)),
        alpha: ribAlpha(0.84),
        color: ['secondary', 'accent', 'secondary'], glow: 0,
      });
    }
    // Clay beam: front, mid and back extruded faces joined by solid top, bottom and rounded nose ribbons.
    fx.shape(clayBeam, claySpec(clayHalfZ));
    fx.shape(clayBeam, claySpec(0, fx.look.solid > 0 ? 1 : 0.9));
    fx.shape(clayBeam, claySpec(-clayHalfZ, fx.look.solid > 0 ? 1 : 0.88));
    for (const side of ['top', 'bot'] as const) {
      fx.ribbon({
        name: 'clay', dur: ribDur, segments: 43, head: 1, tail: 0, taper: () => 1,
        path: (s, u) => {
          const gu = u * 0.95;
          const e = env(gu);
          const tip = tipAt(gu) - 0.05;
          const qx = -1.86 + s * (tip + 1.86);
          const prof = clayProfile(qx, gu);
          const qy = side === 'top' ? prof.top : prof.bot;
          const weave = Math.sin(s * 13 * Math.PI + (side === 'top' ? 0 : Math.PI));
          return [qx * e, qy * e, clayHalfZ * 0.88 * weave * e];
        },
        width: u => Math.max(0.02, (side === 'top' ? 0.1 : 0.085) * env(u * 0.95)),
        alpha: ribAlpha(side === 'top' ? 0.86 : 0.78),
        color: side === 'top' ? ['primary', 'primary', 'secondary'] : ['secondary', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.ribbon({
      name: 'clay', dur: ribDur, segments: 19, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => {
        const gu = u * 0.95;
        const e = env(gu);
        const tip = tipAt(gu) - 0.07;
        const prof = clayProfile(tip, gu);
        const pad = Math.min(0.06, (prof.top - prof.bot) * 0.2);
        const qy = prof.bot + pad + s * (prof.top - prof.bot - 2 * pad);
        const weave = Math.sin(s * 7 * Math.PI);
        return [tip * e, qy * e, clayHalfZ * 0.86 * weave * e];
      },
      width: u => Math.max(0.018, 0.078 * env(u * 0.95)),
      alpha: ribAlpha(0.84),
      color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
    // Flanged die: front, mid and back plates bridged by solid top hood and base plate ribbons.
    fx.shape(clayDie, dieSpec(dieHalfZ));
    fx.shape(clayDie, dieSpec(0, fx.look.solid > 0 ? 1 : 0.88));
    fx.shape(clayDie, dieSpec(-dieHalfZ, fx.look.solid > 0 ? 1 : 0.86));
    for (const sign of [1, -1] as const) {
      fx.ribbon({
        name: 'die', dur: ribDur, segments: 23, head: 1, tail: 0, taper: () => 1,
        path: (s, u) => {
          const gu = u * 0.95;
          const e = env(gu);
          const qx = -2.1 + s * 0.5;
          const rim = qx > -1.87 ? 0.08 : 0;
          const qy = height + sign * (thickness + 0.045 + rim);
          return [qx * e, qy * e, dieHalfZ * 0.88 * Math.sin(s * 7 * Math.PI) * e];
        },
        width: u => Math.max(0.02, 0.085 * env(u * 0.95)),
        alpha: ribAlpha(0.84),
        color: sign > 0 ? ['secondary', 'accent', 'secondary'] : ['secondary', 'secondary', 'accent'], glow: 0,
      });
    }
    fx.sound('hit', { at: fx.duration * bendTime, pitch: 0.57, volume: 0.32 });
  },
});
