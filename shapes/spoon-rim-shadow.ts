import { defineShape } from '../core/define.ts';

// A tall clay pot on a tabletop: the mouth is turned around one axis, so the lip and the band around the belly
// are rolled clay rings and the bowl is a rounded clay body. Where a host has no solid geometry the clay shapes
// below stand in for the three meshes.
export const clayPot = defineShape({
  name: 'clay-pot-mouth',
  about: 'The mouth of a clay pot seen from above: a rounded bowl with throwing rings and a painted slip band.',
  params: { seed: 1, band: 0.7, rings: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float d = r - 0.93;
  // Light from above and to the upper left: the lip catches it, the far inner wall is shaded.
  float lit = clamp(0.5 - 0.5 * dot(dir, vec2(-0.55, 0.83)), 0.0, 1.0);
  float wall = smoothstep(0.44, 0.84, r);
  float shade = mix(0.94, 0.46, wall * (0.42 + 0.58 * (1.0 - lit)));
  float ring = 0.5 + 0.5 * sin(r * (18.0 + 9.0 * p_rings) + vnoise(uv * 6.0 + p_seed) * 3.4);
  shade *= 0.88 + 0.12 * ring;
  shade *= 0.94 + 0.12 * vnoise(uv * 11.0 + vec2(p_seed, 2.3));
  vec3 clay = mix(c1, c0, clamp(shade, 0.0, 1.0));
  // A slip band painted on the inner wall, following the throw rings.
  float bandR = p_band + 0.08 * vnoise(vec2(atan(uv.y, uv.x) * 2.0 + p_seed, 0.0));
  float slip = stroke(r - bandR, 0.036);
  clay = mix(clay, mix(c2, c0, 0.22), slip * 0.78);
  // The rolled edge is the brightest part of the clay.
  float edge = smoothstep(0.80, 0.92, r);
  clay = mix(clay, mix(c0, c2, 0.35), edge * (0.25 + 0.4 * lit));
  // A dark crescent where the far inner wall meets the well.
  float well = smoothstep(0.34, 0.56, r) * (1.0 - smoothstep(0.50, 0.74, r));
  clay = mix(clay, mix(c1, c2, 0.25), 0.28 * well * (1.0 - lit));
  return vec4(inked(clay, d), fillw(d, 0.3));
}`,
});

export const clayLip = defineShape({
  name: 'rolled-clay-ring',
  about: 'A rolled ring of clay with a rounded top, a thumb joint and a lit inner edge.',
  params: { radius: 0.92, tube: 0.08, gloss: 0.8, joints: 6, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float inner = p_radius - p_tube, outer = p_radius + p_tube;
  float d = abs(r - p_radius) - p_tube;
  float t = clamp((r - inner) / max(outer - inner, 1e-4), 0.0, 1.0);
  float ridge = sin(t * 3.14159265);
  float lit = clamp(0.5 - 0.5 * dot(dir, vec2(-0.55, 0.83)), 0.0, 1.0);
  float tone = 0.50 + 0.44 * ridge * (0.45 + 0.55 * lit);
  vec3 clay = mix(c1, c0, clamp(tone, 0.0, 1.0));
  clay = mix(clay, c2, p_gloss * 0.62 * smoothstep(0.52, 0.96, ridge * (0.4 + 0.6 * lit)));
  float joint = 0.5 + 0.5 * cos((atan(uv.y, uv.x) + p_seed) * p_joints);
  clay *= 0.93 + 0.07 * joint * ridge;
  return vec4(inked(clay, d), fillw(d, 0.16));
}`,
});

export const potContact = defineShape({
  name: 'pot-contact-shade',
  about: 'A soft dark pool on the tabletop under the pot.',
  params: { radius: 0.82, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = vnoise(uv * 3.6 + vec2(p_seed, 4.2)) - 0.5;
  float d = r - p_radius - n * 0.11;
  float soft = step(0.2, EDGE);
  float cover = fillw(d, 0.6);
  float fade = mix(1.0, 1.0 - 0.6 * smoothstep(0.3, 0.9, r), soft);
  float deep = 0.62 - 0.26 * smoothstep(0.0, 0.82, r);
  vec3 col = mix(c1, c0, 0.34) * deep;
  return vec4(col, cover * fade);
}`,
});

export const lampPool = defineShape({
  name: 'lamp-pool',
  about: 'A soft warm pool of lamplight on the tabletop, gently breathing.',
  params: { power: 1.7, cycles: 2, phase: 0, breathe: 1, edge: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float n = vnoise(uv * 2.4 + vec2(U * 0.8, -U * 0.5) + p_phase) * 0.55
    + vnoise(uv * 5.3 - vec2(U * 1.1, U * 0.7) + 1.7) * 0.45;
  float pulse = 1.0 + p_breathe * 0.12 * sin((U * p_cycles + p_phase) * 6.2831853);
  float d = r - p_edge * (0.96 + 0.07 * (n - 0.5));
  float disc = fillw(d, 1.0);
  float fall = pow(clamp(1.0 - r / (p_edge * 1.04), 0.0, 1.0), p_power) * pulse;
  float a = mix(disc, fall, soft);
  a = mix(a, clamp(a * (0.86 + 0.26 * n), 0.0, 1.0), soft);
  float bandStep = floor(clamp((1.0 - r / p_edge) * 3.0, 0.0, 2.99)) / 2.0;
  float ramp = mix(bandStep, clamp(1.0 - r / (p_edge * 1.08), 0.0, 1.0), soft);
  vec3 cool = mix(c1, c0, 0.55);
  vec3 hot = mix(c0, c2, 0.72);
  vec3 col = mix(cool, hot, smoothstep(0.12, 0.88, ramp));
  col *= mix(1.0, 0.86 + 0.26 * n, soft);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// The star of the effect: the shadow of a spoon cast across the tabletop. It lies flat in the rim plane frame:
// +x runs along the rim in the direction of travel, +y points away from the pot's centre, and the pot's axis
// is at (0, -rim). The bowl leads on the rim and the handle trails behind, bending to hug the rim as it goes.
export const spoonShade = defineShape({
  name: 'spoon-rim-shade',
  about: 'The soft-edged shadow of a spoon: an oval bowl on the rim and a handle curving back around it.',
  params: { bowl: 0.22, handle: 0.72, grip: 0.06, hug: 0.72, rim: 0.9, soft: 0.055, shade: 0.84, ax: 0, ay: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // ax, ay place the bowl's frame inside the quad, whose centre sits on the spoon instead of the bowl.
  vec2 p = uv * SIZE + vec2(p_ax, p_ay);
  float b = max(p_bowl, 0.02);
  float R = max(p_rim, 0.02);
  // Bowl: an oval set a little ahead of the rim point.
  vec2 q = vec2((p.x - 0.10 * b) / (1.28 * b), p.y / (0.97 * b));
  float dBowl = (length(q) - 1.0) * 0.97 * b;
  // Handle: a slender shaft that flares to a rounded end, followed in the (s, rho) frame of a circular arc
  // bent back around the pot. With hug at 0 the arc straightens into a line; at 1 its radius is the rim.
  float s = p.x;
  float rho = p.y;
  if (p_hug > 0.002) {
    float c = R / p_hug;
    vec2 rel = p - vec2(0.0, -c);
    rho = length(rel) - c;
    s = atan(rel.x, rel.y) * c;
  }
  float s0 = -0.85 * b;
  float L = max(p_handle, 0.02);
  float ts = clamp((s0 - s) / L, 0.0, 1.0);
  float w = p_grip * (1.0 - 0.34 * ts + 1.05 * smoothstep(0.70, 0.96, ts));
  float ds = max(s - s0, (s0 - L) - s);
  float dH = length(vec2(max(ds, 0.0), rho)) - w;
  // Smooth union of bowl and handle.
  float k = b * 0.42;
  float h = clamp(0.5 + 0.5 * (dH - dBowl) / k, 0.0, 1.0);
  float d = mix(dH, dBowl, h) - k * h * (1.0 - h);
  float pen = max(p_soft, 0.004);
  float a = fillw(d, pen / 0.12);
  a = clamp(a + step(0.2, EDGE) * 0.5 * halo(max(d, 0.0), pen * 3.2), 0.0, 1.0);
  float edge = smoothstep(-pen * 1.9, 0.0, d);
  float deep = 1.0 - clamp(p_shade, 0.0, 0.98);
  vec3 core = mix(c1, c0, 0.32) * mix(0.33, 0.84, deep);
  vec3 rimC = mix(c1, c2, 0.34) * mix(0.50, 1.0, deep);
  vec3 col = mix(core, rimC, edge * 0.72);
  return vec4(col, a);
}`,
});
