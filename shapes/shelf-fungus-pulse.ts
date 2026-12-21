import { defineShape } from '../core/define.ts';

// Three shapes for the shelf fungus colony: the trunk it grows on, the fan-shaped bracket fungus itself, and the
// bright pulse of light that swells outward through the fan. The fan and the pulse share the same root and rim
// geometry, so the light band stays inside the fungus silhouette as it travels from root to scalloped outer edge.

export const shelfBark = defineShape({
  name: 'shelf-fungus-bark',
  about: 'A weathered strip of tree bark with long vertical flutes, dark furrows and pale lichen patches.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float flatM = step(EDGE, 0.2);
  float x = uv.x + 0.055 * sin(uv.y * 3.4 + p_phase) + 0.02 * sin(uv.y * 8.1 - p_phase * 1.3);
  float halfW = 0.66 - 0.10 * uv.y * uv.y + 0.035 * sin(uv.y * 9.0 + p_phase * 2.0);
  float d = max(abs(x) - halfW, abs(uv.y) - 0.94);
  float flutes = 0.5 + 0.5 * sin(x * 15.0 + 1.1 * sin(uv.y * 4.2 + p_phase) + 1.6 * vnoise(vec2(x * 2.5, uv.y * 2.0)));
  float rough = vnoise(vec2(x * 9.0, uv.y * 4.0) + p_phase * 3.0);
  float mixT = 0.25 + 0.55 * flutes;
  mixT = mix(mixT, floor(mixT * 3.0 + 0.5) / 3.0, flatM);
  vec3 body = mix(c0, c1, mixT);
  body *= 0.54 + 0.32 * flutes + 0.10 * rough;
  body *= 1.0 - 0.30 * smoothstep(0.25, 0.95, abs(uv.x));
  float lich = smoothstep(0.58, 0.74, vnoise(vec2(x * 3.2, uv.y * 2.6) + p_phase));
  lich *= smoothstep(0.24, 0.58, vnoise(vec2(x * 7.5, uv.y * 6.0) - p_phase));
  lich = mix(lich, step(0.5, lich), flatM);
  body = mix(body, c2, 0.68 * lich);
  return vec4(inked(body, d), fillw(d, 0.42));
}`,
});

export const shelfFan = defineShape({
  name: 'shelf-fungus-fan',
  about: 'A fan-shaped bracket fungus with concentric growth zones, radial ribs, a fresh rim band and a pulse ring swelling through it.',
  params: { open: 0.56, phase: 0, pulse: 1.5, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float flatM = step(EDGE, 0.2);
  vec2 root = vec2(-0.80, 0.0);
  vec2 v = uv - root;
  float rn = length(v) / 1.55;
  float ang = atan(v.y, v.x + 1e-5);
  float aMax = clamp(p_open, 0.3, 0.6);
  float edge = 0.92 + 0.05 * sin(7.0 * ang + p_phase) + 0.025 * sin(13.0 * ang - p_phase);
  float d = max((rn - edge) * 1.55, (abs(ang) - aMax) * rn * 1.55);
  float z = clamp(rn / max(edge, 0.05), 0.0, 1.15);
  // Broad concentric growth zones, warped gently along the rim, with fine radial ripples.
  float warp = 1.4 * sin(ang * 4.0 + p_phase) + 0.6 * sin(ang * 9.0 - p_phase * 1.7);
  float zone = 0.5 + 0.5 * cos(z * 14.0 + warp + 1.5 * p_phase);
  float grain = 0.5 + 0.5 * sin(z * 43.0 + warp * 2.0 + p_phase);
  float rib = 0.5 + 0.5 * sin(ang * 19.0 + z * 5.0 + p_phase * 2.0);
  rib = mix(rib, step(0.47, rib), flatM);
  float mixT = 0.22 + 0.68 * zone;
  mixT = mix(mixT, floor(mixT * 3.0 + 0.5) / 3.0, flatM);
  vec3 top = mix(c1, c0, mixT);
  top *= 0.66 + 0.34 * rib;
  top *= 0.86 + 0.14 * grain;
  top = mix(top * 0.60, top, smoothstep(0.0, 0.30, z));
  // Fresh growing band along the scalloped outer rim in the accent colour.
  float rimStart = 0.79 + 0.05 * sin(ang * 8.0 + p_phase * 2.0);
  float rim = smoothstep(rimStart - 0.05, rimStart + 0.02, z);
  rim = mix(rim, step(0.5, rim), flatM);
  vec3 col = mix(top, c2, 0.85 * rim);
  // A fine accent growth line between two of the zones.
  float lineW = stroke(z - 0.56, 0.016);
  col = mix(col, c2, 0.6 * lineW * smoothstep(0.25, 0.75, zone));
  // The pulse: a luminous ring swelling outward across the growth zones.
  float wBand = 0.09 + 0.07 * p_glow;
  float band = 1.0 - smoothstep(0.0, wBand, abs(z - p_pulse));
  band = mix(band, step(0.4, band), flatM);
  vec3 lit = mix(mix(c0, c2, 0.55), c2, flatM);
  col = mix(col, lit, 0.64 * band);
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

export const shelfPulse = defineShape({
  name: 'shelf-fungus-pulse',
  about: 'A hot bright band with a fading wake sweeping outward through a bracket fungus fan, with a soft halo in soft styles.',
  params: { open: 0.56, phase: 0, pos: 0.5, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float flatM = step(EDGE, 0.2);
  vec2 root = vec2(-0.80, 0.0);
  vec2 v = uv - root;
  float rn = length(v) / 1.55;
  float ang = atan(v.y, v.x + 1e-5);
  float aMax = clamp(p_open, 0.3, 0.6);
  float edge = 0.92 + 0.05 * sin(7.0 * ang + p_phase) + 0.025 * sin(13.0 * ang - p_phase);
  float dBody = max((rn - edge) * 1.55, (abs(ang) - aMax) * rn * 1.55);
  float z = clamp(rn / max(edge, 0.05), 0.0, 1.15);
  float wLead = 0.05 + 0.03 * p_glow;
  float wTrail = 0.11 + 0.05 * p_glow;
  float lead = max(dBody, abs(z - p_pos) - wLead);
  float trail = max(dBody, abs(z - (p_pos - 0.16)) - wTrail);
  float aLead = fillw(lead, 0.30);
  float aTrail = fillw(trail, 0.42);
  float hot = 1.0 - smoothstep(0.0, wLead, abs(z - p_pos));
  float rib = 0.5 + 0.5 * sin(ang * 19.0 + p_phase * 2.0);
  rib = mix(rib, step(0.45, rib), flatM);
  vec3 col = c2;
  col = mix(col, c1, aTrail);
  col = mix(col, mix(c1, c0, 0.88 * hot * hot * hot), aLead);
  col *= 0.88 + 0.20 * rib;
  // Soft halo, only where the style draws soft light, and only while the pulse is still within the fan.
  float live = 1.0 - smoothstep(0.98, 1.28, p_pos);
  float border = 1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y)));
  float hd = max(min(lead, trail), 0.0);
  float rad = 0.26 + 0.10 * p_glow;
  float glowA = EDGE * (0.22 + 0.12 * p_glow) * live * border * halo(hd, rad);
  float cover = max(aLead, aTrail);
  vec3 haloCol = mix(c1, c0, 0.35);
  vec3 outCol = mix(haloCol, col, clamp(cover, 0.0, 1.0));
  return vec4(outCol, max(cover, glowA));
}`,
});
