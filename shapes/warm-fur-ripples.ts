import { defineShape } from '../core/define.ts';

// One shared geometry for the pelt, the warm bands of light that ripple across it, the loose tufts standing off it,
// the glints on its fur tips and the spill of light on the floor below, so every ripple lines up with the strands it
// crosses. A crest sits where the wave phase is a whole turn: waves * (0.5 * uv.x + 0.5) - pace * U + D(uv.y) = k,
// with `pace` a whole number so the pattern closes over one period, and D the same bend the effect uses to place its
// spatial crest ribbons.
export const warmFurRipples = defineShape({
  name: 'warm-fur-ripples',
  about: 'A combed coat of fur with warm bands of light rippling across it: shaded pelt, lit strands, loose tufts, glints and a warm pool of spill on the floor.',
  params: {
    pass: 0, locks: 26, slant: 0.22, seed: 0, phase: 0, waves: 3, pace: 1,
    bend: 0.55, skew: 0.35, breadth: 0.42, haloW: 0.45, salt: 0, tips: 0.58,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Flat themes (toon, pixel and any solid style) get crisp edges and opaque paint, never a half-seen ghost.
  float softT = step(0.2, EDGE);

  // Pass 3: the warm spill of light lying on the floor beneath the coat.
  if (p_pass > 2.5 && p_pass < 3.5) {
    float r = length(uv);
    float pulse = 0.5 + 0.5 * sin(6.2831853 * U + p_phase);
    float fall = clamp(1.0 - r, 0.0, 1.0);
    if (softT > 0.5) {
      vec3 col = mix(c0, c1, pow(fall, 0.75));
      col = mix(col, c2, 0.28 * smoothstep(0.55, 1.0, fall));
      return vec4(col, pow(fall, 1.8) * (0.62 + 0.10 * pulse));
    }
    vec3 col = mix(c0, c1, fillw(r - (0.32 + 0.05 * pulse), 0.22));
    col = mix(col, c2, fillw(r - (0.15 + 0.04 * pulse), 0.18));
    return vec4(col, fillw(r - 0.58, 0.22));
  }

  // The coat silhouette: a rounded patch of pelt with a ragged, furry border.
  float rag = vnoise(vec2(uv.x * 5.2 + p_salt * 11.0, uv.y * 3.1 + p_phase));
  float rag2 = vnoise(vec2(uv.x * 15.0 - p_salt * 5.0, uv.y * 7.6));
  vec2 hb = abs(uv) - vec2(0.84, 0.80) + 0.32;
  float edge = length(max(hb, 0.0)) + min(max(hb.x, hb.y), 0.0) - 0.32;
  edge += 0.066 * (rag - 0.5) + 0.030 * (rag2 - 0.5);

  // Combed locks: wavy flow, each lock with its own bend, width, length and shade; neighbours share a clump.
  float flow = uv.x + p_slant * uv.y + 0.065 * sin(2.6 * uv.y + p_phase) + 0.025 * sin(5.9 * uv.y + p_seed * 6.0);
  float g = (flow * 0.5 + 0.5) * p_locks + p_seed * 3.0;
  float row = floor(g);
  float h0 = hash21(vec2(row, p_seed * 19.0 + 2.0));
  float hc = hash21(vec2(floor(row * 0.5), p_seed * 7.0 + 1.0));
  float h = mix(h0, hc, 0.32);
  float lane = fract(g) - 0.5 + 0.19 * sin(uv.y * 3.7 + h * 6.2831853 + p_seed * 5.0) * (0.35 + 0.65 * h)
             + 0.06 * sin(uv.y * 8.1 + uv.x * 5.5 + h * 11.0 + p_phase);
  float prof = 1.0 - smoothstep(0.06 + 0.15 * h, 0.42, abs(lane));
  float yEnd = -0.50 - 0.32 * h + 0.05 * sin(uv.x * 4.8 + p_phase);
  prof *= 0.10 + 0.90 * smoothstep(yEnd - 0.12, yEnd + 0.20, uv.y);
  float fine = 1.0 - smoothstep(0.008, 0.034, PIXEL);
  float fibre = sin(g * 39.0 + 3.0 * sin(uv.y * 4.8 + h * 6.3 + p_phase) + h * 27.0);
  float nap = 0.5 + 0.5 * fibre * fine;
  edge -= 0.075 * (1.0 - smoothstep(-0.78, -0.20, uv.y)) * prof * (0.35 + 0.65 * h);

  // The warm wave: crests where the phase is a whole turn, bent along the fur by D.
  float D = p_skew * uv.y * 0.5
          + p_bend * (0.42 * sin(uv.y * 3.3 + p_phase)
                    + 0.22 * sin(uv.y * 6.2 + p_phase * 2.1 + p_seed * 3.0));
  float cy = 6.2831853 * (p_waves * (uv.x * 0.5 + 0.5) - p_pace * U + D);
  float w = 0.5 + 0.5 * cos(cy);
  float cut = 1.0 - p_breadth;
  float crest = softT > 0.5 ? smoothstep(cut, cut + 0.24, w) : fillw(cut - w, 0.18);
  float glowW = softT > 0.5 ? smoothstep(cut - p_haloW, min(1.0, cut + 0.25), w) : 0.0;
  float body = smoothstep(0.12, 0.86, prof);
  float ridge = smoothstep(0.60, 1.0, prof) * (0.45 + 0.55 * nap);
  float lock = smoothstep(0.05, 0.86, prof);

  // Pass 4: loose outer tufts standing off the pelt, in front of it.
  if (p_pass > 3.5) {
    float flow2 = flow + 0.37;
    float g2 = (flow2 * 0.5 + 0.5) * p_locks * 0.5 + p_seed * 5.0 + 2.0;
    float row2 = floor(g2);
    float h2 = hash21(vec2(row2, p_seed * 23.0 + 7.0));
    float lane2 = fract(g2) - 0.5 + 0.16 * sin(uv.y * 5.4 + h2 * 6.2831853 + p_seed * 3.0);
    float prof2 = 1.0 - smoothstep(0.05 + 0.11 * h2, 0.32, abs(lane2));
    float yEnd2 = -0.06 - 0.62 * h2 + 0.06 * sin(uv.x * 5.2 + p_phase);
    prof2 *= smoothstep(yEnd2 - 0.14, yEnd2 + 0.18, uv.y);
    prof2 *= step(0.44, h2);
    float edgeT = edge + 0.03;
    float crestT = smoothstep(cut - 0.10, cut + 0.28, w);
    vec3 tcol = mix(c0 * 0.72, c1, 0.36 + 0.30 * lock + 0.12 * crestT);
    tcol = mix(tcol, c2, 0.14 + 0.26 * crestT + 0.12 * nap);
    float a;
    if (softT > 0.5) {
      a = prof2 * (0.44 + 0.36 * crestT) * (1.0 - smoothstep(-0.03, 0.012, edgeT));
      a *= 0.60 + 0.40 * nap;
    } else {
      a = fillw(0.14 - prof2, 0.2) * fillw(edgeT, 0.2);
    }
    return vec4(tcol, a);
  }

  if (p_pass < 0.5) {
    // Coat: shaded fur, only faintly warmed where a ripple crosses it.
    float ambient = 0.55 + 0.45 * smoothstep(-0.85, 0.85, uv.y);
    float clump = vnoise(vec2(uv.x * 2.4 + p_seed * 7.0, uv.y * 1.7 + p_phase));
    float shade = 0.14 + 0.46 * lock + 0.16 * (nap - 0.5) + 0.16 * ambient + 0.08 * (h - 0.5) + 0.10 * (clump - 0.5);
    shade += smoothstep(cut - 0.18, 0.95, w) * (0.05 + 0.08 * prof);
    vec3 base = mix(c0 * 0.55, c1, clamp(shade * 0.78, 0.0, 1.0));
    base = mix(base, c0 * 0.46, (1.0 - lock) * 0.28);
    base = mix(base, c2, 0.10 * smoothstep(0.68, 1.0, prof) * ambient * (0.4 + 0.6 * nap));
    return vec4(inked(base, edge), fillw(edge, 0.2));
  }

  if (p_pass < 1.5) {
    // Ripples: the warm bands of light crossing the coat, painted on the strands they light.
    vec3 lit = mix(c0 * 0.86, c1, 0.24 + 0.38 * crest + 0.20 * body);
    lit = mix(lit, c2, 0.34 * crest * ridge + 0.10 * crest * body);
    lit = mix(lit * 0.76, lit, 0.35 + 0.65 * prof);
    float a;
    if (softT > 0.5) {
      a = crest * (0.28 + 0.72 * body) + glowW * 0.20 * body;
      a *= 0.55 + 0.45 * ridge;
      a *= 1.0 - smoothstep(-0.020, 0.012, edge);
    } else {
      a = fillw(cut - w, 0.18) * fillw(0.10 - prof, 0.18) * fillw(edge, 0.22);
    }
    return vec4(lit, a);
  }

  // Glints: bright specks on fur tips that twinkle as a warm band passes.
  vec2 cell = uv / vec2(0.16, 0.14) + vec2(p_seed * 5.0, p_phase * 1.5);
  vec2 ci = floor(cell);
  vec2 cf = fract(cell) - 0.5;
  float gh = hash21(ci + vec2(p_seed * 29.0, 11.0));
  float gh2 = hash21(ci * 1.7 + vec2(7.0, p_seed * 13.0));
  vec2 jit = (vec2(gh2, fract(gh2 * 7.31)) - 0.5) * 0.55;
  float dist = length((cf - jit) * vec2(0.16, 0.14));
  float tw = 0.5 + 0.5 * sin(6.2831853 * U * 2.0 + gh * 23.0 + p_phase);
  float rad = max(0.030, PIXEL * 1.3);
  float cov = softT > 0.5 ? 1.0 - smoothstep(rad * 0.25, rad, dist) : fillw(dist - rad, 0.16);
  float on = softT > 0.5
    ? smoothstep(cut - 0.04, cut + 0.26, w) * smoothstep(0.18, 0.55, prof) * (0.42 + 0.58 * tw)
    : fillw(cut - w, 0.18) * step(0.10, prof) * step(0.45, tw);
  float spot = cov * step(p_tips, gh) * on * fillw(edge, 0.18);
  vec3 gc = mix(c1, c0, 0.35 + 0.65 * cov);
  return vec4(gc, spot);
}`,
});
