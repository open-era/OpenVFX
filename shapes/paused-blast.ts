import { defineShape } from '../core/index.ts';

// A ragged shock shell around the origin. Its radius is animated in steps from the effect; the flare input adds a
// detached hot leading arc that fades within each step's burst.
export const blastFront = defineShape({
  name: 'paused-blast-front',
  about: 'A ragged glowing shock shell with a hot inner rim and broken teeth; animate radius in steps and flare on each burst.',
  params: { radius: 0.62, width: 0.12, jag: 0.5, lobes: 11, flare: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float ang = turn * 6.2831853;
  vec2 dir = vec2(cos(ang), sin(ang));
  float cell = floor(turn * p_lobes);
  float off = abs(fract(turn * p_lobes) - 0.5) * 2.0;
  float tooth = pow(max(0.0, 1.0 - off), 3.2);
  float len = 0.35 + 0.65 * hash21(vec2(cell, floor(PLAY * 37.0)));
  float wob = vnoise(dir * 1.6 + vec2(PLAY * 11.0, PLAY * 5.0));
  float edgeR = p_radius * (1.0 + p_jag * (0.34 * (tooth * len - 0.32) + 0.16 * (wob - 0.5)));
  float halfW = max(p_width * 0.5, 1e-4);
  float d = abs(r - edgeR) - halfW;
  float side = clamp((r - (edgeR - halfW)) / max(p_width, 1e-4), 0.0, 1.0);
  vec3 rgb = mix(c2, c0, smoothstep(0.0, 0.42, side));
  rgb = mix(rgb, c1, smoothstep(0.55, 1.0, side) * 0.85);
  float leadR = min(edgeR + p_width * (0.25 + 0.55 * p_flare), 0.965);
  float lead = abs(r - leadR) - max(p_width * 0.22 * p_flare, 0.004);
  float leadA = fillw(lead, 0.07) * smoothstep(0.0, 0.15, p_flare);
  float a = fill(d);
  if (p_flare > 0.001) {
    a = max(a, leadA);
    rgb = mix(rgb, mix(c2, c0, 0.5), leadA * clamp(p_flare, 0.0, 1.0));
  }
  float inkD = d * max(1.0, 0.24 / max(p_width, 1e-4));
  rgb = inked(rgb, inkD);
  float room = max(0.985 - edgeR - halfW, 0.001);
  a = max(a, EDGE * 0.5 * p_bloom * (0.35 + 0.65 * p_flare) * halo(max(d, 0.0), min(p_width * 0.9 + 0.012, room)));
  return vec4(rgb, a);
}`,
});

// The hot torn body inside the shell: an irregular blotch mottled with rolling heat folds.
export const blastCore = defineShape({
  name: 'paused-blast-core',
  about: 'An irregular hot core with torn edges and rolling heat folds, drawn behind a blast front; colour it hot in the middle and cool at the rim.',
  params: { radius: 0.88, jag: 0.5, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  vec2 dir = vec2(cos(turn * 6.2831853), sin(turn * 6.2831853));
  float wob = vnoise(dir * 2.1 + vec2(PLAY * 11.0, PLAY * 5.0));
  float fold = fbm(uv * 2.7 + vec2(PLAY * 13.0, PLAY * 7.0));
  float edge = p_radius * (1.0 + p_jag * (0.34 * (wob - 0.5) + 0.2 * (fold - 0.5)));
  float d = r - edge;
  float t = clamp(r / max(edge, 1e-3), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.04, 0.7, t + (fold - 0.5) * 0.35));
  rgb = mix(rgb, c2, smoothstep(0.58, 1.0, t) * 0.72);
  rgb = mix(rgb, c1, smoothstep(0.52, 0.74, fold) * 0.3 * p_heat);
  return vec4(inked(rgb, d * 1.6), fillw(d, 0.5));
}`,
});
