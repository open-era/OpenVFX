import { defineShape } from '../core/define.ts';

// Two translucent lobes pull apart along a jagged seam while the yolk glows inside.
export const roeSplit = defineShape({
  name: 'roe-split',
  about: 'A translucent salmon roe bead whose membrane tears along a ragged seam to bare a glossy yolk.',
  params: { open: 0, glint: 0, yolk: 0.72, seam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.02);
  float R = 0.80;
  float open = p_open;
  float shift = 0.11 * open;
  float g = 0.012 + 0.21 * open;
  // A ragged vertical seam where the membrane tears into two D-shaped lobes.
  float seamX = 0.055 * sin(p.y * 15.0 + 1.7 + p_seam)
    + 0.045 * vnoise(vec2(p.y * 6.5 + p_seam * 3.0, 3.1))
    + 0.025 * sin(p.y * 39.0 + 2.3 + p_seam * 2.0);
  vec2 pl = p + vec2(shift, 0.0);
  vec2 pr = p - vec2(shift, 0.0);
  float dl = max(length(pl) - R, p.x - seamX + g);
  float dr = max(length(pr) - R, seamX + g - p.x);
  float d = min(dl, dr);
  float ql = dl < dr ? 1.0 : 0.0;
  vec2 q = ql > 0.5 ? pl : pr;
  float r = length(q) / R;
  float sun = dot(q / R, vec2(-0.58, 0.81));
  // Translucent membrane: deep shaded body, warm lit belly, bright glassy rim.
  vec3 mem = mix(c1, c0, 0.16 + 0.84 * smoothstep(-0.85, 0.35, sun));
  mem = mix(mem, c2, 0.58 * smoothstep(0.55, 0.98, r));
  // Curved gleam and a small bead highlight on each lobe.
  float gleam = fillw(abs(r - 0.66) - 0.055, 0.1) * smoothstep(0.32, 0.78, sun + 0.12 * p_glint);
  float bead = fillw(length(q / R - vec2(-0.62, 0.30)) - 0.06, 0.11);
  mem = mix(mem, c2, 0.8 * max(gleam, bead));
  // Torn lip at the seam, paler and thicker along the cut.
  float lipL = stroke(p.x - seamX + g, 0.04) * fillw(length(pl) - R, 0.2);
  float lipR = stroke(seamX + g - p.x, 0.04) * fillw(length(pr) - R, 0.2);
  mem = mix(mem, c2, 0.72 * max(lipL, lipR));
  // Yolk glowing through the film and bulging into the gap.
  float yr = (0.24 + 0.34 * open) * p_yolk;
  vec2 yq = p - vec2(0.0, -0.02 - 0.05 * open);
  float dy = length(yq) - yr;
  float ysun = dot(yq / max(yr, 0.02), vec2(-0.5, 0.86));
  vec3 yolk = mix(c2, c0, 0.26 * smoothstep(-0.6, 0.7, ysun));
  yolk = mix(yolk, c1, 0.35 * (1.0 - smoothstep(-0.8, -0.1, ysun)));
  yolk = mix(yolk, c0, fillw(length(yq / max(yr, 0.02) - vec2(-0.34, 0.34)) - 0.24, 0.13) * 0.85);
  // Soft themes keep the film see-through but solid enough to read; flat themes draw a graded solid bead.
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float covM = fill(d);
  float covY = fill(dy);
  float film = 0.84 + 0.16 * smoothstep(0.45, 0.95, r);
  float alphaM = covM * mix(1.0, film, soft);
  vec3 memCol = mix(yolk, mem, mix(1.0, film * 0.9, soft));
  vec3 rgb = mix(memCol, yolk, covY * (1.0 - covM * mix(1.0, film * 0.72, soft)));
  float a = max(alphaM, covY * mix(1.0, 0.96, soft));
  return vec4(inked(rgb, min(d, dy) * 1.9), a);
}`,
});

// A wet glossy pool on the floor with a sheen streak, spill beads and a spreading ripple.
export const roeWet = defineShape({
  name: 'roe-wet',
  about: 'A glossy wet pool of roe juice on the floor with sheen streaks, spill beads and an expanding ripple.',
  params: { ripple: 0, sheen: 0.7, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float ang = atan(p.y, p.x + 0.00001);
  float wob = 1.0 + 0.13 * sin(ang * 3.0 + 1.4 + 0.6 * sin(ang * 5.0));
  float r = length(p * vec2(1.0, 1.32)) / wob;
  float edge = r - 0.84;
  vec3 wet = mix(c1, c0, 0.35 + 0.65 * smoothstep(0.08, 0.7, r));
  wet = mix(wet, c2, 0.38 * smoothstep(0.66, 0.96, r));
  wet = mix(wet, c2, 0.72 * stroke(edge, 0.09));
  // Sheen streaks across the film.
  float sheen = fillw(abs(p.y + 0.16 * sin(p.x * 4.2 + 1.1) - 0.16) - 0.05, 0.12) * (1.0 - smoothstep(0.24, 0.82, r)) * p_sheen;
  float thin = fillw(abs(p.y + 0.14 * sin(p.x * 3.4 - 0.6) + 0.34) - 0.028, 0.12) * (1.0 - smoothstep(0.3, 0.78, r)) * p_sheen;
  sheen = max(sheen, thin * 0.8);
  // Glossy beads of spilled juice resting in the pool.
  float bead = fillw(length(p - vec2(-0.36, 0.22)) - 0.085, 0.1);
  bead = max(bead, fillw(length(p - vec2(0.30, -0.16)) - 0.062, 0.1));
  bead = max(bead, fillw(length(p - vec2(0.06, 0.34)) - 0.04, 0.1));
  // Ripple ring spreading over the pool as the bead splits.
  float rr = 0.16 + 0.72 * p_ripple;
  float ring = stroke(r - rr, 0.05 + 0.14 * (1.0 - p_ripple));
  ring *= smoothstep(0.02, 0.2, p_ripple) * (1.0 - smoothstep(0.72, 1.0, p_ripple));
  wet = mix(wet, c2, 0.8 * max(sheen, bead));
  wet = mix(wet, c2, 0.85 * ring);
  // See-through film in soft themes; solid in flat themes so it never shows as a ghost.
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float cov = fill(edge);
  float filmA = mix(1.0, 0.74 + 0.26 * smoothstep(0.3, 0.95, r), soft);
  float a = max(cov * filmA, max(bead, ring) * 0.9);
  return vec4(inked(wet, edge * 1.6), a);
}`,
});
