import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { cone } from '../../shapes/ambient-cone.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** Seconds the fleck takes to coast to a stop: fast at first, slower and slower. */
const TRAVEL = 0.9;
/** The whole effect, seconds. */
const TOTAL = 1.7;
/** Where the cone's tip sits in its quad, and how far back the quad reaches, in the quad's own half-widths. */
const APEX = 0.8;
const REACH = 1.7;

export default defineEffect({
  id: 'ambient.radiation',
  title: 'Blue cone trail',
  category: 'ambient',
  kind: 'trail',
  objects: [],
  use: 'A fast particle, a charged bolt or a glowing fleck dives through clear water or glass: play it at the middle of its path, pointing the way it travels.',
  find: {
    en: ['cherenkov', 'blue cone', 'radiation glow', 'reactor pool', 'particle trail', 'fleck in water', 'nuclear glow', 'fast particle', 'water tank'],
    zh: ['切伦科夫', '蓝色光锥', '辐射', '反应堆水池', '粒子轨迹', '核辐射'],
  },
  events: ['water.splash'],
  source: 'radiation/blue-cone-trail',
  timing: 'once',
  duration: TOTAL,
  extent: 5.2,
  // At a dive of 7 units and a cone 6 units long, as much as the tip's path and the cone behind it.
  extentMax: 11.6,
  params: {
    angle: { default: 20, min: 8, max: 30, about: 'Half-angle of the cone, in degrees: 8 a needle, 30 a wide fan.' },
    length: { default: 3.2, min: 1.5, max: 6, about: 'How far back the cone trails behind the fleck, in units.' },
    clarity: { default: 1, min: 0.3, max: 1.5, about: 'How clear the water is: low is murky, a dim cone in a glowing haze; high is crystal, a bright crisp cone.' },
    dive: { default: 4.5, min: 2, max: 7, about: 'How far the fleck dives before it stops, in units.' },
    slope: { default: -28, min: -75, max: 15, about: 'Direction of the dive in degrees from level to the right: negative dives downward.' },
    glare: { default: 1, min: 0.5, max: 2, about: 'Size of the bright fleck at the cone\'s tip.' },
    ring: { default: 1, min: 0.5, max: 2, about: 'Size of the soft ring the cone fades into where the fleck stops.' },
    specks: { default: 1, min: 0, max: 3, about: 'Tiny bubbles and flecks drifting up out of the water along the path: 0 for none.' },
  },
  variants: {
    reactor: {
      about: 'A reactor pool: a long, needle-thin cone of deep blue in very clear water.',
      colors: ['#2f8dff', '#0b3fbf', '#7fd0ff', '#e6f4ff'], params: { angle: 11, length: 5, clarity: 1.4, glare: 1.2 }, glow: 1.3,
    },
    murky: {
      about: 'Murky water: a short, wide, dim cone inside a thick glowing haze.',
      params: { angle: 26, length: 2, clarity: 0.4, specks: 2.5 }, speed: 0.8,
    },
    toxic: {
      about: 'A sickly green glow for fallout, with a broad cone and a big stopping ring.',
      colors: ['#8dff3a', '#2f9f2a', '#e6ff9a', '#f4ffd0'], params: { angle: 22, ring: 1.6, specks: 2 }, glow: 1.4,
    },
    quick: {
      about: 'A fast, short flash: a small bright fleck and a stub of a cone, with no bubbles.',
      params: { length: 3, dive: 4, glare: 1, ring: 0.9, specks: 0 }, speed: 1.6,
    },
    fogTrail: {
      about: 'A warm glowing trail gliding softly through thick pale fog, leaving rising motes behind.',
      colors: ['#ffd166', '#e08a2e', '#ffebb3', '#fffaf0'],
      params: { angle: 11, length: 4.8, clarity: 0.3, dive: 6.2, slope: -4, glare: 1.85, specks: 3 },
      parts: {
        water: { colors: ['#b8cddb', '#87a3b5', '#dfebf2', '#f2f7fa'], size: 1.4, stretch: [1.3, 0.85], brightness: 1.8 },
        cone: { off: true },
        ring: { off: true },
        specks: { size: 4.5, stretch: [1.4, 0.9], delay: 0.24, speed: 1.28 },
      },
      density: 3, speed: 0.7, glow: 1.4,
    },
    spectralLance: {
      about: 'A ghostly violet lance skims forward, trailing turquoise bubbles and leaving a ripple where it stops.',
      colors: ['#7543ef', '#312595', '#55ccff', '#edfaff'],
      params: { angle: 8, length: 5.4, clarity: 1, dive: 7, slope: 0, glare: 1.15, ring: 1, specks: 2.6 },
      parts: {
        cone: { stretch: [1, 0.75] },
        fleck: { stretch: [1, 0.55] },
        water: { colors: ['#20baff', '#124698', '#008ba9', '#c6fffa'], stretch: [1, 0.55], brightness: 1.5 },
        specks: { colors: ['#02b7bf', '#1363cb', '#39ebdc', '#caffff'], size: 2.3, delay: 0.32, speed: 1.28 },
        ring: { colors: ['#00a7bb', '#2251c4', '#4aeeff', '#dbffff'], stretch: [1, 0.4] },
      },
      speed: 1.2, glow: 1.15,
    },
    flashlight: {
      about: 'A pale flashlight beam cutting through murky teal-green water filled with drifting silt and bubbles.',
      colors: ['#e4f7d4', '#6fa896', '#b8e0c4', '#f8ffec'],
      params: { angle: 19, length: 5.8, clarity: 0.9, dive: 2, slope: -12, glare: 1.45, specks: 3 },
      parts: {
        water: { colors: ['#1b574f', '#0d332e', '#3a7d70', '#6ca89a'], size: 1.5, brightness: 1.9 },
        ring: { off: true },
        specks: { size: 1.6, brightness: 1.2 },
      },
      density: 1.5, speed: 0.6, glow: 1.2,
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const theta = (p.slope * Math.PI) / 180;
    const hx = Math.cos(theta);
    const hy = Math.sin(theta);
    // The path runs from -dive/2 to +dive/2 along the heading (and gently forward in z in 3D), centred on the origin.
    const dive = p.dive;
    const diveZ = dive * 0.26;
    const S = p.length / REACH;
    const clear = p.clarity;
    const onDark = fx.look.backdrop !== 'light';
    // How far along its dive the fleck is at a time: quick off the mark, then coasting to rest.
    const along = (t: number): number => ease.outCubic(clamp01(t / TRAVEL));
    const head = (t: number): readonly [number, number, number] => {
      const f = along(t) - 0.5;
      return [hx * dive * f, hy * dive * f, diveZ * f];
    };
    // The unrecoloured water glow is the theme's own primary and secondary; a recolour reaches the same roles.
    const rim: Role = 'primary';
    const body: Role = 'secondary';

    // ---- the water: a soft blue-ish glow over the whole tank, thicker the murkier it is.
    if (soft) {
      fx.shape(glow, {
        name: 'water', facing: 'upright', pos: [0, 0, -0.35], size: [dive * 0.5 + p.length * 0.6 + 1, dive * 0.35 + p.length * 0.45 + 1], color: body, color2: 'accent', glow: 0.7,
        alpha: (u) => Math.min(0.5, 0.2 * (1.9 - clear)) * fade(0.2, 0.45)(u), p: { power: 1.4 },
      });
    }

    // ---- the cone: its tip rides the fleck. Its rim starts soft, sharpens to a crisp line while the fleck is fast, then
    // widens and melts away as the fleck slows, its reach drawing in toward the tip.
    const tan = Math.tan((p.angle * Math.PI) / 180);
    const coneDur = TOTAL * 0.82;
    const reachAt = (u: number): number => {
      const t = u * coneDur;
      const slow = ease.smooth(clamp01((t - 0.35 * TRAVEL) / (TRAVEL * 0.9)));
      return REACH * (1 - 0.65 * slow);
    };
    fx.shape(cone, {
      name: 'cone', dur: coneDur, facing: 'upright',
      pos: (u) => {
        const h = head(u * coneDur);
        // The quad sits behind the tip: its centre is APEX half-widths back along the heading.
        return [h[0] - hx * APEX * S, h[1] - hy * APEX * S, h[2] - 0.04 * S];
      },
      size: [S, S * 1.35], rot: theta, color: rim, color2: body, color3: 'accent', glow: 0.9,
      alpha: (u) => keys([0, 0], [0.08, 1], [0.55, 1], [1, 0])(u) * Math.min(1, 0.45 + 0.55 * clear),
      p: {
        apex: APEX, tan, len: reachAt,
        width: (u) => (soft ? 0.016 + 0.06 * ease.smooth(clamp01((u - 0.5) / 0.5)) : 0.055 * chunk),
        soft: (u) => 0.04 + 0.2 * (1 - ease.smooth(clamp01(u / 0.3))) + 0.3 * ease.smooth(clamp01((u - 0.55) / 0.45)) + 0.05 * (1.5 - clear),
        body: soft ? 0.3 * clear : 0,
      },
    });

    // ---- the fleck: a bright head that dives and coasts to rest, shrinking away as it stops.
    const fleckDur = TOTAL * 0.62;
    const fleckSize = (u: number): number => 0.2 * p.glare * chunk * keys([0, 0.4], [0.08, 1], [0.6, 0.9], [0.84, 0], [1, 0])(u);
    const fleckPos = (u: number): readonly [number, number, number] => head(u * fleckDur);
    fx.shape(disc, {
      name: 'fleck', dur: fleckDur, pos: fleckPos, size: (u) => fleckSize(u) * (flat ? 1.8 : 1.35), color: 'core', color2: 'core', glow: 1,
      alpha: 1, p: { radius: flat ? 0.55 : 0.6, bloom: 1.2 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'fleck', dur: fleckDur, pos: fleckPos, size: (u) => 0.85 * p.glare * keys([0, 0.4], [0.1, 1], [0.75, 0.8], [1, 0])(u),
        color: 'primary', color2: 'core', glow: 1, alpha: 0.7, p: { power: 1.6 },
      });
    }

    // ---- the ring: where the fleck stops, the last of the cone spreads out into a soft ring and fades.
    const stop = head(TRAVEL);
    const R = 1.5 * p.ring * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', facing: 'upright', at: TRAVEL * 0.7, dur: TOTAL - TRAVEL * 0.7 - 0.1, pos: stop, size: R, color: rim, color2: 'accent', color3: 'secondary', glow: 0,
        p: { radius: ramp(0.2, 0.9, ease.outCubic), width: keys([0, 0], [0.1, 0.16 * chunk], [1, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', facing: 'upright', at: TRAVEL * 0.7, dur: TOTAL - TRAVEL * 0.7 - 0.1, pos: stop, size: R * 1.2, color: rim, color2: 'accent', color3: 'secondary', glow: 0.9,
        alpha: keys([0, 0], [0.18, 0.8], [1, 0]), p: { radius: ramp(0.15, 0.78, ease.outCubic), width: ramp(0.16, 0.05, ease.out), bloom: 1.6 },
      });
    }

    // ---- the specks: small bubbles and flecks lifted out of the water along the dive, drifting up.
    if (p.specks > 0) {
      fx.sprites({
        name: 'specks', sprite: 'mote', count: 14 * p.specks * (0.5 + 0.5 * clear) * k, emit: TRAVEL * 0.9, life: [0.6, 1.0],
        from: { shape: 'line', from: [-hx * dive * 0.5, -hy * dive * 0.5], to: [hx * dive * 0.5, hy * dive * 0.5] },
        depthOffset: (pt) => {
          const f = Math.max(-0.5, Math.min(0.5, (pt.x * hx + pt.y * hy) / Math.max(dive, 0.01)));
          return diveZ * f + (pt.r[3] - 0.5) * 0.6;
        },
        dir: Math.PI / 2, spread: 1.4, speed: [0.1, 0.5], gravity: -0.7, drag: 1, size: [0.05 * chunk, 0.09 * chunk],
        sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.9], [1, 0]), alphaOver: pix ? undefined : fade(0.15, 0.4),
        color: onDark ? ['core', 'accent', 'secondary', 'primary'] : ['accent', 'primary', 'secondary'], glow: 0.9,
      });
    }

    fx.sound('sweep', { volume: 0.5, pitch: 1.3 });
    fx.sound('sparkle', { at: TRAVEL * 0.7, volume: 0.3, pitch: 0.8 });
  },
});
