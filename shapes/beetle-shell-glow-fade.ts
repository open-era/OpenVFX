// Shapes for light.beetle-shell-glow-fade: a domed beetle carapace, the bioluminescent patches that cool and
// wink out across its surface, and the low pool of light it lays on the ground.
import { defineShape } from '../core/define.ts';

// Shared carapace silhouette: rounded wing cases (elytra) tapering to the rear, a thorax shield overlapping the
// shoulders, and a small head bump. uv spans -1..1; the body sits in x +-0.75 and y -0.88..1.01.
const SHELL_BODY = `
float shellSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float shellBody(vec2 q) {
  float taper = 1.0 - 0.13 * (1.0 - smoothstep(-0.86, 0.10, q.y));
  vec2 e = vec2(q.x / (0.74 * taper), (q.y + 0.10) / 0.78);
  float dEly = (length(e) - 1.0) * 0.74;
  vec2 p = vec2(q.x / 0.60, (q.y - 0.54) / 0.34);
  float dPro = (length(p) - 1.0) * 0.40;
  vec2 hd = vec2(q.x / 0.24, (q.y - 0.84) / 0.13);
  float dHead = (length(hd) - 1.0) * 0.18;
  float d = shellSmin(dEly, dPro, 0.12);
  return shellSmin(d, dHead, 0.08);
}
`;

/** The carrying carapace itself: glossy chitin lit from above, with wing-case seam, ridges and rim sheen. */
export const beetleCarapace = defineShape({
  name: 'beetle-shell-carapace',
  about: 'A domed beetle carapace with a wing-case seam, thorax shield, ridges and a rim sheen.',
  thin: '',
  params: { seam: 0.022, ridge: 0.7, heat: 1 },
  glsl: `
${SHELL_BODY}
vec4 shape(vec2 uv) {
  float d = shellBody(uv);
  float cover = fill(d);
  if (cover <= 0.001) return vec4(0.0);
  float soft = step(0.2, EDGE);
  float px = max(PIXEL, 0.006);
  float taper = 1.0 - 0.13 * (1.0 - smoothstep(-0.86, 0.10, uv.y));
  float across = clamp(uv.x / max(0.74 * taper, 0.08), -1.0, 1.0);
  float dome = sqrt(max(0.0, 1.0 - across * across));
  vec3 n = normalize(vec3(uv.x * 1.25, (uv.y - 0.10) * 0.85, 0.42 + 0.62 * dome));
  float diff = dot(n, normalize(vec3(-0.44, 0.52, 0.73)));
  float flank = smoothstep(0.30, 0.98, abs(across));
  float shade = clamp(smoothstep(-0.25, 0.82, diff) - 0.22 * flank, 0.0, 1.0);
  if (soft < 0.5) shade = clamp(0.16 + 0.62 * step(0.22, diff) + 0.22 * step(0.70, diff), 0.0, 1.0);
  vec3 paint = mix(c1, c0, shade);
  // Thorax shield reads cooler and deeper than the wing cases.
  float thorax = smoothstep(0.27, 0.36, uv.y) * (1.0 - smoothstep(0.82, 0.95, uv.y));
  paint = mix(paint, mix(c1, c2, 0.28 + 0.35 * shade), 0.24 * thorax);
  float seamW = max(p_seam, px * 0.9);
  float elytra = 1.0 - smoothstep(0.30, 0.40, uv.y);
  float seamMask = elytra * (1.0 - smoothstep(seamW * 0.35, seamW, abs(uv.x))) * step(-0.88, uv.y);
  float scut = max(abs(uv.x) - seamW * 2.8 * (0.38 - uv.y) / 0.12, max(uv.y - 0.38, 0.26 - uv.y));
  float scutMask = 1.0 - smoothstep(0.0, 0.015, scut);
  // Longitudinal ridges sweeping along each wing case.
  float ribPhase = abs(across) * 5.2 - 0.85 * uv.y + 0.35;
  float ribs = 0.5 + 0.5 * cos(ribPhase * 6.2831853);
  float ribLine = soft > 0.5 ? smoothstep(0.62, 0.96, ribs) : step(0.76, ribs);
  float ribMask = elytra * p_ridge * ribLine * (1.0 - scutMask);
  paint = mix(paint, c1, 0.58 * ribMask);
  paint = mix(paint, c0, 0.22 * ribMask * shade);
  // Seam groove darkens, with an inner ember line while the glow is alive.
  float groove = clamp(max(seamMask, scutMask), 0.0, 1.0);
  paint = mix(paint, c1, 0.78 * groove);
  paint = mix(paint, c2, (0.45 + 0.55 * p_heat) * groove * (0.35 + 0.65 * p_heat));
  // Curved junction where the thorax shield overlaps the wing cases.
  float juncMask = (1.0 - smoothstep(0.0, 0.022, abs(uv.y - (0.32 - 0.10 * across * across))))
    * (1.0 - smoothstep(0.66, 0.80, abs(uv.x))) * step(0.02, -d);
  paint = mix(paint, c1, 0.55 * juncMask);
  paint = mix(paint, c2, 0.30 * p_heat * juncMask);
  // Specular sheen on the dome, rim light, and warmth spilled from the fading light.
  float spec = pow(max(dot(n, normalize(vec3(-0.30, 0.58, 0.76))), 0.0), soft > 0.5 ? 9.0 : 24.0);
  float specMask = soft > 0.5 ? smoothstep(0.18, 0.55, spec) : step(0.72, spec) * 0.65;
  paint = mix(paint, c2, 0.6 * specMask * (0.55 + 0.45 * p_heat));
  float rimMask = 1.0 - smoothstep(0.0, 0.10, -d);
  float rimA = soft > 0.5 ? (1.0 - smoothstep(0.0, 0.06, -d)) * 0.55 : step(0.35, rimMask) * 0.40;
  paint = mix(paint, c2, (0.22 + 0.58 * p_heat) * rimA);
  float dorsal = 1.0 - smoothstep(0.0, 0.95, length((uv - vec2(0.0, 0.06)) * vec2(1.15, 0.92)));
  paint = mix(paint, c0, 0.2 * p_heat * dorsal * (soft > 0.5 ? 1.0 : step(0.45, dorsal)));
  return vec4(inked(paint, d * 1.5), cover);
}
`,
});

/** Bioluminescent patches across the carapace that cool from hot core through accent to deep primary and wink out. */
export const carapaceGlow = defineShape({
  name: 'beetle-shell-glow',
  about: 'Bioluminescent patches across a beetle carapace that cool and wink out one by one.',
  thin: '',
  params: { die: 0, spread: 0.78, cells: 4, uneven: 0.55 },
  glsl: `
${SHELL_BODY}
vec4 shape(vec2 uv) {
  float d = shellBody(uv);
  if (d > 0.24) return vec4(0.0);
  float soft = step(0.2, EDGE);
  float die = clamp(p_die, 0.0, 1.0);
  // Organic patch lattice, turned and warped by the play seed so every play differs.
  vec2 g = (uv - vec2(0.0, 0.06)) * vec2(1.06, 0.92);
  vec2 cuv = rot2(PLAY * 6.2831853 + 0.4) * g * (0.75 + p_cells * 0.55) + 19.0;
  vec2 wuv = cuv + 0.34 * vec2(sin(cuv.y * 2.4 + PLAY * 8.0), cos(cuv.x * 2.8 + PLAY * 5.0));
  vec2 id = floor(wuv);
  vec2 f = fract(wuv) - 0.5;
  float rnd = hash21(id + 3.1);
  vec2 off = (vec2(hash21(id + 1.7), hash21(id + 4.3)) - 0.5) * 0.36;
  float pr = 0.25 + 0.15 * hash21(id + 9.4);
  float pd = length(f - off) - pr;
  // Each patch wipes out at its own moment; uneven 0 makes them all fade together.
  float threshold = mix(0.97, 0.10 + 0.85 * rnd, p_uneven);
  float alive = 1.0 - smoothstep(threshold - 0.22, threshold, die);
  float aliveHard = step(die, threshold);
  float rad = length(g) / max(p_spread, 0.05);
  float reach = 1.0 - smoothstep(0.52, 1.0, rad);
  float dorsal = 1.0 - smoothstep(0.0, 1.05, rad);
  float cool = smoothstep(0.0, 0.78, die + 0.22 * rnd);
  vec3 hot = mix(c0, c1, 0.20 + 0.34 * hash21(id + 2.3));
  vec3 cold = mix(c1, c2, 0.35 + 0.50 * rnd);
  vec3 tint = mix(hot, cold, cool);
  tint = mix(tint, c0, 0.32 * (1.0 - smoothstep(0.0, 0.17, pd)) * (1.0 - 0.5 * die));
  if (soft > 0.5) {
    float core = 1.0 - smoothstep(0.0, 0.34, pd);
    float glowA = alive * (0.30 + 0.66 * max(core, 0.0)) * reach * (0.34 + 0.58 * dorsal);
    float globalFade = pow(max(1.0 - die, 0.0), 1.15);
    float inside = 1.0 - smoothstep(-0.02, 0.05, d);
    float bleed = EDGE * 0.30 * halo(max(d, 0.0), 0.085) * (0.3 + 0.7 * alive * reach) * globalFade;
    float alpha = clamp(max(glowA * globalFade * inside, bleed), 0.0, 1.0);
    return vec4(tint, alpha);
  }
  // Flat themes: crisp solid patches that blink out cleanly, so no half-transparent dither appears.
  float patchD = max(pd, (rad - 0.86) * 0.42);
  float cut = fillw(max(patchD, d), 0.5) * aliveHard;
  if (cut <= 0.001) return vec4(0.0);
  vec3 flatTint = mix(c1, c0, 1.0 - smoothstep(0.0, 0.15, pd));
  flatTint = mix(flatTint, c0, 0.2 * (1.0 - die));
  return vec4(flatTint, cut);
}
`,
});

/** A low pool of light on the ground beneath the shell; soft in soft themes, a crisp shrinking ellipse in flat ones. */
export const shellPool = defineShape({
  name: 'beetle-shell-pool',
  about: 'A low ground pool of light beneath the shell that shrinks and dims away with it.',
  thin: '',
  params: { die: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float die = clamp(p_die, 0.0, 1.0);
  float reach = max(1.0 - die, 0.0);
  if (reach <= 0.001) return vec4(0.0);
  float rr = length(uv) / reach;
  if (EDGE > 0.2) {
    float x = clamp(1.0 - rr, 0.0, 1.0);
    float a = pow(x, 2.1) * pow(max(1.0 - die, 0.0), 1.1);
    return vec4(mix(c0, c1, x * 0.9), a);
  }
  float d = (rr - 1.0) * 0.72;
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.12, 0.92, rr));
  if (PIXEL > 0.0) col = mix(c1, c0, step(0.55, rr));
  return vec4(inked(col, d), fill(d));
}`,
});
