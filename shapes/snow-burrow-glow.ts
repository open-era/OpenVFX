import { defineShape } from '../core/define.ts';

// All three shapes draw in normalized quad coordinates q = vec2(uv.x * ASPECT, uv.y): the same shape at any quad
// size, so it scales cleanly with a layer's size curve and the theme's fade shrinking. Lengths are in units of the
// quad's half-height; the effect divides the glow's inputs by that half-height when it builds the layer.

const RIDGE = `
float ridgeHeap(float x, float span, float phase, float lump) {
  float xn = clamp(x / max(span, 0.05), -1.3, 1.3);
  float t = max(1.0 - xn * xn, 0.0);
  float heap = 0.42 + 0.50 * t;
  heap += 0.055 * lump * (sin(x * 3.4 + phase) + 0.55 * sin(x * 6.1 - phase * 1.7));
  heap *= 1.0 - smoothstep(0.80, 1.0, abs(xn));
  return max(heap, 0.0);
}
`;

/** A long low snow ridge with a wavy crest: lit snow on top, a shaded lower flank and a crisp crest highlight. */
export const snowRidge = defineShape({
  name: 'snow-ridge',
  about: 'A low snow ridge running across the frame with a wavy crest, lit snow on top and shaded flanks.',
  params: { span: 2.15, phase: 0.5, height: 1, lump: 1 },
  glsl: `${RIDGE}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float yb = -0.50;
  float k = clamp(p_height, 0.0, 1.3);
  float top = yb + ridgeHeap(q.x, p_span, p_phase, p_lump) * k;
  float hR = ridgeHeap(q.x + 0.06, p_span, p_phase, p_lump) * k;
  float hL = ridgeHeap(q.x - 0.06, p_span, p_phase, p_lump) * k;
  float slope = (hR - hL) / 0.12;
  float inv = 1.0 / sqrt(1.0 + slope * slope);
  float d = max((q.y - top) * inv, yb - q.y);
  float bh = max(top - q.y, 0.0);
  float facing = slope * inv;
  vec3 col;
  if (EDGE <= 0.2) {
    float s = bh + 0.10 * facing;
    col = c1;
    if (s < 0.36) col = c0;
    if (s < 0.11) col = c2;
    if (s > 0.36 && s < 0.43) {
      float rip = sin(q.x * 6.2 + p_phase * 2.0 + bh * 5.0);
      if (rip > 0.3) col = c0;
    }
  } else {
    float s = bh + 0.10 * facing;
    col = mix(c1, c0, 1.0 - smoothstep(0.18, 0.42, s));
    col = mix(col, c2, 1.0 - smoothstep(0.03, 0.16, s));
    float grain = clamp(0.5 + 0.5 * (vnoise(vec2(q.x * 4.2 + p_phase * 3.0, bh * 3.5 + 1.3)) - 0.5), 0.0, 1.0);
    col = mix(col, c0, 0.14 * EDGE * grain);
    float shadeSide = 1.0 - smoothstep(-0.4, 0.1, facing);
    col = mix(col, c1, 0.22 * shadeSide * smoothstep(0.12, 0.4, s));
  }
  return vec4(inked(col, d), fill(d));
}`,
});

/** A breathing pool of light around one or more burrow entrances: solid stepped pools in flat themes, soft glow in soft ones. */
export const burrowGlow = defineShape({
  name: 'burrow-glow',
  about: 'A breathing radial pool of cool light around one or more burrow entrances, from a hot core to a wide spill.',
  params: { count: 3, spanX: 1.55, cy: -0.16, radius: 0.9, core: 0.3, power: 2.1, strength: 1, phase: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = clamp(p_count, 1.0, 5.0);
  float best = 1.0e3;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      float x0 = 0.0;
      if (n > 1.0) x0 = p_spanX * (2.0 * fi / (n - 1.0) - 1.0);
      x0 += (hash21(vec2(fi + 1.0, p_phase * 17.0)) - 0.5) * 0.05 * p_spanX;
      float r = length(q - vec2(x0, p_cy)) / max(p_radius, 0.001);
      best = min(best, r);
    }
  }
  float r = best;
  float core = clamp(p_core, 0.05, 0.9);
  if (EDGE <= 0.2) {
    vec3 col = c0;
    if (r < 0.74) col = c1;
    if (r < core) col = c2;
    float d = (r - 0.985) * max(p_radius, 0.001);
    return vec4(inked(col, d), fill(d));
  }
  float x = clamp(1.0 - r / 0.985, 0.0, 1.0);
  float a = pow(x, max(p_power, 0.3)) * clamp(p_strength, 0.0, 1.0);
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.34, 0.84, r));
  col = mix(col, c2, 1.0 - smoothstep(core * 0.5, core + 0.22, r));
  return vec4(col, a);
}`,
});

/** One or more snow-rimmed burrow openings with piled rims, deep hollow interiors and twinkling rim glints. */
export const burrowMouths = defineShape({
  name: 'burrow-mouths',
  about: 'One or more snow-rimmed burrow entrances: crisp snow rims with bright glints around deep dark hollows.',
  params: { count: 3, spanX: 1.55, cy: -0.16, size: 0.36, rim: 1, open: 1, sparkle: 0.8, phase: 0.5, shrink: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = clamp(p_count, 1.0, 5.0);
  float bestD = 1.0e3;
  float bestRim = 1.0e3;
  vec3 rimOut = vec3(0.0);
  vec3 holeOut = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < n) {
      float x0 = 0.0;
      if (n > 1.0) x0 = p_spanX * (2.0 * fi / (n - 1.0) - 1.0);
      x0 += (hash21(vec2(fi + 1.0, p_phase * 17.0)) - 0.5) * 0.05 * p_spanX;
      float wsc = max(p_size * p_shrink, 0.012);
      vec2 l = (q - vec2(x0, p_cy)) / wsc;
      float ph = p_phase + fi * 0.37;
      float ang = atan(l.y - 0.02, l.x);
      float lump = 0.045 * sin(ang * 3.0 + ph * 6.2832) + 0.028 * sin(ang * 5.0 - ph * 4.0);
      float outerR = clamp(0.50 + 0.46 * p_rim + lump, 0.52, 0.98);
      float eo = length(vec2(l.x, (l.y - 0.02) / 0.74));
      float dOutL = (eo - outerR) * 0.80;
      float dOutW = dOutL * wsc;
      if (dOutW < bestD) {
        bestD = dOutW;
        float holeR = 0.46 * clamp(p_open, 0.2, 1.4);
        float eh = length(vec2(l.x / 0.92, (l.y + 0.02) / 0.78));
        float dHoleL = (eh - holeR) * 0.78;
        bestRim = max(dOutL, -dHoleL) * wsc;
        float t = clamp((outerR - eo) / max(outerR - holeR, 0.08), 0.0, 1.0);
        float ny = (l.y - 0.02) / max(outerR * 0.80, 0.1);
        float up = clamp(0.5 + 0.62 * ny, 0.0, 1.0);
        float grain = vnoise(vec2(l.x * 3.2 + ph * 5.0, l.y * 3.2 - ph * 3.0)) - 0.5;
        float glint = p_sparkle * (pow(max(0.0, cos(ang * 2.0 + ph * 6.2832 + U * 12.566)), 20.0)
          + 0.7 * pow(max(0.0, cos(ang * 3.0 - ph * 9.0 - U * 18.85)), 26.0));
        glint *= (1.0 - smoothstep(0.80, 0.96, t)) * smoothstep(0.18, 0.42, t);
        vec3 rimCol;
        float litv = up + 0.14 * (1.0 - t);
        if (EDGE <= 0.2) {
          rimCol = c1;
          if (litv > 0.34) rimCol = c0;
          if (litv > 0.64) rimCol = c2;
          if (t > 0.84 && up < 0.42) rimCol = c1;
          if (glint > 0.45) rimCol = c2;
        } else {
          rimCol = mix(c1, c0, smoothstep(0.28, 0.58, litv));
          rimCol = mix(rimCol, c2, smoothstep(0.52, 0.82, litv) * (0.55 + 0.45 * t));
          rimCol = mix(rimCol, c1, 0.35 * smoothstep(0.78, 0.98, t) * (1.0 - smoothstep(0.1, 0.55, up)));
          float g01 = clamp(0.5 + grain, 0.0, 1.0);
          rimCol = mix(rimCol, c0, 0.12 * EDGE * g01);
          rimCol = mix(rimCol, c2, clamp(glint, 0.0, 1.0) * 0.85);
        }
        float deep = smoothstep(-0.45, 0.55, (l.y + 0.02) / max(holeR * 0.78, 0.05));
        holeOut = mix(c1 * 0.14, c1 * 0.34, 1.0 - deep);
        rimOut = rimCol;
      }
    }
  }
  float dOutUv = bestD;
  float alpha = fill(dOutUv);
  if (alpha < 0.002) return vec4(0.0);
  float rimMask = fill(bestRim);
  vec3 col = mix(holeOut, rimOut, rimMask);
  return vec4(col, alpha);
}`,
});
