import { defineEffect, ease, fall } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import {
  balloonSolid, basketSolid, envelopeProfile, flightEnvelope, wickerCarrier,
} from '../../shapes/balloon-basket-bump.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));
const clamp = (x: number) => Math.max(-1, Math.min(1, x));

// The solids stand on the ground plane (three.js floor), so their heights are fixed and clear of the floor. The
// flat 2D view looks down 30 degrees (screen y = 0.866 * height + 0.5 * away), so each solid's depth is solved so
// that this projection lands on its original 2D drawing: the silhouette keeps the drawing's place while the
// bodies gain real thickness and move toward and away from the viewer.
const ENV_HEIGHT = 0.78;
const BASKET_HEIGHT = 0.39;
const FLAT = Math.sqrt(0.75);
const HEM = 0.921 * 1.1 - 0.95; // distance from the 2D envelope centre to its skirt hem, in radius units
const BASKET_DEPTH = 1.1;
const BASKET_SOLID = basketSolid(BASKET_DEPTH);
// Widest radius of the envelope profile in local units: the mesh origin sits at the canopy edge, one half-width
// off the axis, so a flat host that stretches the batch to twice its width doubles the whole canopy.
const ENV_HALF = Math.max(...envelopeProfile().map(([r]) => r));
const ENVELOPE_SOLIDS: Record<string, ReturnType<typeof balloonSolid>> = {};
const envelopeSolid = (panels: number, side: number) =>
  (ENVELOPE_SOLIDS[`${panels}:${side}`] ??= balloonSolid(panels, side * ENV_HALF));

export default defineEffect({
  id: 'impact.balloon-basket-bump',
  title: 'Balloon basket bump',
  category: 'impact',
  use: 'Place at the point where two hot air balloon baskets knock rims and swing apart.',
  find: {
    en: ['balloon baskets colliding then scattering', 'hot air balloons bumping', 'suspended baskets swinging apart', 'gondola collision', 'wicker basket rebound'],
    zh: ['热气球吊篮相撞后散开', '吊篮碰撞反弹', '热气球相撞', '藤篮摇摆分开'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2, extent: 2.65, extentMax: 3.55, center: [0, 1.25],
  kind: 'figure', objects: ['balloons', 'ropes', 'baskets'],
  params: {
    radius: { default: 0.82, min: 0.64, max: 1.03, about: 'Half width of each striped envelope in units.' },
    basket: { default: 0.48, min: 0.36, max: 0.61, about: 'Half width of each wicker carrier in units.' },
    rigging: { default: 1.18, min: 1, max: 1.56, about: 'Distance from the burner to the basket centre.' },
    approach: { default: 0.66, min: 0.45, max: 0.88, about: 'Seconds of inward swing before the rims meet.' },
    recoil: { default: 0.62, min: 0.28, max: 0.89, about: 'Peak angle of the outward swing in radians.' },
    drift: { default: 0.86, min: 0.35, max: 1.36, about: 'How far each balloon pulls away after the knock.' },
    panels: { default: 5, min: 3, max: 9, about: 'Number of coloured fabric panels across each canopy.' },
    sparks: { default: 9, min: 4, max: 16, about: 'Number of short flecks at the point of contact.' },
  },
  variants: {
    glancing: { about: 'A quiet brush with a shallow backswing and only a few flecks.',
      params: { recoil: 0.28, drift: 0.41, sparks: 4, approach: 0.86 }, scale: 0.82, shake: 0 },
    regatta: { about: 'Bright racing balloons with narrow stripes snap wide apart.',
      colors: ['#ff5355', '#353c91', '#ffcb54', '#fff2cd'], params: { panels: 9, approach: 0.48, drift: 1.27, recoil: 0.8 }, speed: 1.12 },
    freight: { about: 'Large cargo baskets on long lines swing beneath broad blue panels.',
      colors: ['#3896ae', '#193253', '#e49741', '#ffedba'], params: { basket: 0.61, rigging: 1.52, panels: 3 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, basket, rigging, approach, recoil, drift, panels, sparks } = fx.p as
      Record<'radius' | 'basket' | 'rigging' | 'approach' | 'recoil' | 'drift' | 'panels' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const hit = approach / fx.duration;
    const calm = fx.reduced;
    const travel = calm ? 0.38 : 1;
    // Position the near corner of each rolled rim at the origin on contact.
    const contactX = radius * 0.96 + 0.08;
    const tilt = -0.44 * Math.asin((contactX - 0.92 * basket) / rigging);
    const lean = Math.asin((contactX - basket * (0.92 * Math.cos(tilt) + 0.42 * Math.sin(tilt))) / rigging);
    const contactY = rigging * Math.cos(lean) - basket * (0.42 * Math.cos(tilt) - 0.92 * Math.sin(tilt));
    const scale = (u: number) => k * ease.outCubic(unit(u / 0.14)) * ease.smooth(unit((0.985 - u) / 0.25));
    const envAway = (bottom: number) => 2 * (bottom - FLAT * ENV_HEIGHT);
    const basAway = (centre: number) => 2 * (centre - FLAT * BASKET_HEIGHT);
    const panelsN = Math.max(4, Math.round(panels));
    const rim = 0.42 + 0.03 * panels;
    for (const side of [-1, 1]) {
      const phase = fx.rand.angle();
      const pace = 1 + 0.065 * Math.sin(phase);
      const sail = 0.24 * Math.cos(phase);
      // The burner changes course slowly. The load reverses almost instantly,
      // passes under the burner, then swings back through a smaller arc.
      const pose = (u: number) => {
        const before = unit(1 - u / hit);
        const after = unit((u - hit - 0.036) / (1 - hit - 0.036));
        const t = after * pace;
        const retreat = ease.smooth(unit(t * 1.55));
        const swing = calm ? -lean * (1 - ease.out(t)) + 0.18 * recoil * Math.sin(Math.PI * t)
          : -lean * Math.cos(t * 10) * Math.exp(-4.5 * t) + recoil * Math.sin(t * 10) * Math.exp(-2.55 * t);
        const angle = side * (before > 0 ? -lean + travel * (lean + 0.19) * Math.sin(before * 1.57) : swing);
        const x = side * (contactX + travel * (0.61 * before * before + drift * retreat));
        const y = contactY + travel * (before * (0.19 + sail) + retreat * (0.25 + sail + 0.15 * side));
        const size = scale(u);
        const turn = -angle * tilt / lean;
        const dx = (k - size) * x;
        const dy = (k - size) * y;
        return { x, y, size, dx, dy, before, retreat, angle: turn, sin: Math.sin(turn), cos: Math.cos(turn),
          bx: x + rigging * Math.sin(angle), by: y - rigging * Math.cos(angle) };
      };
      // Vertical placement of the solids, with the depth that keeps their 30-degree flat projection on the drawing.
      // The envelope hangs off its origin at the canopy rim, so the translation that puts the flat silhouette on
      // its drawn x is shifted outward by one half width; the axis in space lands just outside the drawn x.
      const envPlace = (u: number) => {
        const { x, y, size, before, retreat } = pose(u);
        const R = k * x;
        const away = envAway(k * y - HEM * radius * size);
        const tilt = side * (0.05 * retreat - 0.04 * before);
        const envSize = radius * size;
        const half = ENV_HALF * envSize * Math.cos(tilt);
        const px = R + side * half;
        const py = away;
        const front = px >= 0;
        const rot = front ? Math.atan2(py, px) : Math.atan2(-py, -px);
        const reach = (front ? 1 : -1) * Math.hypot(px, py);
        const off = -side * ENV_HALF * envSize * Math.cos(tilt);
        return {
          radius: reach, rot, tilt,
          x: px + Math.cos(rot) * off, away: py + Math.sin(rot) * off,
          floor: ENV_HEIGHT + side * ENV_HALF * envSize * Math.sin(tilt),
        };
      };
      const basPlace = (u: number) => {
        const { x, y, size, bx, by, angle } = pose(u);
        const R = (k - size) * x + size * bx;
        const away = basAway((k - size) * y + size * by);
        return { radius: Math.hypot(R, away), rot: Math.atan2(away, R), tilt: angle, away, x: R };
      };
      for (const edge of [-1, 1]) {
        fx.ribbon({ name: 'ropes', dur: fx.duration, color: ['accent', 'primary', 'secondary'],
          width: u => (fx.look.theme.pixel > 0 ? 0.106 : 0.075) * scale(u), taper: () => 1,
          alpha: u => ease.smooth(unit((0.97 - u) / 0.11)),
          path: (s, u) => {
            const { x, y, size, dx, dy, bx, by, sin, cos, before, retreat } = pose(u);
            const ax = x + edge * 0.14 * radius;
            const ex = bx + basket * (edge * 0.7 * cos - 0.41 * sin);
            const ey = by + basket * (edge * 0.7 * sin + 0.41 * cos);
            // The planar track is unchanged; depth runs from the skirt down to the basket rim.
            const zStart = -envPlace(u).away + edge * 0.10 * radius * size;
            const zEnd = -basPlace(u).away + edge * 0.30 * basket * size;
            return [
              dx + size * (ax + (ex - ax) * s), dy + size * (y + (ey - y) * s),
              zStart + (zEnd - zStart) * s,
            ];
          },
        });
      }
      // The striped envelope: a solid of revolution, upright above the burner, leaning with its sway.
      fx.mesh({ name: 'balloons', dur: fx.duration, geometry: envelopeSolid(panelsN, side),
        count: 1, variation: 0, pos: [0, 0, ENV_HEIGHT],
        size: u => radius * scale(u), radius: u => envPlace(u).radius, rot: u => envPlace(u).rot, tilt: u => envPlace(u).tilt,
        color: side > 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', rim, emissive: 0.16,
        fallback: { shape: flightEnvelope, spec: {
          name: 'balloons', dur: fx.duration,
          size: [u => radius * scale(u), u => radius * 1.1 * scale(u)],
          pos: u => {
            const { x, y, size } = pose(u);
            return [k * x, k * y + size * 0.95 * radius];
          },
          color: side > 0 ? 'primary' : 'accent', color2: side > 0 ? 'core' : 'secondary',
          color3: side > 0 ? 'secondary' : 'core',
          p: { panels: Math.round(panels), turn: u => sail + travel * 0.28 * Math.sin(phase + 5 * u) },
        } },
      });
      // The wicker carrier: a solid open tub with a rolled rail and recessed floor, swinging beneath the burner.
      fx.mesh({ name: 'baskets', dur: fx.duration, geometry: BASKET_SOLID,
        count: 1, variation: 0, pos: [0, 0, BASKET_HEIGHT],
        size: u => basket * scale(u), radius: u => basPlace(u).radius, rot: u => basPlace(u).rot, tilt: u => basPlace(u).tilt,
        color: 'secondary', color2: 'accent', color3: 'core', rim: 0.5, emissive: 0.12,
        fallback: { shape: wickerCarrier, spec: {
          name: 'baskets', dur: fx.duration,
          size: [u => basket * scale(u), u => basket * 0.7 * scale(u)],
          pos: u => { const { bx, by, size, dx, dy } = pose(u); return [dx + size * bx, dy + size * by]; },
          rot: u => pose(u).angle, color: 'accent', color2: 'secondary', color3: 'core', p: { weave: 5 },
        } },
      });
    }
    fx.shape(burst, { name: 'knock', at: approach, dur: 0.24, rot: fx.rand.angle(),
      size: u => basket * k * (calm ? 0.7 : 1.14) * (0.42 + ease.out(unit(u * 4))) * (1 - u * u),
      color: 'accent', color2: 'core', p: { spikes: 7, inner: 0.33, sharp: 1.2 }, glow: 0.4 });
    fx.sprites({ name: 'flecks', at: approach + 0.025, sprite: 'spark', count: sparks * fx.intensity,
      life: [0.21, 0.42], speed: [2 * travel, 5 * travel], gravity: 4, drag: 2.8,
      size: [0.04, 0.077], sizeOver: fall(0.27), aspect: [1.4, 2.8], color: ['core', 'accent', 'primary'], glow: 0.5,
      depthOffset: p => (p.r[3] - 0.5) * 0.55 * (0.35 + 0.65 * p.u) });
    fx.signal('contact', approach);
    fx.feel({ at: approach, shake: 0.09, hitstop: 28 });
    fx.sound('hit', { at: approach, volume: 0.65, pitch: 0.86 });
  },
});
