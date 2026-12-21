import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.pebble-lift',
  title: 'Water ring lifting small stones',
  category: 'water',
  use: 'Place at the centre of a shallow pool when a circling current scoops up loose pebbles and sets them back down.',
  find: {
    en: ['water ring lifting small stones', 'pebbles riding a rising water hoop', 'levitating rocks on a circular current', 'water magic stone lift'],
    zh: ['水环托起小石子', '水圈抬升碎石', '随水流悬浮的卵石', '水系魔法举石'],
  },
  events: ['water.splash'], elemental: true,
  timing: 'once', duration: 2.1, center: [0, 0.62], extent: 2.24, extentMax: 2.95,
  kind: 'rings', objects: ['stones'],
  params: {
    radius: { default: 1.38, min: 1, max: 1.8, about: 'Outside radius of the water ring at the top of its arc.' },
    height: { default: 1.48, min: 0.78, max: 1.94, about: 'Height the water carries the stones above the pool.' },
    count: { default: 8, min: 4, max: 12, about: 'Number of stones spaced around the current.' },
    stoneSize: { default: 0.19, min: 0.13, max: 0.25, about: 'Radius of a typical pebble.' },
    turn: { default: 2.34, min: 0.42, max: 4.5, about: 'Angle in radians the stones travel around the ring.' },
    drops: { default: 32, min: 12, max: 54, about: 'Number of droplets shed along the rising current and on landing.' },
    swell: { default: 0.24, min: 0.08, max: 0.44, about: 'Fraction of the ring radius gained on the way up.' },
  },
  variants: {
    skippingGravel: { about: 'A low, fast swirl skims a wide shoal of gravel.', speed: 1.23,
      params: { radius: 1.76, height: 0.82, count: 12, stoneSize: 0.14, turn: 4.2 } },
    wellspring: { about: 'A narrow spring hoists four large stones high in a slow arc.', speed: 0.82,
      params: { radius: 1.05, height: 1.91, count: 4, stoneSize: 0.25, turn: 0.75, swell: 0.42 } },
    jadeTide: { about: 'A bright jade hoop sprays foam around dark river stones.',
      colors: ['#12c5b3', '#146580', '#63efc9', '#e3fff6'], parts: { stones: { colors: ['#566765', '#253547', '#b0e9c5'] } },
      params: { count: 6, drops: 54, turn: 3.8, swell: 0.12 } },
  },
  build(fx) {
    const { radius, height, count, stoneSize, turn, drops, swell } = fx.p as Record<
      'radius' | 'height' | 'count' | 'stoneSize' | 'turn' | 'drops' | 'swell', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.range(0, TAU);
    const travel = turn * (calm ? 0.16 : 1);
    const rise = height * k * (calm ? 0.48 : 1);
    const start = 0.13, span = 1.46;
    const crest = (u: number) => 4 * u * (1 - u);
    const arc = (u: number) => radius * k * (1 - swell * (1 - crest(u)));
    const sweep = (u: number) => travel * (u - Math.sin(TAU * u) / TAU);
    const water = keys([0, 0.82], [0.15, 1], [0.8, 1], [1, 0.8]);
    const flight = { at: start, dur: span, speed: 0, lift: 4 * rise / span, gravity: 8 * rise / (span * span), variation: 0 };
    const level = (u: number) => (rise * crest(u) + 0.06 * k) * Math.sqrt(0.75);

    // A ripple stays at the pickup point, so there is a reference for the height of the lift.
    for (const landing of [false, true]) {
      const reach = radius * k * (landing ? 1.51 : 1.22);
      const spread = ramp(arc(0) * 0.78, reach, ease.outCubic);
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: landing ? start + span - 0.15 : 0, dur: landing ? 0.61 : 1.46,
        size: [spread, u => spread(u) * 0.52], color: landing ? 'primary' : 'accent', color2: 'core',
        p: { radius: 0.86, width: ramp(landing ? 0.13 : 0.095, 0.006), bloom: 0.32 },
        alpha: keys([0, 0], [0.1, 0.92], [0.56, 0.68], [1, 0]), glow: 0.18,
      });
    }

    // All loads share the torus launch and deceleration, including when gravity or wind is styled.
    fx.mesh({ name: 'current', geometry: 'ring3', ...flight, pos: [0, 0, 0.06 * k],
      size: arc, rot: sweep, color: 'primary', color2: 'secondary', color3: 'core', rim: 0.74, emissive: 0.23,
      alpha: water, erode: keys([0, 0.68], [0.11, 0.15], [0.87, 0.12], [0.95, 0.45], [1, 1]),
      fallback: { shape: ring, spec: { at: start, dur: span, pos: u => [0, level(u)],
        size: [u => arc(u) * 1.09, u => arc(u) * 0.57], color: 'primary', color2: 'core',
        p: { radius: 0.81, width: u => 0.23 * water(u) }, alpha: water } },
    });
    // A broken raised lip exposes the deeper current in the gaps between patches of foam.
    fx.mesh({ name: 'foam', geometry: 'ring3', ...flight, pos: [0, 0, 0.135 * k],
      size: u => arc(u) * (0.95 + 0.024 * Math.sin(phase + TAU * u)), rot: u => phase + sweep(u) * 1.24,
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.14,
      erode: keys([0, 1], [0.17, 0.52], [0.52, 0.59], [0.76, 0.49], [0.96, 1], [1, 1]),
      fallback: 'none',
    });
    const n = Math.round(count);
    // Dense rings instance the small gravel in one orbit. Larger stones turn independently in its gaps.
    const gravel = n >= 8 ? Math.floor(n / 2) : 0;
    const singles = n - gravel;
    for (let i = 0; i < singles + (gravel ? 1 : 0); i++) {
      const batch = i === singles;
      // With odd counts, two stones share the first gap.
      const slot = gravel && singles > gravel && (i === 0 || i === gravel) ? (i === 0 ? 0.32 : 0.68) : i + 0.5;
      const angle = batch ? phase : phase + TAU * (slot + fx.rand.range(-0.09, 0.09)) / (gravel || n);
      const rock = stoneSize * k * (batch ? 0.76 : fx.rand.range(0.87, 1.24));
      const seat = batch ? 0.93 : fx.rand.range(0.83, 0.9);
      const orbit = (u: number) => angle + sweep(u);
      const distance = (u: number) => seat * arc(u);
      const offset = 0.072 * radius * k + 0.58 * rock;
      const size = keys([0, 0], [0.08, rock], [0.87, rock], [1, 0]);
      fx.mesh({ name: 'stones', geometry: 'chunks', count: batch ? gravel : 1, ...flight, pos: [0, 0, 0.06 * k + offset],
        size, radius: distance, rot: orbit, spin: fx.rand.range(-1.8, 1.8) * (calm ? 0.12 : 1), tilt: angle,
        color: 'secondary', color2: 'accent', color3: 'core', rim: 0.19, emissive: 0,
        fallback: { shape: disc, spec: { at: start, dur: span,
          pos: u => [Math.cos(orbit(u)) * distance(u), level(u) + offset * Math.sqrt(0.75) + Math.sin(orbit(u)) * distance(u) * 0.5],
          size: [size, u => size(u) * 0.84], rot: orbit, color: 'secondary', color2: 'accent', p: { hole: -0.1, bloom: 0 } } },
      });
    }

    // Sample the moving lip at the instant each little clutch of drops lets go.
    const groups = 12;
    const bead = k * Math.min(1, radius / 1.34) * (fx.look.solid > 0 ? 0.84 : 1);
    for (let i = 0; i < groups; i++) {
      const u = i < 8 ? 0.08 + i * 0.102 : 0.98;
      const theta = phase + i * 2.4 + sweep(u);
      const x = Math.cos(theta) * arc(u) * 0.91, away = Math.sin(theta) * arc(u) * 0.91;
      const h = rise * crest(u) + 0.06 * k;
      const speed = (i < 8 ? 0.84 : 2.06) * k * (calm ? 0.45 : 1);
      fx.sprites({ name: 'spray', sprite: 'drop', at: start + u * span, emit: 0.05,
        count: Math.round((i + 1) * drops * fx.intensity / groups) - Math.round(i * drops * fx.intensity / groups),
        life: i < 8 ? [0.32, 0.55] : [0.22, 0.43],
        from: { shape: 'disc', at: [x, h * Math.sqrt(0.75) + away * 0.5], r: 0.075 * k },
        flight: { from3d: { shape: 'sphere', at: [x, h, -away], r: 0.075 * k }, tilt: -0.27 * Math.sin(theta) },
        dir: Math.PI / 2 - 0.46 * Math.cos(theta), spread: 1.3, speed: [0.45 * speed, speed], gravity: 8.5 * k,
        size: [0.074 * bead, 0.126 * bead], aspect: [1.1, 1.62], rot: 'velocity', sizeOver: keys([0, 0.4], [0.21, 1], [0.72, 0.84], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.32,
      });
    }
    fx.sound('pop', { at: start, pitch: 0.8, volume: 0.52 });
    fx.sound('pop', { at: start + span - 0.03, pitch: 1.28, volume: 0.38 });
  },
});
