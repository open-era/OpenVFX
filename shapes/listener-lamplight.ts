import { defineShape } from '../core/index.ts';

/**
 * The pool and fan of lamplight behind the listeners. Soft themes get a smooth glowing pool; flat themes get a crisp
 * papercut pool of bands with hard wedges. It shrinks and cools as `power` falls to zero.
 */
export const lampSpill = defineShape({
  name: 'listener-lamp-spill',
  about: 'A warm pool of lamplight with a fan of rays, shrinking and cooling as the lamp dims.',
  params: { power: 1, lampY: 0.34, haloR: 0.46, poolY: -0.31, poolW: 0.82, poolH: 0.47, seed: 0.3, phase: 0, rays: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float power = clamp(p_power, 0.0, 1.0);
  float flatStyle = step(EDGE, 0.2);
  float flatOk = flatStyle * 0.5 + 0.5;
  vec2 lp = vec2(0.0, p_lampY);
  float s = mix(0.70 + 0.30 * power, max(power, 0.02), flatStyle);
  vec2 uvs = lp + (uv - lp) / s;
  vec2 pc = vec2(0.0, p_poolY);

  // Signed distance in uv units to the lit region: the lamp halo joined with the pool behind the row.
  float dHalo = length(uvs - lp) - p_haloR;
  vec2 dp = uvs - pc;
  vec2 pr = vec2(max(p_poolW, 0.05), max(p_poolH, 0.05));
  float k = length(dp / pr);
  vec2 g = dp / (pr * pr * max(k, 0.0001));
  float dPool = (k - 1.0) / max(length(g), 0.0001);
  float d = min(dHalo, dPool);

  // Fan of light wedges below the lamp.
  float below = lp.y - uvs.y;
  float ang = atan(uvs.x, max(below, 0.0001));
  float spokes = 0.5 + 0.5 * cos(ang * p_rays + p_phase * 6.2831853 + p_seed * 6.2831853);
  float rFan = length((uvs - lp) * vec2(0.86, 0.74));
  float fanSoft = smoothstep(0.02, 0.16, below);
  float reachSoft = clamp(1.0 - rFan / max(p_haloR * 1.7, 0.2), 0.0, 1.0);
  float raysSoft = pow(spokes, 2.0) * fanSoft * reachSoft;
  float fanHard = step(0.03, below) * (1.0 - step(p_haloR * 1.55, rFan));
  float rayHard = step(0.55, spokes) * fanHard;

  float cov = 1.0 - smoothstep(-0.02, 0.16, d);
  cov = mix(cov, fillw(d, 0.5), flatStyle);
  float mid = 1.0 - smoothstep(-0.32, -0.06, d);
  mid = mix(mid, fillw(d + 0.11, 0.5), flatStyle);
  float hotD = length(uvs - lp) - p_haloR * 0.72;
  float core = 1.0 - smoothstep(-0.22, 0.07, hotD);
  core = mix(core, fillw(hotD, 0.32), flatStyle);
  float rayMix = mix(raysSoft * 0.72, rayHard * 0.62, flatStyle);

  vec3 col = mix(c0, c1, clamp(mid + 0.12 * rayMix, 0.0, 1.0));
  col = mix(col, c2, clamp(core + 0.80 * rayMix, 0.0, 1.0));
  float alive = smoothstep(0.0, 0.2, power);
  alive = mix(alive, step(0.004, power), flatOk);
  return vec4(col, cov * alive);
}`,
});

/** A small hanging oil lantern: peaked cap, glowing glass panes, wire guard, base and chain. */
export const lampLantern = defineShape({
  name: 'listener-hanging-lantern',
  about: 'A hanging oil lantern with a peaked cap, glowing glass panes and a short chain.',
  params: { power: 1 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float pwr = clamp(p_power, 0.0, 1.0);
  float dChain = max(abs(q.x) - 0.042, max(0.40 - q.y, q.y - 1.0));
  float t = clamp((q.y - 0.16) / 0.24, 0.0, 1.0);
  float capW = 0.11 + 0.23 * t;
  float dCap = max(abs(q.x) - capW, max(0.16 - q.y, q.y - 0.40));
  float dRing = abs(length(q - vec2(0.0, 0.43)) - 0.058) - 0.022;
  float dGlass = sdRoundBox(q - vec2(0.0, -0.07), vec2(0.26, 0.24), 0.055);
  float dBase = sdRoundBox(q - vec2(0.0, -0.36), vec2(0.30, 0.055), 0.025);
  float dFin = length(q - vec2(0.0, -0.45)) - 0.06;
  float dBar = max(abs(abs(q.x) - 0.13) - 0.022, abs(q.y + 0.07) - 0.25);
  float dMetal = min(min(dChain, dCap), min(dRing, min(dBase, min(dFin, dBar))));
  float d = min(dMetal, dGlass);

  float shine = clamp(0.5 - 0.5 * (q.x / 0.34) + 0.15 * q.y, 0.0, 1.0);
  vec3 metal = mix(c0, c1, shine * 0.85);
  vec2 gq = (q - vec2(0.0, -0.06)) * vec2(1.35, 1.10);
  float gl = clamp(1.0 - length(gq) / 0.34, 0.0, 1.0);
  gl *= 0.35 + 0.65 * pwr;
  vec3 pane = mix(c1, c2, clamp(gl * (0.15 + 0.50 * pwr), 0.0, 1.0));
  pane = mix(pane, c0, clamp(1.0 - pwr * 1.8, 0.0, 1.0) * 0.6);
  vec3 col = mix(pane, metal, fillw(dMetal, 0.35));
  return vec4(inked(col, d * 1.7), fillw(d, 0.55));
}`,
});

/**
 * One listener seen from behind: head, neck and shoulders, with a hair bun or a brimmed hat and a thin rim of
 * lamplight along its upper edge. `tone` keeps the body a dark silhouette unless the part or play is recoloured.
 */
export const listenerBust = defineShape({
  name: 'listener-silhouette-bust',
  about: 'A listener seen from behind: head, neck and shoulders with hair or a hat and a warm rim of lamplight.',
  params: { wear: 0.5, lean: 0, build: 1, tone: 0.055, rim: 0.6, power: 1 },
  glsl: `float sdEll(vec2 p, vec2 r) {
  vec2 rr = max(r, vec2(0.0001));
  return (length(p / rr) - 1.0) * min(rr.x, rr.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float hx = p_lean * 0.14;
  float dHead = sdEll(q - vec2(hx, 0.32), vec2(0.285, 0.34));
  float dNeck = max(abs(q.x - hx * 0.7) - 0.145, max(-q.y - 0.24, q.y - 0.14));
  float dSh = sdEll(q - vec2(0.0, -0.86), vec2(0.78 * p_build, 0.70));
  dSh = max(dSh, abs(q.x) - 0.93);
  dSh = max(dSh, -0.88 - q.y);

  float hatAmt = smoothstep(0.58, 0.86, p_wear);
  float bunAmt = 1.0 - smoothstep(0.18, 0.46, p_wear);
  float dBun = length(q - vec2(hx + 0.08, 0.66)) - 0.125 * (0.25 + 0.75 * bunAmt);
  dBun += (1.0 - smoothstep(0.0, 0.15, bunAmt)) * 3.0;
  float hs = 0.35 + 0.65 * hatAmt;
  float dBrim = sdEll(q - vec2(hx, 0.545), vec2(0.455 * hs, 0.072 + 0.035 * hatAmt));
  float dCrown = sdEll(q - vec2(hx, 0.675), vec2(0.235 * hs, 0.185 * hs));
  float dHat = min(dBrim, dCrown) + (1.0 - smoothstep(0.0, 0.15, hatAmt)) * 3.0;
  float d = min(min(dHead, dNeck), min(dSh, min(dBun, dHat)));

  vec3 base = mix(c1, c0, clamp(0.45 + 0.55 * q.y, 0.0, 1.0));
  vec3 body = base * p_tone;
  float band = smoothstep(-0.115, -0.020, d);
  float up = smoothstep(-0.40, 0.45, q.y) * (1.0 - 0.22 * clamp(abs(q.x), 0.0, 1.0));
  float rimK = clamp(band * up * p_rim * (0.25 + 0.75 * p_power), 0.0, 1.0);
  vec3 col = mix(body, c2, rimK);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});
