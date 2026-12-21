import { defineEffect, ease, type Fx, type MeshSpec, type Role } from '../../core/index.ts';
import { platypusBill } from '../../shapes/platypus-bill.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

const SMOOTH = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// The painted bill's outer signed distance in its own uv space (the same formula as shapes/platypus-bill.ts, without
// the nostril holes). Negative inside; 0 on the outline.
function billDistance(ux: number, uy: number): number {
  const x = ux, y = Math.abs(uy);
  const shield = 1 - SMOOTH(-0.82, -0.4, x);
  const w = 0.49 + 0.32 * SMOOTH(-0.5, 0.34, x) + 0.38 * shield;
  const front = Math.hypot(1.45 * Math.max(0, x - 0.35), y) - w;
  const back = -0.57 - x - 0.32 * SMOOTH(0.05, 0.85, y);
  return Math.max(front, back) + 0.34 * Math.max(0, 0.18 - Math.abs(front - back));
}

/** The contour of the painted outline pulled in by `inset` uv units, sampled round the origin. */
function billContour(inset: number, n = 64): (readonly [number, number])[] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let lo = 0, hi = 0;
    while (hi < 1.4 && billDistance(dx * hi, dy * hi) < -inset) hi += 0.004;
    for (let k = 0; k < 36; k += 1) {
      const mid = (lo + hi) / 2;
      if (billDistance(dx * mid, dy * mid) < -inset) lo = mid; else hi = mid;
    }
    const r = (lo + hi) / 2;
    pts.push([dx * r, dy * r]);
  }
  return pts;
}

// The solid follows the painted outline just inside it: in flat hosts it is drawn as the front silhouette, and its
// colour there is close to the backdrop so the glowing painted face composites over it unchanged.
const BILL_CONTOUR = billContour(0.012);
// Flat hosts draw ground solids with height foreshortened by cos 30 = 0.866; the outline is stretched by 1/0.866 so
// the flat silhouette matches the painted face's height, while in 3D the solid is a full-height body.
const FLAT_STRETCH = 1 / Math.sqrt(0.75);

/** Solid bill: the outline stretched to the bill's breadth/length ratio, extruded through its thickness. */
function billSolid(aspect: number, depth: number, bevel: number): MeshSpec['geometry'] {
  const outline = BILL_CONTOUR.map(([x, y]) => [x, y * aspect * FLAT_STRETCH] as const);
  return { kind: 'extrude', outline, depth, bevel };
}

function build(fx: Fx) {
  const { reach, length, breadth, count, shutter, lip, impact, snap } = fx.p as Record<
    'reach' | 'length' | 'breadth' | 'count' | 'shutter' | 'lip' | 'impact' | 'snap', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const travel = reach * k * (calm ? 0.12 : 1);
  const drift = fx.rand.range(-0.18, 0.18) * travel;
  const copies = calm ? 1 : Math.max(1, Math.round(count * k));
  const life = 0.4;
  const progress = (t: number) => ease.smooth(unit(t / snap));
  const weight = (t: number) => ease.out(unit(t / 0.066)) * ease.smooth(unit((life - t) / 0.21));
  const tip = (t: number, lag = 0) => travel * (progress(t - lag) - 1 - 0.22 * ease.out(unit((t - snap) / 0.19)));
  const height = (t: number) => drift * (1 - progress(t));
  const half = length * k * 0.55;
  const wide = breadth * k * 0.58;
  // The strike lands at the chest of the target: the whole play sits LIFT above the floor it is previewed on,
  // and the declared centre moves with it so the flat 2D framing stays exactly where it was.
  const lift = 1.35;
  // The bill's proportions in space: local outline up is its half-breadth relative to its half-length.
  const aspect = wide / half;
  // Solid bill: a thick paddle, 0.42 of its half-length through its depth, chamfered at the edge.
  const billDepth = 0.42;
  const billGeo = billSolid(aspect, billDepth, 0.025);
  // In flat hosts the front silhouette stands in for the bill; colouring it with the backdrop's own role keeps the
  // glowing painted face compositing over it exactly as it did over the backdrop. A recoloured play takes the game's
  // colours on the solid as well.
  const onLight = fx.look.backdrop === 'light';
  const recoloured = fx.recoloured('bill');
  const solidColor: Role = recoloured ? 'secondary' : onLight ? 'light' : 'ink';
  const solidColor2: Role = recoloured ? 'primary' : solidColor;
  const solidColor3: Role = recoloured ? 'accent' : solidColor;
  // The whole assembly sits BEHIND the play plane by this much (the mesh's away, the ribbons' depth): it balances
  // the flat 2D projection of a ground mesh (height foreshortened to cos 30 = 0.866, plus half its depth offset).
  const back = 0.268 * lift;
  // The solid's vertical drift follows the painted face's smooth settle: offset + drag travel approximates
  // drift * (1 - smooth(age / snap)) within about a fifth of the drift over the bill's visible life.
  const driftDrag = 1.426 / snap;
  const driftP = 1.0312;
  const driftC = -1.075;
  const solidHeight = lift + (drift * driftP) / 0.866;
  const solidRise = (drift * driftC * driftDrag) / 0.866;
  // The painted face rides just in front of the solid's front face, which sits at -back + radius*depth/2.
  const faceZ = (_u: number, radius: number) => -back + radius * (billDepth / 2) + 0.012;

  // The leading bill's own curves (no lag, full scale): shared by the solid and the leading painted face.
  const leadScale = (u: number) => weight(u * life);
  const leadSquash = (u: number) => (calm ? 0 : 0.14) * Math.exp(-(((u * life - snap) / 0.035) ** 2));
  const leadRadius = (u: number) => half * leadScale(u) * (1 - leadSquash(u));
  const leadX = (u: number) => tip(u * life) - 0.91 * leadRadius(u);
  const leadY = (u: number) => height(u * life);

  // The solid bill is drawn first: in flat hosts its front silhouette stands in for the bill and its colour is close
  // to the backdrop's, so marks, echoes and the glowing painted face composite over it as they did over the backdrop.
  fx.mesh({
    name: 'bill', dur: life, variation: 0,
    geometry: billGeo,
    // One-count mesh: rot 0 turns its radial travel onto +x, so the radius curve carries the strike's x motion.
    pos: [0, back, solidHeight],
    radius: leadX, size: leadRadius,
    lift: solidRise, drag: driftDrag,
    color: solidColor, color2: solidColor2, color3: solidColor3,
    alpha: 1, rim: 0.12, emissive: 0.18,
    fallback: 'none',
  });

  // Streaks skim the sides of the flaring shield and pull in after contact.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const lane = side * wide * (0.74 + 0.29 * j + fx.rand.range(-0.05, 0.05));
      const span = shutter * fx.rand.range(0.85, 1.22);
      fx.ribbon({
        name: 'slipstream', dur: life, segments: 20,
        path: (s, u) => {
          const t = life * u - span * (1 - s);
          return [
            tip(t) - half * (1.68 - 1.06 * s) * weight(life * u),
            lift + height(t) + lane * (1 - 0.23 * s * s) * weight(life * u),
            -back + side * (0.16 + 0.16 * j + 0.12 * s) * weight(life * u),
          ];
        },
        width: u => wide * (j ? 0.1 : 0.22) * weight(life * u) * (1 - u * u),
        taper: s => Math.sin(Math.PI * s) ** 0.65,
        color: j ? 'accent' : ['secondary', 'primary', 'core'], glow: 0.32,
      });
    }
  }

  // Each exposure follows the same strike, with its own delayed contact and shorter hold.
  for (let i = copies; i >= 0; i--) {
    const old = i / copies;
    const lag = shutter * old * (calm ? 0.25 : 1);
    const scale = (u: number) => weight(u * life) * (1 - 0.12 * old);
    const squash = (u: number) => (calm ? 0 : 0.14) * Math.exp(-(((u * life - lag - snap) / 0.035) ** 2));
    const radius = (u: number) => half * scale(u) * (1 - squash(u));
    const x = (u: number) => tip(u * life, lag) - 0.91 * radius(u) - 0.24 * old * radius(u);
    const y = (u: number) => height(u * life - lag);
    const alpha = i && !flat ? 0.7 - 0.31 * old : 1;
    // Painted dorsal copies stand upright in space: the leading bill rides on the solid's front face, the trailing
    // impressions step further back in depth behind it. In flat 2D hosts the depth is ignored, keeping the drawing.
    fx.shape(platypusBill, {
      name: i ? 'echoes' : 'bill', dur: life,
      pos: i
        ? (u: number) => [x(u), lift + y(u), -back - (0.16 + 0.26 * old)]
        : (u: number) => [x(u), lift + y(u), faceZ(u, radius(u))],
      facing: 'upright',
      size: [radius, (u: number) => wide * scale(u) * (1 + squash(u))],
      color: i ? 'secondary' : 'primary', color2: i ? 'accent' : 'secondary', color3: 'accent',
      alpha, glow: i ? 0.25 : 0.07,
      p: { trace: i ? 0.21 - 0.062 * old : 0, rim: lip },
    });
  }

  // A fan of short pressure ticks opens from the point of contact.
  for (let i = -2; i <= 2; i++) {
    const angle = (i + fx.rand.range(-0.15, 0.15)) * 0.68;
    const reachOut = impact * k * fx.rand.range(0.7, 1.12) * (calm ? 0.55 : 1);
    fx.ribbon({
      name: 'contact', at: snap, dur: 0.26, segments: 10,
      path: (s, u) => {
        const r = reachOut * (0.05 + 0.38 * ease.out(u) + 0.61 * s * ease.outCubic(unit(u * 1.6)));
        return [Math.cos(angle) * r, lift + Math.sin(angle) * r, -back + i * 0.22 * r];
      },
      width: u => 0.29 * reachOut * ease.out(unit(u * 7)) * (1 - u) ** 1.25,
      taper: s => Math.sin(Math.PI * s) ** 0.6,
      color: ['core', 'accent', 'primary'], glow: 0.44,
    });
  }
  fx.feel({ at: snap, shake: 0.08 });
  fx.sound('hit', { at: snap });
}

export default defineEffect({
  id: 'trail.platypus-bill-strike', category: 'trail', title: 'Platypus bill strike blur',
  use: 'Place at the contact point of a platypus jab, with the broad bill striking along positive X.',
  find: {
    en: ['platypus beak strike motion blur', 'duckbill jab afterimage', 'flat bill attack smear', 'platypus bill strike'],
    zh: ['鸭嘴兽喙击动态模糊', '鸭嘴兽突击残影', '扁嘴前冲拖影'],
  },
  events: ['hit.light'], timing: 'once', duration: 0.49, elemental: true,
  kind: 'echo', objects: ['bill'], center: [-1.14, 1.35], extent: 2.1, extentMax: 3.05,
  params: {
    reach: { default: 1.55, min: 0.95, max: 2.05, about: 'Forward travel to contact in units.' },
    length: { default: 1.52, min: 1.1, max: 1.92, about: 'Length from the soft shield to the tip.' },
    breadth: { default: 1.04, min: 0.76, max: 1.36, about: 'Width across the paddle at its widest point.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of trailing bill impressions.' },
    shutter: { default: 0.115, min: 0.058, max: 0.16, about: 'Seconds of motion caught behind the tip.' },
    lip: { default: 0.155, min: 0.09, max: 0.26, about: 'Thickness of the coloured rim of the bill.' },
    impact: { default: 0.74, min: 0.48, max: 0.94, about: 'Length of the pressure marks beyond the tip.' },
    snap: { default: 0.155, min: 0.115, max: 0.205, about: 'Seconds before the bill hits the target.' },
  },
  variants: {
    quickPeck: { about: 'A small, quick peck with just one trailing contour.', speed: 1.3, scale: 0.8, params: { count: 1, shutter: 0.07, reach: 1.1, snap: 0.12 } },
    paddleSlap: { about: 'A wide, heavy slap with a thick lip and strong impact marks.', params: { breadth: 1.35, length: 1.28, lip: 0.25, impact: 0.94, snap: 0.19 } },
    longExposure: { about: 'Five overlapping bill prints stretch out behind a long lunge.', params: { count: 5, reach: 2.05, shutter: 0.16 }, speed: 0.8, parts: { contact: { off: true } } },
  },
  build, reduced: build,
});
