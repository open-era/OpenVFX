// Shapes for light.firelight-boot-eyelets: the flat front artwork of the leather boot and its sole, the brass
// eyelet rings, and the star glints that catch one eyelet after another down the boot front.
import { defineShape } from '../core/define.ts';

/** Signed distance to a rounded box (effect units). */
const box = `
float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/** Signed distance to a capsule (effect units). */
const cap = `
float sdCap2(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}`;

/**
 * The warm firelight pools: a soft radial glow on the ground and over the boot in soft styles, and flat, crisp
 * stepped bands of solid paint (no see-through fade) in flat styles.
 */
export const firePool = defineShape({
  name: 'firelight-pool',
  about: 'Warm light pool: a soft radial glow in soft styles and crisp stepped bands in flat styles.',
  params: { power: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE < 0.2) {
    float outer = fill(r - 0.96);
    float mid = fill(r - 0.68);
    float inner = fill(r - 0.4);
    vec3 col = mix(c0, c1, 0.25);
    col = mix(col, mix(c0, c1, 0.62), mid);
    col = mix(col, c1, inner);
    return vec4(col, outer);
  }
  float x = clamp(1.0 - r, 0.0, 1.0);
  return vec4(mix(c0, c1, x * x), pow(x, p_power));
}`,
});

/**
 * The leather upper of a laced boot in side profile, drawn in the boot's own units so it projects exactly where
 * the solid boot stands: tall shaft, rounded top, ankle, foot and upturned toe, with a tongue panel, cuff band,
 * seams, leather grain and a warm firelight rim from the hearth side.
 */
export const bootLeather = defineShape({
  name: 'firelight-boot-leather',
  about: 'Side artwork of a tall leather boot with tongue panel, cuff, seams and warm rim light.',
  params: {},
  glsl: `${box}${cap}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE + vec2(0.17, 0.82);
  // Silhouette: shaft, foot, instep and toe cap.
  float dShaft = sdBox2(q - vec2(-0.135, 1.04), vec2(0.25, 0.59), 0.07);
  float dFoot = sdBox2(q - vec2(0.16, 0.27), vec2(0.68, 0.15), 0.055);
  float dInstep = sdCap2(q, vec2(0.10, 0.62), vec2(0.44, 0.40), 0.095);
  float dToe = length(q - vec2(0.66, 0.27)) - 0.17;
  float d = min(min(dShaft, dFoot), min(dInstep, dToe));
  d = max(d, 0.12 - q.y);
  float D = d / 0.8;
  // Leather body: deeper shade on the back and bottom, lit toward the front.
  float side = clamp((q.x + 0.42) / 0.95, 0.0, 1.0);
  float lift = clamp((q.y - 0.14) / 1.3, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, clamp(0.28 + 0.55 * side + 0.22 * lift, 0.0, 1.0));
  // Tongue panel down the shaft front, with its two dashed stitch rows.
  float dTongue = sdBox2(q - vec2(-0.135, 0.99), vec2(0.112, 0.47), 0.025);
  float tongue = fillw(dTongue / 0.8, 0.16);
  rgb = mix(rgb, mix(c1, c0, 0.3), 0.42 * tongue);
  float stitchX = abs(abs(q.x + 0.135) - 0.093) / 0.8;
  float dashY = step(0.42, fract((q.y - 0.52) * 10.5));
  float tongueOn = step(0.53, q.y) * step(q.y, 1.44) * step(dTongue, 0.0);
  rgb = mix(rgb, mix(c1, c2, 0.45), 0.55 * stroke(stitchX, 0.017) * dashY * tongueOn);
  // Cuff band across the top of the shaft.
  float cuffOn = step(d, 0.0) * step(1.46, q.y) * step(q.y, 1.62);
  float cuff = fillw((abs(q.y - 1.535) - 0.065) / 0.8, 0.2) * cuffOn;
  rgb = mix(rgb, c1 * 0.82, 0.5 * cuff);
  float cuffStitch = abs(q.y - 1.472) / 0.8;
  float dashX = step(0.42, fract((q.x + 0.6) * 11.5));
  rgb = mix(rgb, mix(c1, c2, 0.45), 0.5 * stroke(cuffStitch, 0.014) * dashX * cuffOn);
  // Toe cap seam and heel counter seam.
  float toeSeam = abs(q.x - (0.42 + 0.36 * (q.y - 0.12))) / 0.8;
  rgb = mix(rgb, c1 * 0.72, 0.65 * stroke(toeSeam, 0.019) * step(d, 0.0) * step(q.y, 0.43));
  float heelSeam = abs(q.x - (-0.44 + 0.3 * (q.y - 0.12))) / 0.8;
  rgb = mix(rgb, c1 * 0.72, 0.55 * stroke(heelSeam, 0.019) * step(d, 0.0) * step(q.y, 0.5));
  // Leather grain.
  float grain = vnoise(q * 11.0 + 3.7);
  rgb *= 0.9 + 0.18 * grain;
  // Warm firelight rim along the front and top edges, from the hearth side.
  float rim = smoothstep(-0.11, -0.004, d) * clamp(0.35 + 0.65 * side + 0.22 * lift, 0.0, 1.0);
  rgb = mix(rgb, c2, 0.58 * rim);
  // Shadow where the upper tucks onto the sole.
  float under = smoothstep(0.31, 0.12, q.y);
  rgb = mix(rgb, c1 * 0.5, 0.55 * under);
  return vec4(inked(rgb, D), fill(D));
}`,
});

/**
 * The thick sole slab under the boot: a low rounded bar with a lit welt along its top, tread grooves and a heel.
 */
export const bootSole = defineShape({
  name: 'firelight-boot-sole',
  about: 'Low sole bar with a lit welt edge, tread grooves and heel.',
  params: {},
  glsl: `${box}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE + vec2(0.17, 0.085);
  float d = sdBox2(q - vec2(0.16, 0.085), vec2(0.71, 0.072), 0.035);
  d = max(d, 0.012 - q.y);
  float D = d / 0.8;
  vec3 rgb = mix(c0, c1, 0.42 * smoothstep(0.0, 0.17, q.y));
  // Tread grooves along the lower third.
  float groove = step(0.44, fract((q.x + 0.3) * 4.5));
  float lowOn = smoothstep(0.095, 0.04, q.y) * step(d, 0.0);
  rgb = mix(rgb, rgb * 0.42, 0.8 * groove * lowOn);
  // Heel block darkening at the back.
  float heel = smoothstep(-0.16, -0.28, q.x) * smoothstep(0.055, 0.10, q.y);
  rgb = mix(rgb, rgb * 0.58, 0.55 * heel);
  // Lit welt line along the top of the sole catches the firelight.
  float welt = abs(q.y - 0.142) / 0.8;
  float topOn = step(d, 0.0) * step(0.085, q.y);
  rgb = mix(rgb, c2, 0.72 * stroke(welt, 0.014) * topOn);
  return vec4(inked(rgb, D), fill(D));
}`,
});

/**
 * The two columns of brass eyelet rings on the boot front, for flat hosts: metal rings with a bright specular arc
 * on the firelight side and open holes through which the leather shows.
 */
export const eyeletRings = defineShape({
  name: 'firelight-boot-eyelets',
  about: 'Two columns of brass eyelet rings with lit arcs and open holes.',
  params: { rows: 4, spacing: 0.2, gapX: 0.105, radius: 0.075 },
  glsl: `vec4 ringAt(vec2 q, vec2 c, float R) {
  vec2 p = q - c;
  float len = length(p);
  float mid = R * 0.68;
  float hw = R * 0.32;
  float d = abs(len - mid) - hw;
  float cover = fillw(d, 0.32);
  vec2 n = p / max(len, 1e-4);
  float lit = clamp(dot(n, normalize(vec2(-0.55, 0.84))), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, 0.38 + 0.62 * lit);
  // Inner and outer bevel darken the rim edges so the ring reads as a rolled metal grommet.
  float bevel = smoothstep(0.0, -hw * 0.9, d);
  rgb *= 0.8 + 0.2 * bevel;
  // Bright specular arc on the lit outer shoulder.
  float hl = smoothstep(0.74, 0.98, lit) * smoothstep(mid + hw * 0.02, mid + hw * 0.78, len);
  rgb = mix(rgb, c2, 0.9 * hl);
  return vec4(rgb, cover);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float rows = clamp(floor(p_rows + 0.5), 1.0, 5.0);
  float nS = rows - 1.0;
  float R = max(p_radius, 0.02);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi + 0.5 < rows) {
      float yc = (nS * 0.5 - fi) * p_spacing;
      vec4 a = ringAt(q, vec2(-p_gapX, yc), R);
      if (a.a > cov) { cov = a.a; col = a.rgb; }
      vec4 b = ringAt(q, vec2(p_gapX, yc), R);
      if (b.a > cov) { cov = b.a; col = b.rgb; }
    }
  }
  return vec4(col, cov);
}`,
});

/**
 * Star glints that catch the eyelets one after another from the top row down, each burning warm, twinkling and
 * fading, with a wider soft halo in soft styles. In calm (`calm` 1) all eyelets glow steadily together.
 */
export const bootGlints = defineShape({
  name: 'firelight-boot-glints',
  about: 'Four-point star glints igniting down two columns of eyelets.',
  params: { rows: 4, spacing: 0.2, gapX: 0.105, step: 0.09, linger: 0.3, reach: 0.27, breadth: 0.115, calm: 0 },
  glsl: `vec4 glintAt(vec2 q, vec2 c, float t, float hold, float reach, float breadth, float seed, float idx, float calm) {
  float env = 0.0;
  if (calm > 0.5) {
    env = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(hold * 0.62, hold, t));
    env *= 0.74 + 0.26 * sin(t * 8.5 + idx * 1.7 + seed * 3.0);
  } else {
    if (t <= 0.0) return vec4(0.0);
    float ph = t / max(hold, 0.06);
    float rise = smoothstep(0.0, 0.05, t);
    float drop = 1.0 - smoothstep(0.48, 1.0, ph);
    env = rise * drop * (0.86 + 0.14 * sin(t * 25.0 + idx * 2.3 + seed));
  }
  if (env <= 0.004) return vec4(0.0);
  vec2 d = q - c;
  float ang = (hash21(vec2(idx + 1.3, seed + 0.5)) - 0.5) * 0.44 + 0.16;
  vec2 r = rot2(ang) * d;
  float R = max(reach * env, 0.012);
  float B = max(breadth * env, 0.004);
  vec2 a = abs(r);
  float hmin = min(a.x, a.y);
  float wmax = max(a.x, a.y);
  float taper = clamp(1.0 - wmax / R, 0.0, 1.0);
  float sd = max(hmin - B * pow(taper, 2.35), wmax - R);
  // Short diagonal cross inside the main star.
  vec2 a2 = abs(rot2(0.7853982) * r);
  float h2 = min(a2.x, a2.y);
  float w2 = max(a2.x, a2.y);
  float R2 = R * 0.5;
  float sd2 = max(h2 - B * 0.66 * pow(clamp(1.0 - w2 / max(R2, 1e-3), 0.0, 1.0), 2.1), w2 - R2);
  float starMain = fillw(sd, 0.26);
  float starDiag = fillw(sd2, 0.16) * 0.76;
  float rr = length(r);
  float core = fillw(rr - R * 0.25, 0.22);
  float haloA = EDGE * 0.62 * halo(rr, R * 1.3) * 0.6;
  float cov = max(max(starMain, starDiag), max(core, haloA)) * env;
  vec3 rayCol = mix(c0, c1, smoothstep(0.0, 0.62, wmax / R));
  vec3 diagCol = mix(c2, c1, smoothstep(0.0, 0.55, w2 / max(R2, 1e-3)));
  vec3 rgb = mix(diagCol, rayCol, smoothstep(0.02, 0.3, starMain));
  rgb = mix(rgb, c1, smoothstep(0.15, 0.85, core));
  return vec4(rgb, cov);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float rows = clamp(floor(p_rows + 0.5), 3.0, 5.0);
  float nS = rows - 1.0;
  float seed = floor(SEED * 131.0);
  vec3 col = vec3(0.0);
  float cov = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi + 0.5 < rows) {
      float yc = (nS * 0.5 - fi) * p_spacing;
      float k0 = fi * 2.0;
      float tL = p_calm > 0.5 ? T : T - k0 * p_step;
      float tR = p_calm > 0.5 ? T : T - (k0 + 1.0) * p_step;
      vec4 gL = glintAt(q, vec2(-p_gapX, yc), tL, p_linger, p_reach, p_breadth, seed, k0, p_calm);
      if (gL.a > cov) { cov = gL.a; col = gL.rgb; }
      vec4 gR = glintAt(q, vec2(p_gapX, yc), tR, p_linger, p_reach, p_breadth, seed, k0 + 1.0, p_calm);
      if (gR.a > cov) { cov = gR.a; col = gR.rgb; }
    }
  }
  return vec4(col, cov);
}`,
});
