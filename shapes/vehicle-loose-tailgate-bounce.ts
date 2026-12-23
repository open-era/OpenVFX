// Shapes for vehicle.loose-tailgate-bounce: the rear of a truck bed seen from the side, the loose tailgate panel
// swinging on its bottom hinge, and the little metallic clink star at the latch corner when it slaps the frame.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 over(vec4 base, vec3 rgb, float cov) {
  float a = cov + base.a * (1.0 - cov);
  vec3 c = (rgb * cov + base.rgb * base.a * (1.0 - cov)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/**
 * Side view of the rear of a truck bed: chassis rail, floor slab, ribbed side wall with an accent top rail, rear post,
 * mudflap, big wheel and hub, step bumper and the hinge bracket. Everything is drawn in effect units from the quad's
 * own centre `(cx, cy)`; `show` shrinks the whole drawing towards that centre for a clean exit. c0 primary body, c1
 * secondary chassis/post/tyre/ribs, c2 accent top rail, floor trim, hub and bumper.
 */
export const truckBedRear = defineShape({
  name: 'vehicle-loose-tailgate-bounce-bed',
  about: 'A side view of the rear of a truck bed: chassis, wheel, ribbed side wall, top rail, rear post, step bumper and hinge bracket.',
  params: { bl: 1.95, lw: 1, cx: -0.75, cy: -0.02, show: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  if (p_show <= 0.02) return vec4(0.0);
  float sc = max(p_show, 0.01);
  vec2 w = (uv * SIZE) / sc + vec2(p_cx, p_cy);
  float k = sc / SIZE.y;
  float lw = p_lw;
  float xF = 0.10 - p_bl;
  vec4 o = vec4(0.0);

  // Chassis rail under the floor.
  {
    vec2 c = vec2((xF + 0.16) * 0.5, -0.265);
    vec2 hb = vec2((0.16 - xF) * 0.5, 0.082);
    float d = sdRoundBox(w - c, hb, 0.045);
    o = over(o, inked(c1, d * k), fill(d * k));
  }
  // Bed floor slab, an accent trim band along the top of the chassis.
  {
    vec2 c = vec2((xF + 0.17) * 0.5, -0.128);
    vec2 hb = vec2((0.17 - xF) * 0.5, 0.062);
    float d = sdRoundBox(w - c, hb, 0.03);
    o = over(o, inked(c2, d * k), fill(d * k));
  }
  // Mudflap hanging behind the rear wheel.
  {
    vec2 wc = vec2(0.10 - p_bl * 0.62, -0.50);
    vec2 c = vec2(wc.x + 0.465, -0.60);
    vec2 hb = vec2(0.034, 0.24);
    float d = sdRoundBox(w - c, hb, 0.02);
    o = over(o, inked(c1, d * k), fill(d * k));
  }
  // Wheel: tyre disc, primary rim, accent hub cap and axle nut.
  {
    vec2 wc = vec2(0.10 - p_bl * 0.62, -0.50);
    vec2 r = w - wc;
    float rr = length(r);
    float dTyre = rr - 0.43;
    o = over(o, inked(c1, dTyre * k), fill(dTyre * k));
    float dRim = rr - 0.255;
    o = over(o, inked(c2, dRim * k), fill(dRim * k));
    float ang = atan(r.y, r.x);
    float spoke = abs(sin(ang * 2.5 + 0.4));
    float dSpoke = max(rr - 0.235, 0.024 * lw - rr * spoke);
    o = over(o, c1, fill(dSpoke * k));
    float dHub = rr - 0.105;
    o = over(o, inked(c0, dHub * k), fill(dHub * k));
    float dNut = rr - 0.042;
    o = over(o, c1, fill(dNut * k));
  }
  // Side wall panel with a darker lower skirt and vertical corrugation ribs.
  {
    vec2 c = vec2((xF + 0.02 + 0.075) * 0.5, 0.40);
    vec2 hb = vec2((0.075 - (xF + 0.02)) * 0.5, 0.46);
    float dWall = sdRoundBox(w - c, hb, 0.055);
    vec3 body = mix(c1, c0, smoothstep(-0.06, 0.11, w.y));
    // Accent livery stripe along the middle of the side wall.
    {
      vec2 sc = vec2((xF + 0.05 + 0.01) * 0.5, 0.19);
      vec2 shb = vec2((0.01 - (xF + 0.05)) * 0.5, 0.085);
      float dStripe = sdRoundBox(w - sc, shb, 0.022);
      body = mix(body, c2, 0.95 * fill(dStripe * k));
    }
    float pitch = 0.31;
    float rx = w.x - (xF + 0.20);
    float cell = abs(fract(rx / pitch + 0.5) - 0.5) * pitch;
    vec2 rc = vec2((xF + 0.17 + -0.13) * 0.5, 0.365);
    vec2 rhb = vec2(((-0.13) - (xF + 0.17)) * 0.5, 0.375);
    float dRegion = sdRoundBox(w - rc, rhb, 0.02);
    float ribMask = stroke(cell * k, 0.021 * lw * k) * fill(dRegion * k);
    body = mix(body, c1, 0.9 * ribMask);
    o = over(o, inked(body, dWall * k), fill(dWall * k));
  }
  // Rear stake post.
  {
    vec2 c = vec2(0.055, 0.42);
    vec2 hb = vec2(0.055, 0.47);
    float d = sdRoundBox(w - c, hb, 0.03);
    o = over(o, inked(c1, d * k), fill(d * k));
  }
  // Top rail capping the wall and post.
  {
    vec2 c = vec2((xF + 0.02 + 0.10) * 0.5, 0.85);
    vec2 hb = vec2((0.10 - (xF + 0.02)) * 0.5, 0.05);
    float d = sdRoundBox(w - c, hb, 0.03);
    o = over(o, inked(c2, d * k), fill(d * k));
  }
  // Rear step bumper under the hinge.
  {
    vec2 c = vec2(0.23, -0.372);
    vec2 hb = vec2(0.15, 0.068);
    float d = sdRoundBox(w - c, hb, 0.035);
    o = over(o, inked(c2, d * k), fill(d * k));
    float seg = abs(w.x - 0.23) - 0.055;
    float dSeg = max(seg, abs(w.y + 0.372) - 0.02);
    o = over(o, c1, fill(dSeg * k));
  }
  // Hinge bracket plate and pin at the rear corner of the bed floor.
  {
    vec2 c = vec2(0.19, -0.10);
    vec2 hb = vec2(0.078, 0.066);
    float d = sdRoundBox(w - c, hb, 0.03);
    o = over(o, inked(c1, d * k), fill(d * k));
    float dPin = length(w - c) - 0.046;
    o = over(o, inked(c2, dPin * k), fill(dPin * k));
    float dCentre = length(w - c) - 0.018;
    o = over(o, c1, fill(dCentre * k));
  }
  return o;
}`,
});

/**
 * The loose tailgate seen edge-on, a ribbed panel swinging on its bottom hinge `(hx, hy)` by `angle` radians (toward
 * +x). It carries an accent top cap, a latch tab on its inner face and a hinge boss over the pin. `show` shrinks the
 * whole drawing towards the quad's centre `(cx, cy)` for a clean exit. c0 primary panel, c1 secondary inner face,
 * seams and pin, c2 accent cap, latch and boss.
 */
export const tailgatePanel = defineShape({
  name: 'vehicle-loose-tailgate-bounce-gate',
  about: 'A ribbed loose tailgate panel seen edge-on, swinging on its bottom hinge, with top cap, latch tab and hinge boss.',
  params: { hx: 0.19, hy: -0.10, len: 1.05, angle: 0.07, lw: 1, cx: 0.4, cy: 0.41, show: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  if (p_show <= 0.02) return vec4(0.0);
  float sc = max(p_show, 0.01);
  vec2 w = (uv * SIZE) / sc + vec2(p_cx, p_cy);
  float k = sc / SIZE.y;
  float lw = p_lw;
  float len = p_len;
  float ca = cos(p_angle);
  float sa = sin(p_angle);
  vec2 rel = w - vec2(p_hx, p_hy);
  vec2 g = vec2(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca);
  vec4 o = vec4(0.0);

  // Ribbed panel: primary face, secondary inner cheek and horizontal seams.
  float dPanel = sdRoundBox(g - vec2(0.0, len * 0.5), vec2(0.075, len * 0.5), 0.032);
  vec3 body = mix(c0, c2, 0.45 * (1.0 - smoothstep(-0.075, 0.0, g.x)));
  float seams = max(2.0, floor(len / 0.26 + 0.5));
  float sy = g.y / max(len, 1e-4) * seams;
  float seamD = abs(fract(sy + 0.5) - 0.5) * (len / seams);
  float seamMask = stroke(seamD * k, 0.011 * lw * k) * fillw((dPanel + 0.018) * k, 0.06);
  body = mix(body, c1, 0.9 * seamMask);
  o = over(o, inked(body, dPanel * k), fill(dPanel * k));

  // Top cap.
  {
    float d = sdRoundBox(g - vec2(0.0, len - 0.06), vec2(0.079, 0.062), 0.032);
    o = over(o, inked(c2, d * k), fill(d * k));
  }
  // Latch tab on the inner face near the top, with a dark slot.
  {
    float d = sdRoundBox(g - vec2(-0.11, len - 0.18), vec2(0.04, 0.068), 0.02);
    o = over(o, inked(c2, d * k), fill(d * k));
    float ds = sdRoundBox(g - vec2(-0.116, len - 0.18), vec2(0.014, 0.03), 0.008);
    o = over(o, c1, fill(ds * k));
  }
  // Hinge boss over the pin.
  {
    float d = length(g) - 0.086;
    o = over(o, inked(c2, d * k), fill(d * k));
    float dp = length(g) - 0.04;
    o = over(o, c1, fill(dp * k));
  }
  return o;
}`,
});

/**
 * A small star of tapered metallic clink ticks around the latch corner. Drawn in normalised quad coordinates so the
 * layer's size curve is the pulse: it pops out and shrinks back to nothing. c0 core at the centre, c1 accent at the
 * tick tips.
 */
export const tailgateClank = defineShape({
  name: 'vehicle-loose-tailgate-bounce-clank',
  about: 'A small star of tapered metallic clink ticks at the latch corner when the loose tailgate slaps the frame.',
  params: { arms: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = max(2.0, round(p_arms));
  float ka = floor(a / 6.2831853 * n + 0.5);
  float da = a - ka * 6.2831853 / n;
  float along = r * cos(da);
  float perp = abs(r * sin(da));
  float r0 = 0.26;
  float r1 = 0.78;
  float tw = mix(0.10, 0.018, clamp((along - r0) / (r1 - r0), 0.0, 1.0));
  float d = max(perp - tw, max(along - r1, r0 - along));
  float ticks = fill(d);
  float dab = fill(r - 0.115);
  float cov = max(ticks, dab);
  vec3 col = mix(c1, c0, smoothstep(r1, r0, r));
  float glowA = EDGE * 0.5 * halo(max(min(d, r - 0.115), 0.0), 0.15);
  float frame = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(col, max(cov, glowA) * frame);
}`,
});
