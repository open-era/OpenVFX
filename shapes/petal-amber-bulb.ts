// Shapes for a single upright petal that rolls its margins inward, swells into a
// round bulb with a tapered root, and lights up from a bright inner heart.
import { defineShape } from '../core/define.ts';

/** A single petal whose margins roll inward and whose rolled form swells parametrically into a round bulb with a tapered root. */
export const petalBulb = defineShape({
  name: 'petal-amber-bulb',
  about: 'A single upright petal that rolls its two margins inward, then swells into a round bulb with a tapered root and a lit glass shade.',
  params: { curl: 0, bulb: 0, warm: 0, veins: 5, bend: 0.06, seed: 0, bulbSize: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // ---- Petal frame: pointed base at y = -0.74, pointed tip at y = 0.88.
  float ct = (uv.y + 0.74) / 1.62;
  float t = clamp(ct, 0.0, 1.0);
  float cx = p_bend * (t * t - 0.18 * t) + 0.030 * sin(t * 3.14159265 + p_seed * 6.2831853);
  float X = uv.x - cx;
  float ax = abs(X);
  float prof = pow(max(sin(3.14159265 * t), 0.0), 0.62);
  float W = 0.43 * prof * (0.80 + 0.30 * t);

  // Roll angle of the two halves of the petal: flat at 0, almost closed over the midrib at 2.75.
  float th = max(p_curl * 2.75, 0.0001);
  float sTh = sin(th);
  float invTh = 1.0 / th;
  float Wp = th <= 1.5707963 ? W * sTh * invTh : W * invTh;

  // Angle around the rolled sheet: 0 at the midrib, th at the free margin.
  float v = ax * th / max(W, 1e-4);
  float phi = 0.0;
  if (th <= 1.5707963) {
    phi = asin(clamp(v, 0.0, 1.0));
  } else if (v <= sTh) {
    phi = asin(clamp(v, 0.0, 1.0));
  } else {
    phi = 3.14159265 - asin(clamp(v, 0.0, 1.0));
  }
  float tm = clamp(phi / th, 0.0, 1.0);

  // Shading across the bent sheet: lit near the midrib when flat, bright on the crown once rolled.
  float rollK = smoothstep(0.10, 0.95, p_curl);
  float flatShade = 1.0 - 0.50 * tm * tm;
  float rollShade = clamp(0.42 + 0.58 * sin(phi), 0.0, 1.0);
  float shade = mix(flatShade, rollShade, rollK);

  // Pinnate side veins and the central midrib.
  float lane = t * p_veins - tm * 0.85 + p_seed * 0.7;
  float rib = abs(fract(lane) - 0.5);
  float vein = (1.0 - smoothstep(0.03, 0.095, rib)) * smoothstep(0.04, 0.16, t) * (1.0 - smoothstep(0.80, 0.97, t))
    * smoothstep(0.03, 0.14, tm) * (1.0 - smoothstep(0.84, 0.985, tm)) * (1.0 - 0.72 * rollK);
  float midW = mix(0.050, 0.014, t);
  float mid = (1.0 - smoothstep(midW * 0.42, midW, ax)) * (1.0 - smoothstep(0.90, 0.995, t)) * (1.0 - 0.55 * rollK);

  vec3 petalCol = mix(c1, c0, shade);
  // Rolled margins turn to the inner face with an accent crown.
  float margin = smoothstep(0.60, 0.94, tm) * rollK;
  petalCol = mix(petalCol, mix(c1, c2, 0.42 + 0.30 * shade), 0.82 * margin);
  petalCol = mix(petalCol, c2, 0.78 * vein);
  petalCol = mix(petalCol, mix(c0, c2, 0.55), 0.88 * mid);

  // ---- Bulb half-width at this height: a round ball joined to a tapered root.
  float bs = clamp(p_bulbSize, 0.35, 1.4);
  float Rb = 0.55 * bs;
  vec2 bp = vec2(uv.x, uv.y - 0.10);
  float by = uv.y - 0.10;
  float ballW = (abs(by) < Rb) ? sqrt(max(Rb * Rb - by * by, 0.0)) : 0.0;
  float tilt = clamp((uv.y + 0.80) / 0.56, 0.0, 1.0);
  float neckW = (uv.y < -0.14 && uv.y > -0.80) ? (0.055 + 0.34 * sqrt(tilt)) * bs : 0.0;
  float Wb = max(ballW, neckW);

  // ---- Parametric swell: the petal's rolled width grows into the bulb's width.
  float bm = smoothstep(0.0, 1.0, clamp(p_bulb, 0.0, 1.0));
  float yTop = mix(0.88, 0.10 + Rb, bm);
  float yBot = mix(-0.74, -0.80, bm);
  float Wm = mix(Wp, Wb, bm);
  float d = max(ax - Wm, max(uv.y - yTop, yBot - uv.y));

  // Bulb glass: lit from the upper left, warming toward the middle.
  float rb = length(bp) / max(Rb, 0.001);
  float lit = smoothstep(-0.45, 0.85, dot(normalize(bp + vec2(0.0001, 0.0001)), normalize(vec2(-0.52, 0.62))));
  float rimK = smoothstep(0.55, 1.0, rb);
  float warm = clamp(p_warm, 0.0, 1.0);
  float innerK = exp(-2.8 * rb * rb);
  vec3 bulbCol = mix(c1, c0, clamp(0.26 + 0.54 * lit + 0.42 * innerK * warm, 0.0, 1.0));
  bulbCol = mix(bulbCol, c1, 0.34 * rimK);
  bulbCol = mix(bulbCol, c2, clamp(0.34 * rimK * lit + 0.10 * warm * rimK, 0.0, 0.8));
  // A bright crescent glint on the shoulder of the bulb.
  float glint = smoothstep(0.68, 0.86, rb) * (1.0 - smoothstep(0.90, 0.99, rb)) * smoothstep(0.25, 0.8, lit);
  bulbCol = mix(bulbCol, mix(c0, c2, 0.4), 0.70 * glint);

  vec3 col = mix(petalCol, bulbCol, bm);
  return vec4(inked(col, d * 1.3), fillw(d, 0.32));
}`,
});

/** The glowing heart inside the bulb: a bright teardrop light with a wick line and soft bloom. */
export const bulbHeart = defineShape({
  name: 'petal-bulb-heart',
  about: 'A bright teardrop light with a wick line and a soft bloom, drawn inside the bulb as it lights.',
  params: { wick: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Upright flame: rounded base at y = -0.60, tapered tip at y = 0.60.
  float q = clamp((uv.y + 0.60) / 1.20, 0.0, 1.0);
  float W = 0.30 * sqrt(max(1.0 - q * q, 0.0)) * (1.0 - 0.25 * q);
  float d = max(abs(uv.x) - W, max(-(uv.y + 0.60), uv.y - 0.60));
  float r = length(uv * vec2(1.0, 0.88));
  if (EDGE > 0.2) {
    float fog = exp(-3.3 * r * r);
    float body = fillw(d, 0.35);
    float wick = stroke(abs(uv.x) - 0.004, 0.024) * smoothstep(-0.50, -0.15, uv.y)
      * (1.0 - smoothstep(0.00, 0.30, uv.y)) * clamp(p_wick, 0.0, 1.0);
    vec3 col = mix(c1, c0, clamp(body * 0.72 + fog * 0.55, 0.0, 1.0));
    col = mix(col, c2, smoothstep(0.35, 0.95, r) * 0.45 + 0.55 * wick);
    float a = clamp(max(fog * 0.92, body), 0.0, 1.0);
    return vec4(col, a);
  }
  // Flat themes: a solid teardrop with a bright core and an inner accent flame.
  float inD = max(abs(uv.x) - W * 0.46, max(-(uv.y + 0.30), uv.y - 0.28));
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.22, -d));
  col = mix(col, c0, 0.92 * fillw(inD, 0.3));
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

/** A round amber halo behind the bulb: soft bloom in soft themes, flat glow rings in flat themes. */
export const amberHalo = defineShape({
  name: 'petal-amber-halo',
  about: 'A round halo behind the bulb: a soft bloom in soft themes and stepped glow rings in flat ones.',
  params: { radius: 0.92, power: 2.2, ring: 0.72, bright: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(p_radius, 0.1, 1.0);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r / rad, 0.0, 1.0);
    float a = pow(x, p_power) * p_bright;
    vec3 col = mix(c0, c1, smoothstep(0.0, 0.52, x));
    col = mix(col, c2, smoothstep(0.58, 1.0, x));
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  float dOut = r - rad;
  float dMid = r - rad * p_ring;
  float dIn = r - rad * p_ring * 0.60;
  vec3 col = mix(c0, c1, fillw(dMid, 0.5));
  col = mix(col, c2, fillw(dIn, 0.35));
  float a = max(max(fillw(dOut, 0.7), fillw(dMid, 0.5)), fillw(dIn, 0.35));
  return vec4(col, a);
}`,
});
