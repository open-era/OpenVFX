import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { envelopeFlap, sheetShadow, waxSeal } from '../../shapes/envelope-flap.ts';

type P = Record<'size' | 'tall' | 'swing' | 'curl' | 'settle' | 'seal' | 'puffs' | 'flecks' | 'air' | 'glints', number>;

const TAU = Math.PI * 2;
/** Seconds. */
const DUR = 2.0;
const GROW = 0.1;
const LEAVE = 0.36;
const FOLD_AT = 0.16;

/** Both the full and the reduced-motion version are built here; calm shrinks the billow and the curl. */
function draw(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p as P;
    const dur = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const S = p.size;
    const leaveAt = dur - LEAVE - 0.03;
    const land = FOLD_AT + p.swing;
    const sealAt = land + 0.03;
    const settle = p.settle;
    const curl = p.curl * (calm ? 0.55 : 1);
    const air = p.air;
    const motion = calm ? 0.55 : 1;

    // Pops in from nothing and shrinks away cleanly at the end, so every part scales together.
    const grow = (u: number): number => {
      const t = u * dur;
      return ease.outCubic(clamp01(t / GROW)) * (1 - ease.in(clamp01((t - leaveAt) / LEAVE)));
    };
    // The flap folds from wide open to shut and stops there: no lift back up, only the settle below.
    const fold = (u: number): number => ease.inOut(clamp01((u * dur - FOLD_AT) / p.swing));
    // After the flap lands, the crease glow, contact shadow and seal press die away without any rebound.
    const press = (u: number): number => {
      const tau = u * dur - land;
      if (tau < 0) return 0;
      return Math.exp(-2.4 * tau / settle) * (1 - ease.smooth(clamp01((tau - settle * 0.8) / (settle * 0.2 + 0.1))));
    };
    const sheen = (u: number): number => {
      const t = u * dur;
      if (t <= FOLD_AT) return 0.05;
      if (t <= land) return 0.05 + 0.95 * clamp01((t - FOLD_AT) / p.swing);
      return 1.0 + 0.5 * ease.out(clamp01((t - land) / (settle * 0.85)));
    };
    // The wax seal is pressed on from slightly oversize and seats as it spreads.
    const sealR = (u: number): number => {
      const t = u * dur;
      const y = clamp01((t - sealAt) / 0.2);
      const growS = ease.outCubic(clamp01(y / 0.55));
      const down = ease.inOut(clamp01((y - 0.4) / 0.6));
      return p.seal * grow(u) * growS * (1 + 0.16 * (1 - down));
    };

    // 1. Contact shadow under the envelope lying on the table.
    fx.shape(sheetShadow, {
      name: 'shadow', space: 'ground',
      pos: u => [0.055 * S * grow(u), -0.06 * S * grow(u)],
      size: [u => 1.12 * S * grow(u), u => 1.02 * S * grow(u)],
      color: 'secondary', color2: 'secondary', glow: 0, alpha: 0.4,
    });

    // 2. Ripple of air pushed out across the table from under the envelope when the flap slaps down.
    fx.shape(ring, {
      name: 'air', space: 'ground', at: land, dur: 0.5,
      pos: [0, 0], size: [(1.2 + 0.32 * air * k) * S, (0.88 + 0.24 * air * k) * S],
      color: 'accent', color2: 'core', glow: 0.45,
      alpha: keys([0, 0], [0.07, calm ? 0.65 : 0.9], [0.36, 0.5], [1, 0]),
      p: { radius: ramp(0.46, 0.94, ease.outCubic), width: ramp(0.15, 0.025, ease.out), bloom: 0.6 },
    });

    // 3. The envelope and its folding flap, lying flat on the ground plane.
    fx.shape(envelopeFlap, {
      name: 'envelope', space: 'ground', pos: [0, 0],
      size: [u => 1.25 * S * grow(u), u => 1.25 * S * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { fold, curl, tall: p.tall, sheen, press },
    });

    // 4. The wax seal: a solid dome pressed on the flap tip at the centre, with its flat seal fallback.
    fx.mesh({
      name: 'seal', geometry: 'dome', count: 1, variation: 0, pos: [0, 0, 0],
      size: sealR, color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.6, emissive: 0.35, alpha: 1,
      fallback: {
        shape: waxSeal, spec: {
          pos: [0, 0], size: u => 1.25 * sealR(u),
          color: 'accent', color2: 'core', color3: 'secondary', glow: 0.3,
          p: { press },
        },
      },
    });

    // 5. Puffs of air squeezed out along the seam as the flap slaps down, in 3D above the table.
    const puffSide = Math.max(1, Math.round(p.puffs * 0.32 * fx.intensity));
    const puffTop = Math.max(1, Math.round(p.puffs * 0.36 * fx.intensity));
    for (const side of [-1, 1] as const) {
      fx.field({
        name: 'air', space: 'ground', sprite: 'puff', at: land, count: puffSide,
        life: [0.42, 0.78],
        from3d: { shape: 'box', at: [side * 0.44 * S, 0.3 * S, 0.03], w: 0.78 * S, h: 0.5 * S, d: 0.05 },
        dir: Math.atan2(-0.86, side * 0.55), spread: 1.0, tilt: 0.26,
        speed: [0.34 * S * air * motion * k, 1.1 * S * air * motion * k],
        drag: 2.4, dragZ: 2.2, gravityZ: -0.45,
        flow: { strength: 0.12 * air, scale: 0.6, scroll: 1.2, z: 0.05 },
        size: [0.085 * S * k, 0.19 * S * k],
        sizeOver: keys([0, 0.12], [0.18, 0.7], [0.55, 1], [1, 0]),
        alphaOver: keys([0, 0], [0.12, 0.9], [0.55, 0.55], [1, 0]),
        color: ['core', 'primary', 'secondary'], glow: 0.1,
      });
    }
    fx.field({
      name: 'air', space: 'ground', sprite: 'puff', at: land, count: puffTop,
      life: [0.42, 0.78],
      from3d: { shape: 'box', at: [0, 0.57 * S, 0.03], w: 1.5 * S, h: 0.07 * S, d: 0.05 },
      dir: Math.PI / 2, spread: 0.9, tilt: 0.3,
      speed: [0.34 * S * air * motion * k, 1.1 * S * air * motion * k],
      drag: 2.4, dragZ: 2.2, gravityZ: -0.45,
      flow: { strength: 0.12 * air, scale: 0.6, scroll: 1.2, z: 0.05 },
      size: [0.085 * S * k, 0.19 * S * k],
      sizeOver: keys([0, 0.12], [0.18, 0.7], [0.55, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.9], [0.55, 0.55], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.1,
    });

    // 6. Paper flecks shaken loose from the seam, fluttering down onto the table.
    const fleckSide = Math.max(1, Math.round(p.flecks * 0.32 * fx.intensity));
    const fleckTop = Math.max(1, Math.round(p.flecks * 0.36 * fx.intensity));
    for (const side of [-1, 1] as const) {
      fx.field({
        name: 'flecks', space: 'ground', sprite: 'shard', at: land, count: fleckSide,
        life: [0.28, 0.58],
        from3d: { shape: 'box', at: [side * 0.44 * S, 0.3 * S, 0.04], w: 0.78 * S, h: 0.5 * S, d: 0.06 },
        dir: Math.atan2(-0.86, side * 0.55), spread: 0.9, tilt: 0.2,
        speed: [0.7 * S * motion * k, 2.0 * S * motion * k],
        drag: 1.8, dragZ: 1.4, gravityZ: -2.2, spin: [-9, 9],
        size: [0.028 * S * k, 0.06 * S * k], aspect: [1.1, 1.9],
        sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]),
        alphaOver: keys([0, 0.9], [0.6, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.1,
      });
    }
    fx.field({
      name: 'flecks', space: 'ground', sprite: 'shard', at: land, count: fleckTop,
      life: [0.28, 0.58],
      from3d: { shape: 'box', at: [0, 0.57 * S, 0.04], w: 1.5 * S, h: 0.07 * S, d: 0.06 },
      dir: Math.PI / 2, spread: 0.85, tilt: 0.22,
      speed: [0.7 * S * motion * k, 2.0 * S * motion * k],
      drag: 1.8, dragZ: 1.4, gravityZ: -2.2, spin: [-9, 9],
      size: [0.028 * S * k, 0.06 * S * k], aspect: [1.1, 1.9],
      sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]),
      alphaOver: keys([0, 0.9], [0.6, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.1,
    });

    // 7. Glints flashing off the wax seal as it is pressed down.
    fx.field({
      name: 'seal', space: 'ground', sprite: 'spark', at: sealAt,
      count: Math.max(1, Math.round(p.glints * fx.intensity * (calm ? 0.5 : 1))),
      life: [0.22, 0.42],
      from3d: { shape: 'sphere', at: [0, 0, 0.05 * S], r: p.seal * 0.5 * S },
      dir: 0, spread: TAU, tilt: 0.85,
      speed: [0.9 * S * k, 2.4 * S * k],
      drag: 4, dragZ: 3.2, gravityZ: -3.4,
      size: [0.032 * S * k, 0.062 * S * k], aspect: [2, 3.6], rot: 'velocity',
      sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    fx.signal('shut', land);
    fx.sound('sweep', { at: FOLD_AT, volume: 0.3, pitch: 1.3 });
    fx.sound('pop', { at: land, volume: 0.5, pitch: 0.85 });
    fx.sound('click', { at: sealAt, volume: 0.35, pitch: 1.15 });
  };
}

export default defineEffect({
  id: 'ambient.envelope-flap-shut',
  title: 'Envelope flap seals shut',
  category: 'ambient',
  use: 'Place on a desk or letter tray when an envelope flap folds down, settles without any rebound and its wax seal presses the paper shut.',
  find: {
    en: ['envelope flap folds shut', 'seal an envelope', 'envelope sealing', 'wax seal pressed', 'letter flap closes', 'send mail confirm'],
    zh: ['信封封口', '信封盖合上', '火漆封蜡', '封信件'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.05],
  extent: 1.62,
  extentMax: 2.45,
  kind: 'peel',
  objects: ['envelope', 'seal'],
  params: {
    size: { default: 1, min: 0.75, max: 1.35, about: 'Overall size of the envelope in units; at 1 the envelope is 1.72 units wide.' },
    tall: { default: 1, min: 0.88, max: 1.12, about: 'Height of the envelope body relative to its width: 0.88 is a slim card envelope, 1.12 a deep one.' },
    swing: { default: 0.4, min: 0.26, max: 0.62, about: 'Seconds the flap takes to fold from wide open down onto the body.' },
    curl: { default: 0.8, min: 0.15, max: 1.3, about: 'How much the free edge of the flap trails and bows behind the hinge as it swings: 0.15 stiff card, 1.3 loose paper.' },
    settle: { default: 0.55, min: 0.25, max: 0.85, about: 'Seconds the pressed crease, seal and paper shadow take to settle flat after the flap lands.' },
    seal: { default: 0.18, min: 0.12, max: 0.26, about: 'Radius of the wax seal pressed on the flap tip, in units.' },
    puffs: { default: 10, min: 4, max: 20, about: 'Puffs of air squeezed out along the closing flap.' },
    flecks: { default: 14, min: 5, max: 26, about: 'Paper dust flecks shaken loose as the flap slaps shut.' },
    air: { default: 1, min: 0.45, max: 1.6, about: 'Reach of the floor ripple and puff spread of the squeezed-out air.' },
    glints: { default: 6, min: 2, max: 12, about: 'Tiny glints that flash off the wax seal as it is pressed.' },
  },
  variants: {
    parcel: {
      about: 'A big heavy manila parcel envelope: a stiff slow fold, an oversized wax seal and a broad burst of air.',
      colors: ['#c89a62', '#6b4520', '#f0dcb8', '#fff4dc'],
      params: { size: 1.22, tall: 1.08, swing: 0.58, curl: 0.3, seal: 0.23, puffs: 16, flecks: 20, air: 1.35, glints: 4 },
    },
    love: {
      about: 'A small pink love letter whose loose flap bows and settles with a bright red seal and a flutter of sparkles.',
      colors: ['#ff8fb3', '#a82054', '#ff3d6e', '#fff0f4'],
      params: { size: 0.84, tall: 0.94, swing: 0.34, curl: 1.15, seal: 0.16, puffs: 8, flecks: 10, air: 0.85, glints: 10 },
    },
    express: {
      about: 'A compact blue dispatch envelope that snaps shut briskly and throws a wide spray of paper flecks.',
      colors: ['#5b8ee8', '#1c2f6e', '#ffd35c', '#fff7d6'],
      params: { size: 0.9, tall: 0.9, swing: 0.26, curl: 0.2, seal: 0.14, puffs: 7, flecks: 24, air: 0.8, glints: 12 },
      speed: 1.2,
    },
  },
  build: draw(false),
  reduced: draw(true),
});
