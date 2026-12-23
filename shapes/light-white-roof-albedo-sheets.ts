// Shapes for light.white-roof-albedo-sheets: heavy supply roll, unspooling reflective membrane sheet, and diagonal albedo glare sweep.
import { defineShape } from '../core/define.ts';

/** Heavy cylindrical roll of reflective membrane at the roof edge that spins and thins as it unspools. */
export const membraneRoll = defineShape({
  name: 'membrane-roll',
  about: 'A cylindrical roll of reflective membrane with scrolling wrap bands that thins as it unspools.',
  params: { thick: 0.34, len: 0.72, spin: 0, sheen: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rx = max(0.001, p_thick);
  float hy = max(0.001, p_len);
  float on = smoothstep(0.015, 0.05, rx) * smoothstep(0.02, 0.08, hy);
  vec2 q = abs(uv) - vec2(max(0.0, rx - 0.06), max(0.0, hy - 0.06));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
  float nx = clamp(uv.x / max(rx, 0.02), -1.0, 1.0);
  float cyl = sqrt(max(0.0, 1.0 - nx * nx * 0.84));
  // Crisp scrolling wrap lines across the turning cylinder.
  float bandPhase = fract(nx * 1.6 - p_spin + PLAY * 0.5);
  float seam = (1.0 - smoothstep(0.0, 0.11, abs(bandPhase - 0.5))) * 0.52;
  float hi = (1.0 - smoothstep(0.0, 0.42, abs(nx + 0.28))) * p_sheen;
  float endCap = smoothstep(hy - 0.14, hy - 0.03, abs(uv.y));
  vec3 base = mix(c1, c0, 0.12 + 0.82 * smoothstep(-0.25, 0.65, -nx) * cyl);
  base = mix(base, c1, clamp(seam * 1.15 + endCap * 0.75, 0.0, 1.0));
  vec3 col = mix(base, c2, hi * 0.72 * (1.0 - endCap * 0.7));
  float edgeMask = (1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y))));
  float a = on * edgeMask * max(fill(d), EDGE * 0.32 * halo(max(d, 0.0), 0.1));
  return vec4(inked(col, d), a);
}`,
});

/** Unrolling albedo membrane sheet with drag ripples, welded seams, leading curl bar and snap sheen. */
export const albedoSheet = defineShape({
  name: 'albedo-sheet',
  about: 'A flat reflective membrane unrolling along +x with drag ripples, welded seams and a snap sheen.',
  params: { unroll: 0.8, width: 0.62, ripple: 0.4, snap: 0, sweep: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x0 = -0.8;
  float span = 1.6;
  float x1 = x0 + span * clamp(p_unroll, 0.0, 1.0);
  float hy = max(0.001, p_width * 0.74);
  float on = smoothstep(0.02, 0.07, p_unroll) * smoothstep(0.02, 0.07, hy);
  float midX = 0.5 * (x0 + x1);
  float halfX = max(0.001, 0.5 * (x1 - x0));
  float localX = clamp((uv.x - x0) / max(x1 - x0, 0.05), 0.0, 1.0);
  float wave = sin(localX * 14.0 - p_unroll * 12.0 + PLAY * 6.2831853) * p_ripple * 0.048 * smoothstep(0.0, 0.25, localX);
  vec2 p = vec2(uv.x - midX, uv.y - wave);
  vec2 b = vec2(max(0.0, halfX - 0.03), max(0.0, hy - 0.03));
  vec2 q = abs(p) - b;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.03;

  // Welded membrane border hem and architectural panel seam lines.
  float hem = smoothstep(-0.17, -0.045, d);
  float ribY = (1.0 - smoothstep(0.012, 0.055, abs(abs(p.y) - hy * 0.46)));
  float ribX = (1.0 - smoothstep(0.014, 0.065, abs(fract(localX * 3.0) - 0.5) * (x1 - x0)));
  float seams = max(hem * 0.92, max(ribY * 0.65, ribX * 0.5));

  // Subtle architectural shade gradient across the membrane width + drag ripple shading troughs.
  float shadeY = (1.0 - smoothstep(-0.95, 0.35, p.y / max(hy, 0.05))) * 0.45;
  float crease = (0.5 + 0.5 * sin(localX * 18.0 - p_unroll * 15.0 + PLAY * 6.2831853)) * p_ripple;

  // Bright leading-edge curl bar pulled across the roof gravel.
  float lead = (1.0 - smoothstep(0.0, 0.11, abs(uv.x - x1))) * (1.0 - p_snap * 0.4);

  // Diagonal reflective albedo sheen gliding across the flattened sheet.
  float diag = (uv.x - x0) / span + uv.y * 0.32;
  float sheenBand = (1.0 - smoothstep(0.0, 0.26, abs(diag - p_sweep))) * (0.45 + 0.55 * p_snap);

  vec3 surface = mix(c0, c1, clamp(seams * 0.85 + shadeY + crease * 0.38, 0.0, 1.0));
  vec3 col = mix(surface, c2, clamp(lead * 0.78 + sheenBand * 0.88 + p_snap * hem * 0.58, 0.0, 1.0));

  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  float a = on * edgeMask * max(fill(d), EDGE * (0.28 + 0.32 * p_snap) * halo(max(d, 0.0), 0.1));
  return vec4(inked(col, d), a);
}`,
});

/** Lifting diagonal albedo glare veil: slanted shafts of reflected noon light rising off the flattened roof sheet. */
export const albedoGlare = defineShape({
  name: 'albedo-glare',
  about: 'A slanted luminous veil of three reflected glare bars sweeping across and lifting off a bright membrane.',
  params: { sweep: 0.5, width: 0.24, height: 0.68, intensity: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float on = smoothstep(0.01, 0.04, p_width) * smoothstep(0.02, 0.08, p_intensity);
  float cx = mix(-0.52, 0.52, clamp(p_sweep, 0.0, 1.0));
  vec2 q = uv - vec2(cx, 0.0);
  // Slanted upward-right shafts of bounced roof glare.
  float slant = q.x - q.y * 0.48;
  float dMain = max(abs(slant) - p_width * 0.45, abs(q.y) - p_height * 0.5);
  float dTrail = max(abs(slant + p_width * 0.98) - p_width * 0.22, abs(q.y + 0.05) - p_height * 0.42);
  float dLead = max(abs(slant - p_width * 0.88) - p_width * 0.14, abs(q.y - 0.05) - p_height * 0.36);
  float d = min(dMain, min(dTrail, dLead));
  float vFade = smoothstep(p_height * 0.54, p_height * 0.18, abs(q.y));
  float edgeMask = (1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y))));
  float body = fill(d) * vFade;
  float glowA = EDGE * 0.58 * halo(max(d, 0.0), 0.14) * edgeMask;
  float a = on * edgeMask * max(body, glowA) * clamp(p_intensity, 0.0, 1.0);
  float coreT = smoothstep(p_width * 0.45, 0.0, abs(slant));
  vec3 col = mix(c2, mix(c1, c0, coreT), smoothstep(0.0, 0.65, coreT + 0.28));
  float inkD = d * max(1.0, 0.14 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
