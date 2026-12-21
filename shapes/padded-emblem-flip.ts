import { defineShape } from '../core/define.ts';

// Project the soft shell and its sewn-on face separately. At a quarter turn the
// embroidery disappears behind the welt, but the stuffing still has thickness.
export const paddedPatch = defineShape({
  name: 'padded-patch',
  about: 'A scalloped, stuffed patch with a quilted reverse, raised star and moving satin reflection.',
  params: { side: 1, depth: 0.24, stitches: 28, crest: 0.43, band: 0.14, sweep: -2, layer: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float face = abs(p_side);
  float turn = sqrt(max(0.0, 1.0 - face * face));
  float bulge = turn * p_depth;
  float span = length(vec2(face, bulge));
  vec2 shell = vec2(uv.x / span, uv.y);
  float a = atan(shell.y, shell.x + 0.00001);
  float tuck = cos(10.0 * a + p_phase);
  float r = length(shell) + 0.035 * tuck * smoothstep(0.39, 0.78, length(shell));
  float d = (r - 0.80) * span;
  float key = clamp(0.58 + shell.y * 0.56 - shell.x * 0.38, 0.0, 1.0);
  float rim = smoothstep(0.67, 0.76, r);
  float piping = stroke(r - 0.735, 0.075);
  float lip = stroke(r - 0.755, 0.021);
  float seam = stroke(r - 0.645, 0.045);
  float thread = stroke(r - 0.643, 0.024) * smoothstep(-0.05, 0.3, cos(a * p_stitches + p_phase));
  vec3 dye = mix(c1, c0, key * 0.8 + 0.1);
  float roll = smoothstep(0.48, 0.65, r);
  vec3 cloth = dye * (1.0 - 0.42 * roll + 0.09 * tuck * roll);
  if (p_side < 0.0) {
    vec2 weave = (shell.xy + vec2(shell.y, -shell.x)) * 9.5;
    vec2 quilt = abs(sin(weave));
    float loft = pow(max(0.0, quilt.x * quilt.y), 0.45);
    cloth = mix(c1, c0, loft * 0.54 + key * 0.22) * (0.62 + 0.36 * loft);
    cloth = mix(cloth, c2, fillw(length(quilt) - 0.24, 0.1) * 0.85);
  }
  cloth = mix(cloth, c1 * (0.42 + 0.36 * key), rim);
  cloth = mix(cloth, mix(c1, c2, key) * (0.75 + 0.25 * key), piping);
  cloth = mix(cloth, c2, lip * key);
  cloth = mix(cloth, c1 * 0.42, seam);
  cloth = mix(cloth, c2, thread);
  float flank = smoothstep(0.0, 0.35, turn) * (1.0 - smoothstep(0.0, 0.85, face));
  float welt = shell.x + sign(p_side) * face * 1.6;
  vec3 gusset = mix(c1, c0, smoothstep(-0.68, 0.58, shell.x)) * (0.54 + key * 0.52);
  gusset = mix(gusset, c2, stroke(welt, 0.064) * 0.86);
  cloth = mix(cloth, gusset, flank);
  if (p_layer < 0.5) return vec4(inked(cloth, d), fillw(d, 0.32));

  vec2 q = vec2((uv.x - bulge * 0.32) / max(0.045, face), uv.y);
  float facing = smoothstep(0.05, 0.28, p_side);
  if (p_layer < 1.5) {
    // Fold each half point onto one rounded seam from tip to notch.
    float theta = abs(mod(atan(q.x, q.y + 0.00001) + 0.628319, 1.256637) - 0.628319);
    vec2 v = vec2(sin(theta), cos(theta)) * length(q) / p_crest;
    vec2 edge = vec2(0.29, -0.48);
    vec2 rel = v - vec2(0.0, 0.89);
    vec2 n = rel - edge * clamp(dot(rel, edge) / dot(edge, edge), 0.0, 1.0);
    float sd = (length(n) * sign(dot(rel, vec2(0.48, 0.29))) - 0.085) * p_crest;
    float bevel = smoothstep(-0.095, -0.008, sd);
    float lightDir = clamp(0.52 + (q.y - q.x) / p_crest * 0.65, 0.0, 1.0);
    vec3 satin = mix(c0, c2, lightDir * 0.68) * (1.0 - 0.28 * bevel);
    satin = mix(satin, c1 * 0.48, smoothstep(-0.018, 0.008, sd));
    satin = mix(satin, c2, stroke(sd + 0.045, 0.024) * lightDir);
    return vec4(satin, fillw((sd - 0.022) * face, 0.18) * facing);
  }
  float across = q.x - 0.39 * q.y + 0.18 * dot(q,q) - p_sweep;
  float gleam = 1.0 - smoothstep(0.08, 1.0, abs(across) / p_band);
  float echo = stroke(across + p_band * 1.35, p_band * 0.28);
  float mask = fillw(d + 0.018, 0.15) * smoothstep(0.67, 0.94, p_side) * (1.0 - smoothstep(1.08, 1.24, abs(p_sweep)));
  return vec4(mix(c1, c0, gleam), mask * max(gleam, echo * 0.65));
}`,
});

export const patchGlint = defineShape({
  name: 'patch-glint',
  about: 'A four-point thread glint with long curved tips.',
  params: { pinch: 0.27 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.22, 1.0);
  float d = (q.x * q.y + p_pinch * (q.x + q.y - 0.86)) / (length(q) + p_pinch);
  return vec4(mix(c0, c1, smoothstep(0.0, 0.62, length(q))), fillw(d, 0.26));
}`,
});
