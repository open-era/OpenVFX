import { defineShape } from '../core/define.ts';

// Shapes for two coloured powder mounds blending together: a side-view heap used as the 2D fallback of the 3D
// dome meshes, the marbled lobe that swells where the two mounds meet, and the blended pad lying on the ground.

export const moundSide = defineShape({
  name: 'two-mound-side',
  about: 'A lumpy rounded powder heap in side view, lit from the upper left: c0 on the lit face and c1 in the shade.',
  params: { phase: 0, lit: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float x = uv.x;
  float h = (uv.y + 1.0) * 0.5;
  float ph = p_phase * 6.2831853;
  float rr = pow(pow(abs(x), 2.5) + pow(max(h, 0.0), 2.5), 0.4);
  float lump = 0.045 * sin(x * 4.4 + ph) * (1.0 - h) + 0.026 * sin(x * 8.2 - ph * 1.7) * (1.0 - h * 0.6);
  // Close the foot just above the quad's bottom edge so the heap never touches it.
  float d = max(rr - 0.93 - lump, (-0.955 - uv.y) * 3.0);
  float light = clamp(0.62 - 0.5 * x + 0.42 * h, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.18, 0.78, light));
  float strat = 0.5 + 0.5 * sin((h * 3.1 + x * 1.1 + 0.18 * sin(x * 2.7 + ph)) * 6.2831853 + ph * 2.0);
  col *= (0.76 + 0.36 * light) * (0.89 + 0.16 * strat * p_lit);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.16, h)) * 0.3);
  return vec4(inked(col, d), fill(d));
}`,
});

export const moundBlend = defineShape({
  name: 'two-mound-blend',
  about: 'The blended seam between two powder mounds: a rounded lobe marbled from c0 on the left to c1 on the right with flowing ribbons of c2 inside the mixed middle.',
  params: { reach: 1, blend: 0.6, swirl: 1, phase: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  // Local mound coordinates: sx spans the base width, sy is 0 at the ground line and 1 near the crown.
  float sx = uv.x / 0.8333;
  float sy = (uv.y + 0.8824) / 1.5442;
  float h = clamp(sy, 0.0, 1.1);
  float ph = p_phase * 6.2831853;
  float reach = max(p_reach, 0.04);
  float rr = pow(pow(abs(sx) / reach, 2.4) + pow(max(sy, 0.0) / reach, 2.4), 0.4167);
  float bump = 0.03 * sin(sx * 5.2 + ph) + 0.022 * sin(sx * 9.1 - ph * 1.4);
  float d = (rr - 0.94 - bump * (1.0 - h)) * reach;
  // Keep the lobe off the quad border: trim cleanly just below the ground line.
  d = max(d, (-0.862 - uv.y) * 3.0);
  // Wavy boundary between the two colours; p_blend widens and folds the mingling.
  float wave = sin(h * 4.4 - ph * 2.0 + sx * 1.3) * 0.30 + sin(h * 2.2 + sx * 2.4 + ph) * 0.16;
  float n = vnoise(vec2(sx * (1.1 + p_swirl * 0.8) + ph, h * (1.5 + p_swirl * 0.7) - ph * 0.5)) - 0.5;
  float edge = sx / reach * 0.9 + wave * (0.2 + 0.4 * p_blend) + n * (0.22 + 0.85 * p_blend);
  float t = smoothstep(-0.62, 0.62, edge);
  vec3 col = mix(c0, c1, t);
  // Broad ribbons of the deeper second colour flowing through the mixed middle.
  float phase2 = (wave * 1.9 + n * 2.2 + h * 2.4 + sx * 1.4) * 2.0 + ph;
  float ribbon = smoothstep(0.5, 0.8, 0.5 + 0.5 * sin(phase2 * 6.2831853));
  float zone = 1.0 - smoothstep(0.45, 1.05, abs(edge));
  col = mix(col, c2, clamp(ribbon * zone * (0.45 + 0.4 * p_blend), 0.0, 0.9));
  // Shade the foot and lift the crown so the lobe sits into the heaps.
  float light = clamp(0.62 - 0.4 * sx + 0.25 * (h - 0.5), 0.0, 1.0);
  col *= 0.82 + 0.28 * light;
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.32, h)) * 0.4);
  return vec4(col, fill(d));
}`,
});

export const moundPad = defineShape({
  name: 'two-mound-pad',
  about: 'The coloured footprint spreading on the ground under two powder mounds: left lobe c0, right lobe c1, stirred where they overlap, with rippling bands of c2.',
  params: { sep: 0.45, rad: 0.45, flow: 0.6, ripple: 0.4, phase: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float rad = max(p_rad, 0.03);
  float sep = p_sep;
  // Spill the pad a little toward the viewer so its blended rim shows below the heaps.
  float dL = length(vec2((uv.x + sep) / rad, (uv.y + 0.12) / (rad * 1.15))) - 1.0;
  float dR = length(vec2((uv.x - sep) / rad, (uv.y + 0.12) / (rad * 1.15))) - 1.0;
  float k = 0.5;
  float h = clamp(0.5 + 0.5 * (dR - dL) / k, 0.0, 1.0);
  float d = mix(dR, dL, h) - k * h * (1.0 - h);
  // Which lobe a point belongs to; the wavy stirring only happens where they overlap.
  float wR = smoothstep(-0.12, 0.12, dL - dR);
  float overlap = (1.0 - smoothstep(-0.16, 0.06, max(dL, dR)));
  float n = vnoise(vec2(uv.x * 5.0 + ph, uv.y * 5.0 - ph * 0.6));
  float n2 = vnoise(vec2(uv.x * 9.0 - ph * 1.4, uv.y * 9.0 + ph));
  float wavy = 0.5 + 0.5 * sin((uv.x * 2.6 + n * 1.6 + n2 * 1.2) * 6.2831853 + ph);
  float blendT = clamp(wR + (n - 0.5) * (0.35 + 0.75 * p_flow), 0.0, 1.0);
  blendT = mix(blendT, wavy, overlap * (0.35 + 0.4 * p_flow));
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.85, blendT));
  float band = smoothstep(0.58, 0.86, 0.5 + 0.5 * sin((n * 1.4 + n2 * 1.2 + uv.x * 1.9) * 6.2831853 + ph));
  col = mix(col, c2, clamp(band * overlap * (0.45 + 0.35 * p_flow), 0.0, 0.85));
  float r = length(vec2(uv.x, (uv.y + 0.12) / 1.15));
  float ring = smoothstep(0.62, 0.93, 0.5 + 0.5 * sin(r * 14.0 - p_ripple * 8.0 + ph));
  col = mix(col, c2, ring * 0.34 * smoothstep(0.0, 0.2, -d));
  float rim = smoothstep(-0.2, -0.02, d);
  col = mix(col, c2, rim * 0.42);
  col *= 0.86 + 0.2 * smoothstep(-0.6, 0.1, -d);
  return vec4(col, fillw(d, 0.16));
}`,
});
