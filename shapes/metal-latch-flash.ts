import { defineShape } from '../core/index.ts';
import type { MeshSpec, Vec2 } from '../core/index.ts';

// Distances are measured in units of the mounting plate's half span.
export const latchHardware = defineShape({
  name: 'latch-hardware',
  about: 'Slotted mounting plates, a sliding barrel with a hanging grip and two rolled straps.',
  params: { height: 0.34, radius: 0.09, grip: 0.4, slide: 0, shine: 0, sweep: 0, band: 0.18 },
  glsl: `
float latchBox(vec2 pt, vec2 halfSize, float corner) {
  vec2 d = abs(pt) - halfSize + corner;
  return length(max(d, vec2(0.0))) + min(max(d.x,d.y),0.0) - corner;
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0,0.04);
  float h = p_height;
  float r = p_radius;
  float plate = min(latchBox(q+vec2(0.215,0.0),vec2(0.705,h),0.055),
                    latchBox(q-vec2(0.74,0.0),vec2(0.18,h),0.048));
  float rim = fillw(plate+0.038,0.06);
  float reflection = q.x - 0.38*q.y;
  float wash = 1.0 - smoothstep(0.0,p_band,abs(reflection-p_sweep));
  vec3 shade = c1*0.43;
  vec3 face = mix(c1,c0,0.24+0.14*q.y/h+0.08*cos(reflection*14.0));
  vec3 metal = mix(mix(shade,c2,step(0.0,q.y)*0.65),face,rim);
  // Recesses and two pairs of slotted screw heads.
  vec2 screw = vec2(min(abs(q.x+0.815),min(abs(q.x-0.388),abs(q.x-0.74))),abs(q.y)-h+0.087);
  float cap = length(screw);
  metal = mix(metal,shade,fillw(cap-0.058,0.08));
  vec3 screwFace = mix(c0,c2,smoothstep(-0.04,0.04,screw.y));
  metal = mix(metal,screwFace,fillw(cap-0.041,0.06));
  metal = mix(metal,shade,fillw(max(cap-0.032,abs(screw.y-0.5*screw.x)-0.009),0.025));
  float slot = latchBox(q+vec2(0.18,0.065),vec2(0.315,0.09),0.068);
  metal = mix(metal,shade,fillw(slot,0.10));
  float bolt = latchBox(q-vec2(0.083-p_slide,0.0),vec2(0.741,r),0.031);
  float belly = q.y/r;
  vec3 steel = mix(c1,c0,smoothstep(-0.95,0.45,belly));
  steel = mix(steel,c2,0.93*fillw(abs(belly-0.39)*r-0.019,0.04));
  steel = mix(steel,c0,0.6*fillw(abs(belly+0.76)*r-0.008,0.03));
  metal = mix(metal,shade,fillw(bolt-0.017,0.06));
  metal = mix(metal,steel,fillw(bolt,0.07));
  // The right-hand strap receives the nose; the centre stays open for the grip.
  float strapX = min(abs(q.x+0.616),min(abs(q.x-0.213),abs(q.x-0.74)));
  float strap = latchBox(vec2(strapX,q.y),vec2(0.091,r+0.068),0.023);
  vec3 rolled = mix(c1,c0,smoothstep(-r,r,q.y));
  rolled = mix(rolled,c2,0.85*fillw(abs(q.y-0.065)-0.022,0.05));
  rolled = mix(rolled,c2,0.58*fillw(abs(strapX-0.067)-0.009,0.022));
  metal = mix(metal,shade,fillw(strap-0.019,0.05));
  metal = mix(metal,rolled,fillw(strap,0.07));
  vec2 hand = q+vec2(0.08+p_slide,0.0);
  float stem = latchBox(hand+vec2(0.0,p_grip*0.5),vec2(0.044,p_grip*0.5+0.025),0.023);
  vec2 knob = hand+vec2(0.0,p_grip);
  float handle = min(stem,min(length(knob)-0.109,length(hand)-0.076));
  vec3 handleMetal = mix(c1,c0,0.86*fillw(abs(hand.x+0.012)-0.029,0.05));
  handleMetal = mix(handleMetal,mix(c1,c0,fillw(length(knob-vec2(-0.018,0.026))-0.085,0.08)),fillw(length(knob)-0.115,0.10));
  handleMetal = mix(handleMetal,c2,fillw(min(length(knob-vec2(-0.034,0.045)),length(hand-vec2(-0.014,0.027)))-0.028,0.05));
  metal = mix(metal,shade,fillw(handle-0.018,0.04));
  metal = mix(metal,handleMetal,fillw(handle,0.055));
  float d = min(plate,min(bolt-0.012,handle-0.016));
  float gleam = p_shine*(0.2+0.73*wash+0.30*fillw(bolt,0.13));
  metal = mix(metal*(0.69+0.31*p_shine),c2,min(1.0,gleam));
  return vec4(inked(metal,d),fillw(d,0.14));
}`,
});

export const latchGlint = defineShape({
  name: 'latch-glint',
  about: 'Four polished points with a narrow cross reflection and a luminous centre.',
  params: { breadth: 0.12, tilt: 0.1, reach: 0.4, centerX: 0.74, centerY: 0.11, wiggle: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  float jitter = (SEED-0.5)*p_wiggle*U*step(0.3,p_breadth);
  vec2 local = (uv - vec2(p_centerX+jitter,p_centerY-jitter*0.6))/max(p_reach,0.001);
  vec2 q = abs(vec2(local.x+p_tilt*local.y,local.y-p_tilt*local.x));
  float a = max(q.x,q.y);
  float b = min(q.x,q.y);
  float ray = max(a-0.91,b-p_breadth*pow(max(0.0,1.0-a/0.91),2.8)-0.016);
  float distanceToTip = min(ray,length(q)-p_breadth*0.61);
  vec3 tint = mix(c0,c1,fillw(distanceToTip+0.024,0.055));
  return vec4(tint,fillw(distanceToTip,0.085));
}`,
});

// ---------------------------------------------------------------------------------------------------------------
// Solid hardware for the 3D view. Coordinates are the drawing's own (right, up) units; local z is the upright axis.
// Flat hosts squash a solid's upright axis to cos(30 deg), so the local heights are pre-divided by cos(30 deg) and
// the 2D silhouette lands exactly where the old drawn hardware was.
type Solid = Exclude<MeshSpec['geometry'], string>;
const ZK = Math.sqrt(0.75);
/** Reference sizes the solids are authored at; each layer's size curve carries the parameter as a scale. */
const PLATE_UNIT = 0.34;
const BARREL_UNIT = 0.095;
const GRIP_UNIT = 0.45;

/** A counterclockwise rounded rectangle sampled `seg` steps per corner. */
function roundedRect(x0: number, y0: number, x1: number, y1: number, corner: number, seg: number): Vec2[] {
  const out: Vec2[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [x0 + corner, y0 + corner, Math.PI],
    [x1 - corner, y0 + corner, Math.PI * 1.5],
    [x1 - corner, y1 - corner, 0],
    [x0 + corner, y1 - corner, Math.PI * 0.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (Math.PI * 0.5 * k) / seg;
      out.push([cx + Math.cos(a) * corner, cy + Math.sin(a) * corner]);
    }
  }
  return out;
}

function insidePoly(poly: readonly Vec2[], p: Vec2): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

const cross2 = (a: Vec2, b: Vec2, c: Vec2): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** The outer boundary of a union of counterclockwise simple polygons (rounded plates, straps and bolt). */
function unionOutline(polys: readonly (readonly Vec2[])[]): Vec2[] {
  const snap = (x: number, y: number): Vec2 => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];
  const key = (p: Vec2): string => Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5);
  const edges: { a: Vec2; b: Vec2; owner: number }[] = [];
  polys.forEach((poly, owner) => {
    for (let i = 0; i < poly.length; i++) edges.push({ a: poly[i]!, b: poly[(i + 1) % poly.length]!, owner });
  });
  const pieces: [Vec2, Vec2][] = [];
  for (const { a, b, owner } of edges) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const ts = [0, 1];
    for (const { a: c, b: e } of edges) {
      const fx = e[0] - c[0], fy = e[1] - c[1];
      const den = dx * fy - dy * fx;
      if (Math.abs(den) >= 1e-12) {
        const t = ((c[0] - a[0]) * fy - (c[1] - a[1]) * fx) / den;
        const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
        if (t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9) ts.push(t);
      }
    }
    ts.sort((x, y) => x - y);
    for (let i = 1; i < ts.length; i++) {
      const t0 = ts[i - 1]!, t1 = ts[i]!;
      if (t1 - t0 >= 1e-9) {
        const tm = (t0 + t1) * 0.5;
        const mid: Vec2 = [a[0] + dx * tm, a[1] + dy * tm];
        const hidden = polys.some((poly, k) => k !== owner && insidePoly(poly, mid));
        if (!hidden) pieces.push([snap(a[0] + dx * t0, a[1] + dy * t0), snap(a[0] + dx * t1, a[1] + dy * t1)]);
      }
    }
  }
  const next = new Map<string, [Vec2, Vec2]>();
  for (const piece of pieces) if (!next.has(key(piece[0]))) next.set(key(piece[0]), piece);
  const start = pieces[0];
  if (!start) throw new RangeError('Mesh: empty outline union');
  const loop: Vec2[] = [];
  let cur: [Vec2, Vec2] | undefined = start;
  for (let n = 0; cur && n <= pieces.length; n++) {
    loop.push(cur[0]);
    const step = next.get(key(cur[1]));
    cur = step && step !== start ? step : undefined;
  }
  const out: Vec2[] = [];
  for (let i = 0; i < loop.length; i++) {
    const a = loop[(i + loop.length - 1) % loop.length]!, b = loop[i]!, c = loop[(i + 1) % loop.length]!;
    if (Math.abs(cross2(a, b, c)) >= 1e-7) out.push([b[0], b[1] / ZK]);
  }
  return out;
}

/** Large mounting plate behind the barrel, its top and bottom set by the plate parameter. */
export function latchMainPlate(height: number): Solid {
  const k = PLATE_UNIT / height;
  return {
    kind: 'extrude',
    outline: roundedRect(-0.92, 0.04 - height, 0.49, 0.04 + height, 0.055, 3).map(([x, y]): Vec2 => [x * k, (y * k) / ZK]),
    depth: 0.12 * k, bevel: 0.03 * k,
  };
}

/** Small catch plate on the right that receives the bolt's nose. */
export function latchRightPlate(height: number): Solid {
  const k = PLATE_UNIT / height;
  return {
    kind: 'extrude',
    outline: roundedRect(0.56, 0.04 - height, 0.92, 0.04 + height, 0.048, 3).map(([x, y]): Vec2 => [x * k, (y * k) / ZK]),
    depth: 0.12 * k, bevel: 0.03 * k,
  };
}

/** The sliding bolt with its three rolled straps as one machined bar, in front of the plates. */
export function latchBolt(radius: number): Solid {
  const k = BARREL_UNIT / radius;
  const strap = radius + 0.068;
  const parts: Vec2[][] = [
    roundedRect(0.083 - 0.741, 0.04 - radius, 0.083 + 0.741, 0.04 + radius, 0.031, 2),
    ...[-0.616, 0.213, 0.74].map((cx) => roundedRect(cx - 0.091, 0.04 - strap, cx + 0.091, 0.04 + strap, 0.03, 2)),
  ];
  return {
    kind: 'extrude',
    outline: unionOutline(parts).map(([x, y]): Vec2 => [x * k, y * k]),
    depth: 2 * radius * k, bevel: 0.02 * k,
  };
}

/** The hanging grip: a turned ball knob on a narrow stem with a round collar under the bolt. */
export function latchGrip(grip: number): Solid {
  const k = GRIP_UNIT / grip;
  const yk = 0.04 - grip;
  const Rk = 0.109, Rc = 0.076;
  const should = Math.sqrt(Rc * Rc - 0.044 * 0.044);
  const at = (y: number, r: number): Vec2 => [r * k, (y * k) / ZK];
  const collar = (dy: number): Vec2 => at(0.04 + dy, Math.sqrt(Math.max(0, Rc * Rc - dy * dy)));
  const profile: Vec2[] = [
    at(yk - Rk, 0),
    at(yk - 0.8 * Rk, Rk * Math.sqrt(1 - 0.64)),
    at(yk - 0.45 * Rk, Rk * Math.sqrt(1 - 0.2025)),
    at(yk, Rk),
    at(yk + 0.45 * Rk, Rk * Math.sqrt(1 - 0.2025)),
    at(yk + 0.8 * Rk, Rk * Math.sqrt(1 - 0.64)),
    at(yk + 0.915 * Rk, 0.044),
    at(0.04 - should, 0.044),
    collar(-0.03),
    collar(-0.01),
    collar(0.012),
    collar(0.032),
    collar(0.05),
    collar(0.064),
    collar(0.072),
    at(0.04 + Rc, 0),
  ];
  return { kind: 'lathe', profile, segments: 12 };
}
