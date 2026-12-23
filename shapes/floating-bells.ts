import { defineShape } from '../core/define.ts';

export const floatingBell = defineShape({
  name: 'floating-bell',
  about: 'A hovering bell-shaped lamp with a crown loop, rolled flared lip, swinging clapper and glowing central seam.',
  params: { lit: 0.15, flare: 1, clap: 0, bloom: 0.8 },
  glsl: `float bellSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float y = p.y;
  float t = clamp((0.52 - y) / 1.02, 0.0, 1.0);
  float dome = smoothstep(0.0, 0.42, t);
  float waist = 1.0 - 0.10 * pow(abs(sin(clamp((t - 0.40) / 0.38, 0.0, 1.0) * 3.1415926)), 2.0);
  float skirt = 1.0 + 0.34 * p_flare * smoothstep(0.76, 1.0, t);
  float w = (0.11 + 0.34 * dome) * waist * skirt;
  vec2 bodyQ = vec2(abs(p.x) - w, max(y - 0.52, -0.50 - y));
  float bodyD = length(max(bodyQ, 0.0)) + min(max(bodyQ.x, bodyQ.y), 0.0);
  float rimW = 0.45 * (1.0 + 0.34 * p_flare) * 0.96;
  vec2 rimQ = vec2(max(abs(p.x) - rimW, 0.0), y + 0.475);
  float rimD = length(rimQ) - 0.062;
  float loopD = abs(length(p - vec2(0.0, 0.655)) - 0.072) - 0.033;
  float neckD = length(p - vec2(0.0, 0.555)) - 0.048;
  float capD = min(loopD, neckD);
  float clapX = p_clap * 0.095;
  float stemD = bellSeg(p, vec2(0.0, -0.50), vec2(clapX, -0.65)) - 0.026;
  float clapD = length(p - vec2(clapX, -0.702)) - 0.080;
  float dBody = min(bodyD, rimD);
  float dBell = min(dBody, capD);
  float dClap = min(stemD, clapD);
  float d = min(dBell, dClap);
  float clapMask = 1.0 - smoothstep(-0.01, 0.01, dClap - dBell);
  float lipMask = 1.0 - smoothstep(-0.01, 0.01, rimD - bodyD);
  float capMask = 1.0 - smoothstep(-0.01, 0.01, capD - dBody);
  float side = clamp(p.x / max(w, 0.06), -1.0, 1.0);
  float edgeShade = smoothstep(0.12, 1.0, abs(side));
  float sheen = exp(-pow(abs((p.x + 0.13 + 0.03 * p_lit) / 0.14), 2.0)) * smoothstep(-0.46, 0.18, y) * (1.0 - smoothstep(0.20, 0.50, y));
  vec3 bodyCol = mix(c0, c1, 0.52 * edgeShade + 0.22 * p_lit);
  bodyCol = mix(bodyCol, c2, 0.10 + 0.26 * sheen * (0.35 + 0.65 * p_lit));
  float winMask = (1.0 - smoothstep(0.045, 0.115, abs(p.x))) * smoothstep(-0.10, 0.0, y) * (1.0 - smoothstep(0.31, 0.42, y));
  float mouth = 1.0 - smoothstep(0.02, 0.10, length(vec2(p.x / (0.75 * max(w, 0.06)), (y + 0.385) / 0.065)));
  bodyCol = mix(bodyCol, mix(c1, c2, 0.20 + 0.72 * p_lit), mouth * (0.42 + 0.44 * p_lit));
  vec3 winCol = mix(c1, c2, 0.25 + 0.70 * p_lit);
  bodyCol = mix(bodyCol, winCol, winMask * (0.55 + 0.45 * p_lit));
  vec3 lipCol = mix(c0, c1, 0.22 + 0.30 * p_lit);
  lipCol = mix(lipCol, c2, 0.10 + 0.32 * p_lit);
  vec3 capCol = mix(c0, c1, 0.35 + 0.20 * p_lit);
  capCol = mix(capCol, c2, 0.12 + 0.30 * p_lit);
  vec3 clapCol = mix(c1, c2, 0.25 + 0.45 * p_lit);
  vec3 col = mix(bodyCol, lipCol, lipMask);
  col = mix(col, capCol, capMask * 0.92);
  col = mix(col, clapCol, clapMask);
  col = mix(col, c2, 0.07 + 0.16 * p_lit * (0.35 + 0.65 * sheen));
  float cov = fillw(d, 0.16);
  float haze = EDGE * p_bloom * (0.22 + 0.78 * p_lit) * halo(max(d, 0.0), 0.13 + 0.05 * p_lit);
  float a = max(cov, haze);
  vec3 inkCol = inked(col, d * 2.0);
  vec3 outCol = mix(mix(c0, c2, 0.65), inkCol, clamp(cov / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

export const bellFlare = defineShape({
  name: 'bell-flare',
  about: 'A four-point flash star with a white-hot heart and soft halo behind a ringing bell.',
  params: { radius: 0.78, spikes: 4, turn: 0.785, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_turn;
  float n = max(2.0, floor(p_spikes + 0.5));
  float star = pow(abs(cos(ang * n * 0.5)), 3.0);
  float edge = p_radius * (0.20 + 0.80 * star);
  float dRay = r - edge;
  float dCore = r - 0.21 * p_radius;
  float cov = max(fillw(dRay, 0.20), fillw(dCore, 0.25));
  float d = min(dRay, dCore);
  float heat = 1.0 - smoothstep(0.0, 0.55 * p_radius, r);
  vec3 col = mix(c0, c1, heat);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.30 * p_radius, r)) * 0.45);
  float haze = EDGE * p_bloom * halo(max(dRay, 0.0), 0.15 + 0.08 * p_radius) * (0.35 + 0.65 * heat);
  float a = max(cov, haze);
  vec3 outCol = mix(mix(c0, c1, 0.35), inked(col, d * 1.6), clamp(cov / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

export const chimeRing = defineShape({
  name: 'chime-ring',
  about: 'Two concentric sound rings with a soft halo expanding from a struck bell.',
  params: { radius: 0.62, width: 0.075, echo: 0.18, bloom: 0.85 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w1 = max(p_width * 0.5, 0.002);
  float r1 = p_radius;
  float r2 = max(r1 - p_echo, 0.06);
  float w2 = w1 * 0.34;
  float l1 = abs(r - r1);
  float l2 = abs(r - r2);
  float a1 = stroke(l1, w1);
  float a2 = stroke(l2, w2);
  float d1 = l1 - w1;
  float d2 = l2 - w2;
  float d = min(d1, d2);
  float haze = EDGE * p_bloom * 0.62 * halo(max(d1, 0.0), w1 * 3.2 + 0.04);
  float a = max(max(a1, a2 * 0.74), haze);
  float across = clamp((r - (r1 - w1)) / max(2.0 * w1, 0.001), 0.0, 1.0);
  vec3 ringCol = mix(c2, c0, across);
  ringCol = mix(ringCol, c1, a2 * 0.82);
  float inkD = d * max(1.5, 0.18 / max(p_width, 0.01));
  vec3 outCol = mix(c1, inked(ringCol, inkD), clamp(max(a1, a2) / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
