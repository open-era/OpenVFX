import { defineShape } from '../core/define.ts';

/** Main flashlight cone: hot along its axis and at the far end, turning red as it narrows and contracts. */
export const beamCone = defineShape({
  name: 'flashlight-beam',
  about: 'A tapering flashlight cone of light, hot along the axis and at its far spot, narrowing while it turns red.',
  params: { head: 0.2, end: 0.74, power: 1, red: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.18, 0.35, EDGE);
  float tx = 0.5 + uv.x * 0.525;
  float t = clamp(tx, 0.0, 1.0);
  float y = abs(uv.y);
  float power = clamp(p_power, 0.0, 1.0);
  float red = clamp(p_red, 0.0, 1.0);
  float edge0 = mix(p_head, p_end, t) * mix(0.56, 1.0, power);
  float rel = y / max(edge0, 0.001);
  float core = 1.0 - smoothstep(0.0, 0.55, rel);
  float heat = 1.0 - smoothstep(0.0, 0.34, t);
  vec2 hs = vec2((t - 0.925) / 0.088, rel / 0.74);
  float spot = max(0.0, 1.0 - dot(hs, hs));
  float redMix = clamp(red * (0.74 + 0.30 * clamp(rel, 0.0, 1.4)) + 0.10 * red * t, 0.0, 1.0);
  float streak = 0.88 + 0.12 * sin(uv.y * 27.0 + p_phase * 6.2831853 + t * 5.0);

  // Soft themes: feathered volumetric cone with a hot axis and a far spot where it meets a surface.
  float profile = pow(clamp(1.0 - rel, 0.0, 1.0), 1.12);
  float tip = 1.0 - smoothstep(0.88, 1.0, t);
  float start = smoothstep(-0.02, 0.075, tx);
  float softA = clamp(profile * 0.82 * streak + spot * 0.78, 0.0, 1.0) * tip * start * (0.30 + 0.70 * power);
  vec3 softBase = mix(c1, c0, clamp(core * 0.88 + spot * 0.72 + heat * 0.42, 0.0, 1.0));
  vec3 softCol = mix(softBase, c2, redMix);

  // Flat themes: crisp tapered cone, hot inner band and bright far spot.
  float bodyD = max(y - edge0, (t - 0.945) * 0.62);
  float flatA = fillw(bodyD, 0.2) * step(0.015, tx);
  float band = fillw(y - edge0 * 0.46, 0.16);
  float spotF = fillw((length(hs) - 1.0) * 0.085, 0.12);
  vec3 flatCol = mix(c1, c0, clamp(band * 0.9 + spotF * 0.92 + heat * 0.25, 0.0, 1.0));
  flatCol = mix(flatCol, c2, redMix);

  return vec4(mix(flatCol, softCol, isSoft), mix(flatA, softA, isSoft));
}`,
});

/** Outer halo / rim hugging the cone: secondary near the edge and accent in the fringe, both turning red. */
export const beamHalo = defineShape({
  name: 'flashlight-beam-halo',
  about: 'A soft halo or crisp twin-toned rim around a flashlight beam, reddening as the beam fails.',
  params: { head: 0.16, end: 0.62, power: 1, red: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.18, 0.35, EDGE);
  float tx = 0.5 + uv.x * 0.525;
  float t = clamp(tx, 0.0, 1.0);
  float y = abs(uv.y);
  float power = clamp(p_power, 0.0, 1.0);
  float red = clamp(p_red, 0.0, 1.0);
  float edge0 = mix(p_head, p_end, t) * mix(0.56, 1.0, power);
  float rel = y / max(edge0, 0.001);
  float redMix = clamp(red * (0.78 + 0.26 * clamp(rel, 0.0, 1.6)) + 0.08 * red * t, 0.0, 1.0);
  float tip = 1.0 - smoothstep(0.88, 1.0, t);
  float start = smoothstep(-0.02, 0.075, tx);

  // Soft themes: feathered halo hugging the cone, deeper colour at the edge and the fringe beyond it.
  float band = smoothstep(0.68, 1.0, rel) * (1.0 - smoothstep(1.18, 1.48, rel));
  float softA = band * tip * start * (0.24 + 0.76 * power) * 0.92;
  vec3 softCol = mix(c0, c1, smoothstep(0.93, 1.24, rel));

  // Flat themes: crisp two-tone rim just outside the beam edge.
  float ef = max(edge0, 0.13);
  float yIn = ef * 1.0;
  float yMid = ef * 1.22;
  float yOut = ef * 1.46;
  float rimD = max(yIn - y, y - yOut);
  float flatA = fillw(rimD, 0.2) * step(0.015, tx) * step(t, 0.94);
  vec3 flatCol = mix(c0, c1, 1.0 - fillw(y - yMid, 0.14));

  vec3 col = mix(flatCol, softCol, isSoft);
  col = mix(col, c2, redMix);
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});

/** Lens flare: star-spiked bloom around the torch lens that shrinks and reddens as the light fails. */
export const torchFlare = defineShape({
  name: 'torch-lens-flare',
  about: 'A star-spiked bloom at a flashlight lens, shrinking and turning red as the torch loses power.',
  params: { power: 1, red: 0, rot: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.18, 0.35, EDGE);
  float r = length(uv);
  float power = clamp(p_power, 0.0, 1.0);
  float red = clamp(p_red, 0.0, 1.0);
  float shr = mix(0.60, 1.0, power);
  vec2 q = rot2(p_rot) * uv / shr;
  vec2 q2 = rot2(p_rot + 0.7853982) * uv / shr;
  float axis = max(exp(-abs(q.x) * 7.0 - abs(q.y) * 3.1), exp(-abs(q.y) * 7.0 - abs(q.x) * 3.1));
  float diag = max(exp(-abs(q2.x) * 9.0 - abs(q2.y) * 4.4), exp(-abs(q2.y) * 9.0 - abs(q2.x) * 4.4)) * 0.55;
  float spikes = max(axis, diag);
  float rq = length(q);
  float bloom = exp(-rq * rq * 3.4);
  float redMix = clamp(red * 0.9 + red * 0.1 * (1.0 - bloom), 0.0, 1.0);

  // Soft themes: layered bloom with star spikes.
  float softA = clamp(bloom * 0.66 + spikes * 0.62, 0.0, 1.0) * (0.38 + 0.62 * power);
  softA *= 1.0 - smoothstep(0.72, 0.96, r);
  vec3 softCol = mix(c1, c0, clamp(bloom * 1.25 + spikes * 0.85, 0.0, 1.0));

  // Flat themes: crisp concentric disc, hot centre and a four-point star.
  float dOut = (r / shr - 0.70) * 0.70;
  float dIn = (r / shr - 0.34) * 0.34;
  float spikeD1 = min(abs(q.x) / 0.74 + abs(q.y) / 0.13 - 1.0, abs(q.y) / 0.74 + abs(q.x) / 0.13 - 1.0) * 0.13;
  float spikeD2 = min(abs(q2.x) / 0.48 + abs(q2.y) / 0.09 - 1.0, abs(q2.y) / 0.48 + abs(q2.x) / 0.09 - 1.0) * 0.09;
  float spikeF = fillw(min(spikeD1, spikeD2), 0.16);
  float flatDisc = fillw(dOut, 0.18);
  float flatInner = fillw(dIn, 0.16);
  float flatA = max(flatDisc, spikeF) * step(r, 0.94);
  vec3 flatCol = mix(c1, c0, clamp(flatInner + spikeF, 0.0, 1.0));

  vec3 col = mix(flatCol, softCol, isSoft);
  col = mix(col, c2, redMix);
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});

/** Flashlight body seen from the side pointing +x, with ribbed grip, flared head, bezel, switch and tail cap. */
export const torchBody = defineShape({
  name: 'torch-body-shrinks',
  about: 'A hand torch body with a ribbed grip, flared head, accent bezel, side switch and tail cap.',
  params: {},
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dBarrel = rbox(q - vec2(-0.16, 0.0), vec2(0.60, 0.225), 0.07);
  float hx = clamp((q.x - 0.42) / 0.26, 0.0, 1.0);
  float hh = mix(0.225, 0.335, hx);
  float dHead = max(max(0.42 - q.x, q.x - 0.70), abs(q.y) - hh);
  float dBezel = rbox(q - vec2(0.66, 0.0), vec2(0.05, 0.345), 0.025);
  float dTail = rbox(q - vec2(-0.79, 0.0), vec2(0.055, 0.195), 0.04);
  float dSwitch = rbox(q - vec2(-0.35, 0.262), vec2(0.105, 0.046), 0.03);
  float dBody = min(min(dBarrel, dHead), min(dBezel, min(dTail, dSwitch)));

  float belly = smoothstep(-0.20, 0.16, q.y);
  vec3 col = mix(c1, c0, belly);
  float rib = smoothstep(0.55, 0.92, 0.5 + 0.5 * cos((q.x + 0.72) * 36.0));
  float grip = fillw(abs(q.y) - 0.185, 0.08) * step(-0.70, q.x) * step(q.x, 0.02);
  col = mix(col, c1, rib * grip * 0.72);
  float headMask = step(0.42, q.x) * step(q.x, 0.60) * fillw(abs(q.y) - 0.24, 0.1);
  col = mix(col, mix(c0, c1, 0.28), headMask * 0.5);
  float acc = max(max(fillw(dBezel, 0.07), fillw(dTail, 0.07)), fillw(dSwitch, 0.07));
  col = mix(col, c2, clamp(acc, 0.0, 1.0) * 0.95);
  return vec4(inked(col, dBody), fillw(dBody, 0.08));
}`,
});

/** Glowing lens window of the torch: hot pale at first, dimming and turning red as the torch fails. */
export const torchLens = defineShape({
  name: 'torch-lens-shrinks',
  about: 'The oval lens window of a flashlight, glowing hot and pale before dimming to red.',
  params: { power: 1, red: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.18, 0.35, EDGE);
  float power = clamp(p_power, 0.0, 1.0);
  float red = clamp(p_red, 0.0, 1.0);
  float vis = mix(0.55, 1.0, power);
  vec2 lp = (uv - vec2(0.685, 0.0)) / (vec2(0.052, 0.30) * vis);
  float dl = (length(lp) - 1.0) * 0.052;
  float cov = fillw(dl, 0.08);
  float hot = fillw((length(lp / vec2(0.55, 0.70)) - 1.0) * 0.06, 0.06);
  vec3 col = mix(c0, c1, clamp(red * 0.96 + 0.28 * (1.0 - power), 0.0, 1.0));
  col = mix(col, c0, hot * 0.65);
  col = mix(col, c2, (1.0 - hot) * 0.18);
  float a = mix(cov, cov * (0.5 + 0.5 * power), isSoft);
  return vec4(col, a);
}`,
});
