import { defineShape } from '../core/define.ts';

// The powder surface and its pulses share the wall's own -1..1 frame so every layer stays registered when the wall
// is resized. `pass` selects the opaque powder body or the luminous wave crests riding on its surface.
export const powderWall = defineShape({
  name: 'powder-wave-wall',
  about: 'A ragged wall of grainy powder with concentric ripple crests travelling out from its middle.',
  params: { pass: 0, grain: 46, waves: 4, swell: 1, cycles: 2, seed: 0, warp: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  vec2 pt = vec2(uv.x * ASPECT, uv.y);
  float seed = p_seed;
  float ph = tau * p_cycles * U;
  float r = length(pt * vec2(0.82, 0.96));
  float wob = vnoise(pt * 2.15 + vec2(seed, seed * 0.7));
  float phase = r * p_waves * 2.3 - ph + p_warp * (wob - 0.5) * 3.0 + 0.4 * sin(pt.x * 2.7 + seed);
  float wave = cos(phase);
  float crest = pow(max(0.0, 0.5 + 0.5 * wave), 2.4);
  float billow = vnoise(pt * 1.7 + vec2(seed * 3.1, seed * 1.7));
  float clump = vnoise(pt * 4.6 - vec2(seed * 1.3, seed * 2.9));
  // Ragged rounded rectangle of powder, breathing slightly with the ripple.
  vec2 e = abs(uv) - vec2(0.87, 0.83);
  float dEdge = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.04;
  float rag = vnoise(pt * 3.1 + vec2(seed * 2.3, 1.7)) - 0.5;
  float rough = vnoise(pt * 9.0 + vec2(seed * 1.9, 4.3)) - 0.5;
  dEdge += rag * (0.09 + 0.035 * p_swell) + rough * 0.022 + (crest - 0.5) * 0.03 * p_swell;
  float cover = fillw(dEdge, 0.35);
  // Powder grains on a jittered lattice.
  float grid = max(8.0, p_grain);
  vec2 cell = pt * grid;
  vec2 loc = fract(cell) - 0.5;
  float h = hash21(floor(cell) + vec2(seed * 7.0, seed * 3.0) + 0.5);
  float speck = fillw(length(loc) - (0.14 + 0.2 * h), 0.05) * step(0.5, h);
  float tone = clamp(0.44 * billow + 0.36 * clump + 0.32 * h, 0.0, 1.0);
  if (p_pass < 0.5) {
    float t = smoothstep(0.14, 0.86, tone);
    vec3 body = mix(c1, c0, 0.3 + 0.7 * t);
    body = mix(body, c2, crest * clamp(0.12 + 0.3 * p_swell, 0.0, 0.66));
    body = mix(body, mix(c0, c2, 0.5), speck * 0.72);
    body *= (0.64 + 0.26 * billow + 0.1 * clump) * (0.72 + 0.4 * h);
    float a = cover * (EDGE > 0.2 ? 0.7 + 0.26 * clump : 1.0);
    return vec4(inked(body, dEdge * 1.6), a);
  }
  // Second pass: the bright pulse crests, breaking apart into powder grains.
  float cut = clamp(0.5 * clump + 0.5 * h, 0.0, 1.0);
  float bandD = (0.46 - crest) * 5.6 + 0.2 * (clump - 0.5);
  float crisp = fillw(bandD + 0.9 * (0.55 - cut), 0.18) * cover;
  float soft = smoothstep(0.42, 0.9, crest + 0.14 * (clump - 0.5)) * smoothstep(0.18, 0.6, cut) * cover;
  float aa = EDGE > 0.2 ? soft : crisp;
  vec3 tint = mix(c0, c1, clamp(0.35 + 0.35 * (1.0 - clump), 0.0, 1.0));
  tint = mix(tint, c2, smoothstep(0.62, 0.98, crest) * 0.85);
  tint *= 0.76 + 0.32 * crest;
  return vec4(tint, aa * clamp(0.28 + 0.5 * p_swell, 0.0, 0.85));
}`,
});

// Rounded-square shock fronts of loose powder spreading out past the wall edges. Each front is born small in the
// middle of its quad, widens as it travels, breaks into dust-coloured arcs and vanishes before it can seam.
export const powderPulse = defineShape({
  name: 'powder-wave-pulse',
  about: 'Rounded-square shock fronts of loose powder spreading outward from a wall.',
  params: { pulses: 2, cycles: 2, thin: 0.105, seed: 0, grain: 32 },
  thin: 'thin',
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  vec2 q = abs(uv);
  float r = pow(pow(q.x, 3.0) + pow(q.y, 3.0), 1.0 / 3.0);
  float ang = atan(uv.y, uv.x) / tau;
  float n = clamp(floor(p_pulses + 0.5), 1.0, 4.0);
  float best = 0.0;
  float bestD = 1.0;
  float heat = 0.0;
  float inner = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n) {
      float f = fract(p_cycles * U + fi / n);
      float fadeGeo = smoothstep(0.0, 0.14, f) * (1.0 - smoothstep(0.74, 1.0, f));
      float rr = mix(0.24, 0.96, f);
      rr += 0.045 * (vnoise(uv * vec2(ASPECT, 1.0) * 2.1 + vec2(p_seed + fi * 4.3, p_seed * 0.6)) - 0.5);
      float width = max(p_thin * fadeGeo * (1.0 - 0.3 * f), PIXEL * 0.78 + 0.002);
      float d = abs(r - rr) - width;
      float h = hash21(floor(uv * p_grain) + vec2(p_seed, fi * 7.0));
      float holes = (h - 0.62) * width * 1.25;
      float body = fillw(d + holes, 0.18);
      float seg = abs(fract(ang * 9.0 + fi * 0.37 + p_seed * 0.13) - 0.5) * 2.0;
      float arc = EDGE > 0.2 ? smoothstep(0.0, 0.2, fadeGeo - seg) : step(seg, fadeGeo);
      float a = body * arc * (EDGE > 0.2 ? (0.52 + 0.48 * h) * fadeGeo : 1.0);
      float core = pow(1.0 - clamp(abs(r - rr) / max(width, 1e-4), 0.0, 1.0), 2.0);
      if (a > best) { best = a; bestD = d + holes; heat = core; inner = f; }
    }
  }
  vec3 tint = mix(c0, c1, clamp(0.32 + 0.42 * inner, 0.0, 1.0));
  tint = mix(tint, c2, heat * 0.45);
  tint *= 0.8 + 0.22 * heat;
  return vec4(inked(tint, bestD), best);
}`,
});
