// Shapes for shadow.backlit-acrobat-stretch: a backlit acrobat silhouette stretching into a handstand split,
// the long cast shadow the same pose lays across the floor, and the backlight disc that sits behind them.
import { defineShape } from '../core/define.ts';

/** Shared jointed figure: positive distance outside the silhouette, in figure units. */
const ACROBAT = `
float acrCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float acrSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float acrPose(vec2 p, float ext, float lean) {
  float s = clamp(ext, 0.0, 1.2);
  vec2 hip = vec2(0.0, 1.12);
  vec2 handL = vec2(-0.27, 0.02);
  vec2 handR = vec2(0.27, 0.02);
  vec2 shL = vec2(-0.18, 0.66);
  vec2 shR = vec2(0.18, 0.66);
  vec2 elbL = vec2(-0.245, 0.34);
  vec2 elbR = vec2(0.245, 0.34);
  vec2 neck = vec2(0.0, 0.68);
  vec2 headC = vec2(0.015 + lean * 0.4, 0.50);
  vec2 kneeL = vec2(mix(-0.15, -0.36, s) + lean * 0.3, mix(1.30, 1.50, s));
  vec2 ankleL = vec2(mix(-0.17, -0.70, s) + lean * 0.9, mix(1.50, 1.80, s));
  vec2 toeL = vec2(mix(-0.27, -0.86, s) + lean * 1.3, mix(1.53, 1.84, s));
  vec2 kneeR = vec2(mix(0.15, 0.36, s) - lean * 0.3, mix(1.32, 1.54, s));
  vec2 ankleR = vec2(mix(0.18, 0.68, s) - lean * 0.9, mix(1.54, 1.94, s));
  vec2 toeR = vec2(mix(0.27, 0.82, s) - lean * 1.3, mix(1.55, 1.98, s));
  float d = acrCap(p, handL, elbL, 0.048, 0.046);
  d = min(d, acrCap(p, elbL, shL, 0.046, 0.056));
  d = min(d, acrCap(p, handR, elbR, 0.048, 0.046));
  d = min(d, acrCap(p, elbR, shR, 0.046, 0.056));
  d = min(d, acrCap(p, handL + vec2(-0.03, 0.0), handL + vec2(0.07, 0.0), 0.040, 0.034));
  d = min(d, acrCap(p, handR + vec2(-0.07, 0.0), handR + vec2(0.03, 0.0), 0.034, 0.040));
  float core = acrCap(p, shL, shR, 0.056, 0.056);
  core = acrSmin(core, acrCap(p, vec2(0.0, 0.66), hip, 0.118, 0.108), 0.050);
  float neckC = acrCap(p, neck, headC + vec2(0.0, 0.05), 0.045, 0.040);
  float skull = length(p - headC) - 0.095;
  float face = acrCap(p, headC + vec2(0.04, 0.0), headC + vec2(0.10, -0.025), 0.040, 0.022);
  core = acrSmin(core, min(neckC, acrSmin(skull, face, 0.02)), 0.030);
  d = acrSmin(d, core, 0.028);
  float legL = min(acrCap(p, hip, kneeL, 0.100, 0.074), acrCap(p, kneeL, ankleL, 0.074, 0.050));
  legL = min(legL, acrCap(p, ankleL, toeL, 0.046, 0.022));
  float legR = min(acrCap(p, hip, kneeR, 0.100, 0.074), acrCap(p, kneeR, ankleR, 0.074, 0.050));
  legR = min(legR, acrCap(p, ankleR, toeR, 0.046, 0.022));
  d = acrSmin(d, min(legL, legR), 0.028);
  return d;
}
float acrFigure(vec2 q, float ext, float lean) {
  return 0.78 * acrPose((q + vec2(0.0, 0.78)) / 0.78, ext, lean);
}
`;

/**
 * The backlit acrobat in silhouette: a handstand split, hands planted on the floor, legs opening into a wide V
 * with a bright rim along the lit edge of the body. `extend` stretches the pose from a tucked bend (0) to the full
 * split (1). `vanish` erodes the figure away in every theme. c0 is the body, c1 the rim, c2 the hot rim.
 */
export const acrobatFigure = defineShape({
  name: 'backlit-acrobat-figure',
  about: 'A backlit acrobat silhouetted in a handstand split that stretches as it rises, rim-lit inside its edge. c0 body, c1 rim, c2 hot rim.',
  params: { extend: 1, lean: 0, vanish: 0, rim: 1 },
  thin: '',
  glsl: `${ACROBAT}
vec4 shape(vec2 uv) {
  if (p_vanish >= 0.999) return vec4(c0, 0.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  float d = acrFigure(q, p_extend, p_lean);
  float n = vnoise(q * 13.0 + vec2(PLAY * 23.0, 4.1));
  float dE = d + p_vanish * (0.58 + 0.70 * n);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float rimW = mix(0.10, 0.024, soft) * p_rim;
  float rim = mix(step(-rimW, dE) * step(dE, 0.0), smoothstep(-rimW, 0.0, dE), soft);
  float lit = clamp(0.55 + 0.8 * (q.x * 0.55 + q.y * 0.65), 0.0, 1.0);
  vec3 rimCol = mix(c1, c2, smoothstep(0.42, 0.95, lit));
  vec3 body = mix(c0, rimCol, rim);
  float bodyA = fill(dE);
  float spill = soft * EDGE * 0.42 * halo(max(dE, 0.0), 0.075) * (1.0 - p_vanish);
  float a = max(bodyA, spill);
  vec3 rgb = mix(rimCol, inked(body, dE), bodyA);
  return vec4(rgb, a);
}`,
});

/**
 * The acrobat's long cast shadow on the floor: the same handstand split projected from the planted hands, its
 * up axis running along +x (uv.x -1..1, with a margin) and its sideways axis across the ground (uv.y).
 * `extend` matches the figure. `soft` sets the penumbra fringe width; `vanish` erodes it away.
 * c0 is the shadow, c1 the light fringe.
 */
export const acrobatShadow = defineShape({
  name: 'backlit-acrobat-shadow',
  about: 'A handstand split acrobat pose laid flat on the floor as a long cast shadow with a light fringe. c0 shadow, c1 fringe.',
  params: { extend: 1, lean: 0, width: 1, soft: 0.5, vanish: 0 },
  thin: '',
  glsl: `${ACROBAT}
vec4 shape(vec2 uv) {
  if (p_vanish >= 0.999) return vec4(c0, 0.0);
  float along = 0.5 + 0.5 * uv.x / 0.82;
  float fy = -0.80 + along * 1.66;
  float lat = uv.y * SIZE.y / max(p_width, 0.05);
  lat /= (1.0 + 0.18 * p_soft * clamp(along, 0.0, 1.0));
  float d = acrFigure(vec2(lat, fy), p_extend, p_lean * 0.5);
  float scl = p_width / max(SIZE.y, 0.05) * 4.5;
  float dQ = d * scl;
  float n = vnoise(vec2(lat, fy) * 7.0 + vec2(PLAY * 19.0, 1.3));
  dQ += p_vanish * (2.50 + 3.00 * n);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float bodyA = fill(dQ);
  float w = mix(0.14, 0.30, p_soft);
  float outerA = fill(dQ - w);
  float rim = clamp(outerA - bodyA, 0.0, 1.0);
  float bloom = soft * EDGE * 0.42 * p_soft * halo(max(dQ - w, 0.0), 0.55);
  float a = max(bodyA, max(rim * 0.95, bloom * 0.85));
  vec3 bodyCol = mix(c0, c2, soft * 0.45);
  vec3 rgb = mix(bodyCol, c1, clamp(rim * (0.85 - 0.2 * soft) + bloom, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The backlight behind the acrobat: a glowing disc whose hot centre (c2) turns through the mid light (c1) to the
 * outer shade (c0), with soft bloom and fanned rays in soft themes, and a crisp disc with an outer ring and short
 * fans in flat themes. Drawn to zero at the quad border in every theme.
 */
export const acrobatBacklight = defineShape({
  name: 'backlit-acrobat-glow',
  about: 'A backlight disc with bloom and fanned rays behind a silhouette. c0 outer shade, c1 mid light, c2 hot centre.',
  params: { radius: 0.52, rays: 12, rayLen: 0.85, turn: 0, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeFade = 1.0 - smoothstep(0.78, 0.98, r);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float radius = max(p_radius * p_open, 0.04);
  float rr = clamp(r / radius, 0.0, 1.0);
  vec3 discCol = rr < 0.42 ? mix(c1, c2, 1.0 - rr / 0.42) : mix(c1, c0, (rr - 0.42) / 0.58);
  float d = r - radius;
  float coreA = fill(d);
  float haloA = soft * EDGE * 0.72 * halo(max(d, 0.0), 0.36);
  float ringA = (1.0 - soft) * fill(abs(r - radius * 1.18) - 0.030);
  float ang = atan(uv.y, uv.x);
  float sector = ((ang + p_turn) / 6.2831853 + 0.5) * max(p_rays, 1.0);
  float idx = floor(sector);
  float f = abs(fract(sector) - 0.5) * 2.0;
  float rnd = hash21(vec2(mod(idx, 64.0), 7.3 + PLAY * 19.0));
  float tip = radius * (1.0 + p_rayLen * (0.40 + 0.60 * rnd));
  float along = clamp((r - radius * 0.94) / max(tip - radius * 0.94, 1e-3), 0.0, 1.0);
  float beam = 1.0 - smoothstep(0.08, 0.62, f);
  float raySoft = pow(1.0 - along, 1.5) * beam * soft * 0.62 * EDGE;
  float rayFlat = (1.0 - soft) * step(r, tip) * step(radius * 0.96, r) * step(f, 0.36) * 0.9;
  float rayA = max(raySoft, rayFlat);
  vec3 rayCol = mix(c1, c0, 0.30 + 0.45 * along);
  float back = max(haloA, max(ringA, rayA));
  vec3 backCol = ringA > max(haloA, rayA) ? c0 : (haloA > rayA ? mix(c1, c0, 0.55) : rayCol);
  vec3 rgb = mix(backCol, discCol, coreA);
  float a = max(coreA, back) * edgeFade * p_open;
  return vec4(rgb, a);
}`,
});
