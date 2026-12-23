// Shapes for ambient.moonlit-owl: an owl seen from below with broad, fingered wings outlined by moonlight,
// and the pale moon it glides across.
import { defineShape } from '../core/define.ts';

const OVER_GLSL = `
vec4 blendOverO(vec4 dst, vec4 src) {
  float a = src.a + dst.a * (1.0 - src.a);
  vec3 c = (src.rgb * src.a + dst.rgb * dst.a * (1.0 - src.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

const OWL_SDF_GLSL = `
float sminO(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdTaperO(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float sdMoonOwl(vec2 p, float sweep, float flap) {
  vec2 q = vec2(p.x, abs(p.y));
  float f = clamp(flap, -1.0, 1.0);
  float sw = clamp(sweep, 0.0, 1.0);

  // Rounded body, big owl head, ear tufts and a small hooked beak.
  float dBody = sdTaperO(p, vec2(-0.32, 0.0), vec2(0.16, 0.0), 0.130, 0.185);
  float dHead = length(p - vec2(0.36, 0.0)) - 0.195;
  float dTorso = sminO(dBody, dHead, 0.070);
  float dTuft = sdTaperO(q, vec2(0.35, 0.130), vec2(0.460, 0.360), 0.075, 0.014);
  dTorso = sminO(dTorso, dTuft, 0.032);
  float dBeak = sdTaperO(p, vec2(0.510, 0.0), vec2(0.615, 0.0), 0.052, 0.006);
  dTorso = sminO(dTorso, dBeak, 0.022);

  // Short fanned tail.
  float dTail = sdTaperO(p, vec2(-0.44, 0.0), vec2(-0.68, 0.0), 0.110, 0.075);
  float dTailSide = sdTaperO(q, vec2(-0.43, 0.04), vec2(-0.64, 0.19), 0.070, 0.030);
  float dTailAll = sminO(dTail, dTailSide, 0.038);

  // Broad spread wings seen from below: thick arm and a rounded sail with five soft feather tips.
  vec2 wrist = vec2(0.03 + 0.06 * f - 0.05 * sw, 0.38 + 0.03 * f);
  vec2 tip1 = vec2(-0.08 + 0.09 * f - 0.09 * sw, 0.86 + 0.05 * f - 0.03 * sw);
  vec2 tip2 = vec2(-0.24 + 0.09 * f - 0.10 * sw, 0.80 + 0.05 * f);
  vec2 tip3 = vec2(-0.33 + 0.09 * f - 0.10 * sw, 0.66 + 0.05 * f);
  vec2 tip4 = vec2(-0.36 + 0.09 * f - 0.10 * sw, 0.49 + 0.04 * f);
  vec2 tip5 = vec2(-0.34 + 0.08 * f - 0.09 * sw, 0.31 + 0.035 * f);

  float dArm = sdTaperO(q, vec2(0.10, 0.13), wrist, 0.155, 0.145);
  float dOuter = sdTaperO(q, wrist, tip1, 0.140, 0.062);
  float dWing = sminO(dArm, dOuter, 0.060);

  float dF1 = sdTaperO(q, vec2(0.01, 0.44), tip1, 0.095, 0.050);
  float dF2 = sdTaperO(q, vec2(-0.03, 0.38), tip2, 0.096, 0.050);
  float dF3 = sdTaperO(q, vec2(-0.05, 0.32), tip3, 0.096, 0.048);
  float dF4 = sdTaperO(q, vec2(-0.05, 0.25), tip4, 0.094, 0.046);
  float dF5 = sdTaperO(q, vec2(-0.04, 0.18), tip5, 0.090, 0.044);
  float dFing = sminO(sminO(dF1, dF2, 0.045), sminO(dF3, dF4, 0.045), 0.040);
  dFing = sminO(dFing, dF5, 0.048);
  dWing = sminO(dWing, dFing, 0.040);

  float d = sminO(dTorso, dTailAll, 0.045);
  return sminO(d, dWing, 0.055);
}
`;

/** Owl silhouette seen from below, its wing edges and feather notches traced by a moonlit rim line. */
export const moonOwl = defineShape({
  name: 'moonlit-owl',
  about: 'An owl seen from below with fingered wings and ear tufts, its outline traced by a moonlight rim with glowing eyes.',
  params: { sweep: 0.35, flap: 0.0, stroke: 0.048, glint: 0.2, halo: 1.0 },
  glsl: `${OVER_GLSL}${OWL_SDF_GLSL}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y) * 1.14;
  float d = sdMoonOwl(p, p_sweep, p_flap);
  vec2 q = vec2(p.x, abs(p.y));

  // A glint of moonlight running out along the wings.
  float gt = (q.y - p_glint) / 0.22;
  float glint = exp(-gt * gt) * smoothstep(0.10, 0.24, q.y);
  float wingZone = smoothstep(0.08, 0.42, q.y);

  float stroke = clamp(p_stroke, 0.016, 0.11);
  float minW = EDGE < 0.2 ? max(0.030, PIXEL * 1.45) : 0.012;
  float w = max(minW, stroke * (1.0 + 0.50 * glint));
  float dLine = abs(d) - w * 0.5;
  float lineMask = fillw(dLine, 0.14);
  float coreLine = fillw(abs(d) - w * 0.24, 0.11);

  // Two moonlit eyes on the front of the round head.
  float dEye = min(length(p - vec2(0.455, 0.065)), length(p - vec2(0.455, -0.065))) - 0.036;
  float eyeMask = fillw(dEye, 0.08);

  float body = fillw(d, 0.22);
  if (d > 0.40) return vec4(0.0);

  float hl = clamp(p_halo, 0.25, 1.8);
  float quadFade = (1.0 - smoothstep(0.82, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.995, abs(uv.y)));
  float haloR = w * (1.3 + 1.4 * glint) + 0.030;
  float haloA = EDGE * (0.15 + 0.24 * glint) * hl * halo(max(dLine, 0.0), haloR) * quadFade;
  float eyeHalo = EDGE * 0.40 * hl * halo(max(dEye, 0.0), 0.062) * quadFade;
  float innerRim = smoothstep(-0.16, -0.006, d);
  float rimBase = EDGE < 0.2 ? 0.55 : 0.28;
  float rimHeat = clamp(rimBase + 0.50 * coreLine + 0.28 * glint, 0.0, 1.0);
  vec3 rimCol = mix(c1, c2, rimHeat);

  if (EDGE < 0.2) {
    // Flat themes: solid silhouette, ink outline, crisp luminous rim and eyes.
    vec3 bodyCol = mix(c0, c1, 0.10 + 0.45 * innerRim * (0.40 + 0.60 * wingZone) + 0.14 * wingZone);
    vec4 res = vec4(inked(bodyCol, d), body);
    res = blendOverO(res, vec4(rimCol, lineMask));
    res = blendOverO(res, vec4(inked(c2, dEye * 3.0), eyeMask));
    return vec4(res.rgb, clamp(res.a, 0.0, 1.0));
  }

  // Soft themes: dark moonlit silhouette wrapped in a thin bloom.
  vec3 bodyCol = mix(c0 * 0.55, c1, 0.08 + 0.30 * innerRim * (0.40 + 0.60 * wingZone) + 0.14 * wingZone);
  bodyCol = mix(bodyCol, c2, 0.05 * innerRim + 0.08 * glint * wingZone);
  float bodyA = clamp(body * (0.86 + 0.12 * innerRim + 0.05 * wingZone + 0.08 * glint * wingZone), 0.0, 0.98);
  vec4 res = vec4(bodyCol, bodyA);
  res = blendOverO(res, vec4(rimCol, clamp(haloA + eyeHalo, 0.0, 1.0)));
  res = blendOverO(res, vec4(rimCol, clamp(lineMask * 0.97, 0.0, 1.0)));
  res = blendOverO(res, vec4(c2, clamp(eyeMask, 0.0, 1.0)));
  return vec4(res.rgb, clamp(res.a, 0.0, 1.0));
}`,
});

/** A pale moon disc with crisp craters, a soft bloom on dark scenes and a two-tone face in flat styles. */
export const moonDisc = defineShape({
  name: 'moon-disc',
  about: 'A pale moon disc with a few round craters and a crescent shadow, blooming into the night sky.',
  params: { radius: 0.68, glow: 1.0 },
  glsl: `${OVER_GLSL}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(p_radius, 0.4, 0.85);
  float d = r - rad;
  float body = fillw(d, 0.18);
  float gl = clamp(p_glow, 0.2, 1.8);
  if (r > rad + 0.42) return vec4(0.0);
  float quadFade = 1.0 - smoothstep(0.78, 0.995, r);
  float haloA = EDGE * 0.42 * gl * halo(max(d, 0.0), 0.24) * quadFade;
  float tide = EDGE * 0.16 * gl * halo(max(abs(d - 0.08), 0.0), 0.10) * quadFade;

  vec2 q = uv / max(rad, 0.1);
  float crater = (1.0 - smoothstep(0.14, 0.22, length(q - vec2(-0.30, 0.26))));
  crater = max(crater, (1.0 - smoothstep(0.11, 0.18, length(q - vec2(0.12, -0.20)))));
  crater = max(crater, (1.0 - smoothstep(0.07, 0.13, length(q - vec2(0.34, 0.30)))));
  crater = max(crater, (1.0 - smoothstep(0.06, 0.12, length(q - vec2(-0.14, -0.06)))));
  crater = max(crater, (1.0 - smoothstep(0.05, 0.10, length(q - vec2(-0.40, -0.34)))));
  crater *= (1.0 - smoothstep(0.82, 1.02, length(q)));

  if (EDGE < 0.2) {
    float lit = smoothstep(0.15, 0.95, dot(q, vec2(-0.5, 0.55)));
    vec3 fc = mix(c0, c1, 0.16 + 0.40 * lit);
    fc = mix(fc, c2, 0.55 * step(0.5, crater));
    return vec4(inked(fc, d), body);
  }

  float limb = smoothstep(-0.25, 0.95, dot(q, vec2(0.55, -0.55)));
  vec3 col = mix(c1, c0, 0.34 + 0.50 * (1.0 - smoothstep(0.20, 1.0, r / max(rad, 0.1))));
  col = mix(col, mix(c0, c2, 0.5), 0.48 * crater);
  col = mix(col, c1, 0.30 * limb);
  vec4 res = vec4(col, body * 0.88);
  res = blendOverO(res, vec4(mix(c0, c1, 0.45), clamp(haloA + tide, 0.0, 1.0)));
  return vec4(res.rgb, clamp(res.a, 0.0, 1.0));
}`,
});
