import { defineShape } from '../core/define.ts';

/** A wet film that loses its gloss and buckles into a network of raised ridges as it dries. */
export const filmRidges = defineShape({
  name: 'film-ridges',
  about: 'A drying liquid film whose wet sheen retreats into a network of raised ridges and matte valleys.',
  params: {
    mode: 0, dry: 0, ridge: 3.6, relief: 1, curl: 0.75, gloss: 1, sweep: -1.5,
    grain: 0, edge: 0.92, crest: 1, ridge2: 0.58,
  },
  glsl: `float ridgeField(vec2 q, float grain, float freq, float curl) {
  vec2 wv = vec2(vnoise(q * 1.13 + vec2(grain, 1.7)), vnoise(q * 1.13 + vec2(grain + 7.3, 4.2))) - 0.5;
  vec2 p = q * freq + curl * wv * 3.2 + vec2(grain * 2.7, grain * 1.9);
  float a = vnoise(p);
  float b = vnoise(p * 1.83 + vec2(11.3, 5.7));
  float r1 = pow(clamp(1.0 - abs(2.0 * a - 1.0), 0.0, 1.0), 1.5);
  float r2 = pow(clamp(1.0 - abs(2.0 * b - 1.0), 0.0, 1.0), 1.5);
  return max(r1, p_ridge2 * r2);
}

vec4 shape(vec2 uv) {
  vec2 q = uv;
  float grainN = vnoise(q * 2.6 + vec2(p_grain * 1.7, 3.1)) - 0.5;
  float dist = length(q);
  float dryT = clamp(p_dry, 0.0, 1.0);
  float localDry = clamp(p_dry * 1.40 - (1.0 - dist) * 0.40 - (grainN + 0.5) * 0.35, 0.0, 1.0);
  float edgeR = p_edge * (1.0 - 0.10 * dryT);
  float d = dist - edgeR;
  float cover = fillw(d, 0.9);
  if (cover < 0.004) return vec4(0.0);
  float freq = p_ridge * (0.86 + 0.26 * dryT);
  float h = ridgeField(q, p_grain, freq, p_curl);
  if (p_mode > 0.5) {
    float wet = 1.0 - smoothstep(0.10, 0.68, localDry);
    float bandPos = q.x * 0.72 + q.y * 0.42 + grainN * 0.45;
    float bp = abs(bandPos - p_sweep);
    float w1 = 0.12 * p_gloss * wet;
    float w2 = 0.03 * p_gloss * wet;
    float sheen = max(stroke(bp, w1), stroke(abs(bp - 0.17 * p_gloss), w2));
    float crestWin = smoothstep(0.15, 0.50, localDry) * (1.0 - smoothstep(0.86, 0.995, localDry));
    float cw = max(0.045 * p_crest, PIXEL * 0.85) * crestWin;
    float glint = stroke(abs(h - 0.90), cw);
    float mask = max(sheen, glint) * cover;
    float hot = 1.0 - smoothstep(0.0, max(w1, 0.001), bp);
    vec3 shine = mix(c1, c0, clamp(0.20 + 0.70 * hot + 0.5 * glint, 0.0, 1.0));
    return vec4(shine, mask);
  }
  float ed = max(0.022, PIXEL * 1.2);
  float hx = ridgeField(q + vec2(ed, 0.0), p_grain, freq, p_curl) - h;
  float hy = ridgeField(q + vec2(0.0, ed), p_grain, freq, p_curl) - h;
  vec2 slope = vec2(hx, hy) / ed;
  float grow = smoothstep(0.02, 0.72, localDry);
  vec3 nrm = normalize(vec3(-slope.x * 0.36 * p_relief * grow, -slope.y * 0.36 * p_relief * grow, 1.0));
  vec3 light = normalize(vec3(-0.5, 0.6, 0.75));
  float litRaw = dot(nrm, light);
  float lit = clamp(0.5 + (litRaw - light.z) * 2.1, 0.0, 1.0);
  vec3 wetBody = mix(c1, c0, 0.22 + 0.55 * smoothstep(-0.55, 0.75, q.y - q.x * 0.35 + grainN * 0.6));
  float crestHigh = smoothstep(0.60, 0.95, h);
  vec3 dryBody = mix(c1 * 0.72, c0, 0.12 + 0.75 * lit);
  dryBody = mix(dryBody, c2, crestHigh * (0.25 + 0.50 * lit) * grow);
  float pix = step(0.0001, PIXEL);
  dryBody *= 1.0 + 0.12 * (1.0 - 0.7 * pix) * (vnoise(q * 8.5 + vec2(p_grain, 0.0)) - 0.5) * localDry;
  vec3 rgb = mix(wetBody, dryBody, smoothstep(0.05, 0.62, localDry));
  float rim = stroke(d + 0.075, 0.035) * (1.0 - smoothstep(0.2, 0.7, localDry));
  rgb = mix(rgb, c2, rim * 0.75);
  return vec4(inked(rgb, d), cover);
}`,
});
