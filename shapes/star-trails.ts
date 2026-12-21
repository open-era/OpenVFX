import { defineShape } from '../core/define.ts';

// A sweeping field of concentric star-streak arcs. Each arc has a bright star head at its leading end and a tail
// that thins and fades behind it. Soft styles keep a faint glow around each streak; flat styles drop the glow and
// taper the streak's own width so nothing is left half see-through.
export const starTrailField = defineShape({
  name: 'star-trail-field',
  about: 'Concentric arcs of star streaks circling a centre, each with a bright star head.',
  params: { rings: 6, inner: 0.42, outer: 0.64, sweep: 1.8, width: 0.016, spin: 1, phase: 0, taper: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.000001) - p_spin * T + p_phase;
  float soft = smoothstep(0.20, 0.24, EDGE);
  float flatBoost = 1.0 + 0.55 * (1.0 - soft);
  vec3 prem = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_rings) {
      float h1 = hash21(vec2(fi * 7.31 + 1.7, PLAY * 43.1 + 0.7));
      float h2 = hash21(vec2(fi * 3.17 + 9.2, PLAY * 17.3 + 2.0));
      float h3 = hash21(vec2(fi * 5.53 + 4.1, PLAY * 29.7 + 3.0));
      float slot = (fi + 0.14 + 0.72 * h1) / max(p_rings, 1.0);
      float rr = mix(p_inner, p_outer, clamp(slot, 0.0, 1.0));
      float L = min(p_sweep * (0.76 + 0.48 * h3), 3.05);
      float a0 = h2 * 6.2831853;
      float rel = mod(ang - a0 + 3.14159265, 6.2831853) - 3.14159265;
      float s = clamp((rel + L) / max(L, 0.001), 0.0, 1.0);
      float inArc = step(rel, 0.0) * step(-L, rel);
      float fadeS = 0.1 + 0.9 * pow(max(s, 0.0001), p_taper);
      float w = p_width * (0.72 + 0.56 * h1) * flatBoost;
      float wl = mix(w * (0.55 + 0.45 * fadeS), w, soft);
      float dr = r - rr;
      float line = stroke(dr, wl) * mix(inArc * step(0.12, s), inArc * fadeS, soft);
      float glow = EDGE * 0.22 * fadeS * halo(max(abs(dr) - wl, 0.0), w * 1.5 + 0.008);
      vec2 hd = vec2(dr, rel * max(rr, 0.08));
      float hlen = length(hd);
      float dotR = w * mix(1.7, 1.9, soft);
      float headBody = fill(hlen - dotR);
      float headGlow = EDGE * 0.6 * halo(max(hlen - dotR, 0.0), dotR * 1.8);
      float head = max(headBody, headGlow);
      float level = mix(1.0, 0.72 + 0.28 * h3, soft);
      float cov = clamp(max(max(line, glow), head) * level, 0.0, 1.0);
      vec3 col = mix(c2, c1, smoothstep(0.16, 0.6, s));
      col = mix(col, c0, smoothstep(0.78, 0.97, s));
      col = mix(col, c0, clamp(headBody, 0.0, 1.0) * 0.9);
      prem = prem * (1.0 - cov) + col * cov;
      alpha = alpha * (1.0 - cov) + cov;
    }
  }
  return vec4(prem / max(alpha, 0.0001), clamp(alpha, 0.0, 1.0));
}`,
});

// The fixed north star: a round hot core, four long cardinal rays, four shorter diagonal rays and a soft corona.
export const northStar = defineShape({
  name: 'north-star',
  about: 'A fixed pole star with a hot core, four long rays, four short diagonal rays and a soft corona.',
  params: { core: 0.13, rays: 0.62, diag: 0.5, halo: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.000001);
  float longRay = pow(abs(cos(2.0 * a)), 12.0);
  float diagRay = pow(abs(cos(2.0 * a + 1.5707963)), 16.0);
  float reach = p_core + p_rays * max(longRay, p_diag * diagRay);
  float d = r - reach;
  float body = fill(d);
  float corona = EDGE * (0.85 * halo(max(r - p_core * 0.6, 0.0), p_halo) + 0.32 * halo(max(d, 0.0), 0.1));
  float coreMix = smoothstep(p_core * 1.25, p_core * 0.35, r);
  float tip = smoothstep(0.35, 1.0, clamp((r - p_core) / max(p_rays, 0.001), 0.0, 1.0));
  vec3 col = mix(c1, c0, coreMix);
  col = mix(col, c2, tip * (1.0 - coreMix) * 0.85);
  col = mix(col, c2, clamp(corona, 0.0, 1.0) * (1.0 - body) * 0.8);
  return vec4(inked(col, d), clamp(max(body, corona), 0.0, 1.0));
}`,
});
