import { defineShape } from '../core/define.ts';

/**
 * A small floating log raft drawn on the water plane, in three passes that share one deck outline:
 * pass 0 the dark timber deck, pass 1 the sustained soft glow tracing its rim, pass 2 the warm pool
 * and ripples of reflected light on the water around it. Coordinates are the quad's own height units
 * (`q`), so the logs stay round on any deck size.
 */
export const raftGlow = defineShape({
  name: 'raft-glow',
  about: 'Dark lashed-log raft deck with a soft glowing rim tracing its outline and a warm pool on the water.',
  params: {
    pass: 0,
    len: 0.96,
    dep: 0.5,
    wob: 0.25,
    thick: 0.03,
    haloR: 0.22,
    gain: 1,
    sweep: 0,
    pool: 0.44,
    waveR: 0.24,
    waveW: 0.024,
    waveA: 1,
    motion: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Five lashed logs laid along the raft, their rounded ends making the silhouette.
  float r = p_dep / 5.0;
  float sp = 2.0 * r;
  float d = 1e3;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float cut = p_wob * (0.34 + 0.5 * (0.5 + 0.5 * sin(fi * 2.39 + 0.7)));
    float L = max(p_len - r - cut, r * 1.4);
    float yy = -p_dep + r + fi * sp;
    float dx = max(abs(q.x) - L, 0.0);
    float dy = q.y - yy;
    d = min(d, length(vec2(dx, dy)) - r);
  }
  // A glint that a slow sweep carries around the deck, measured around its long outline.
  float ang = atan(q.y / max(p_dep, 1e-3), q.x / max(p_len, 1e-3));
  float hot = pow(0.5 + 0.5 * cos(ang - p_sweep), 3.0);
  float gain = p_gain;
  if (p_pass < 0.5) {
    // Dark timber deck: per-log tone, grain along the grain, seams between logs and two rope lashings.
    float row = clamp((q.y + p_dep) / sp, 0.0, 4.999);
    float rowId = floor(row);
    float grain = 0.5 + 0.5 * sin(q.x * 4.7 + rowId * 1.9 + sin(q.y * 21.0 + rowId * 3.1) * 0.9);
    float tone = 0.5 + 0.5 * sin(rowId * 4.13 + 0.6);
    float bd = min(fract(row), 1.0 - fract(row)) * sp;
    float seam = (1.0 - smoothstep(0.004, 0.026, bd));
    vec3 body = mix(c0, c1, 0.16 + 0.12 * grain + 0.06 * tone) * 0.58;
    body *= 1.0 - 0.55 * seam;
    // Rope lashings across the logs.
    float rx = abs(abs(q.x) - 0.5 * p_len);
    float rope = (1.0 - smoothstep(0.032, 0.052, rx));
    body = mix(body, c0 * 0.42, rope * 0.75);
    body += c1 * 0.1 * (1.0 - smoothstep(0.0, 0.012, abs(rx - 0.052)));
    // Warm light spilling inward from the glowing rim.
    float spill = (1.0 - smoothstep(0.0, 0.13, -d));
    body += c2 * spill * 0.26 * gain;
    // Fill just past the seams between touching logs so no crack shows the background through the deck.
    return vec4(inked(body, d), fill(d + 0.014));
  }
  if (p_pass < 1.5) {
    // The sustained soft glow tracing the raft's edge.
    vec3 col = mix(c0, c1, 0.18 + 0.55 * hot);
    float lum = 0.82 + 0.3 * hot;
    if (EDGE > 0.2) {
      float line = stroke(d, p_thick * 1.15);
      float inner = halo(max(-d, 0.0), p_haloR * 0.5) * (1.0 - smoothstep(0.0, 0.015, d));
      float bloom = halo(max(d, 0.0), p_haloR) * 0.36 + inner * 0.2;
      float a = max(line * lum, bloom * lum * 0.8) * gain;
      return vec4(col, clamp(a, 0.0, 1.0));
    }
    // Flat themes: a solid band of light around the rim, the glint brightening its colour.
    float band = fillw(d - p_thick, 0.45) * fillw(-(d + p_thick * 1.25), 0.45);
    return vec4(mix(c0, c1, 0.2 + 0.65 * hot), clamp(band * (0.9 + 0.1 * hot), 0.0, 1.0));
  }
  // Warm reflection on the water around the raft.
  float rr = max(d, 0.0);
  float rip = 0.5 + 0.5 * sin(rr * 17.0 - 6.2831853 * U * p_motion);
  if (EDGE > 0.2) {
    float pool = halo(rr, p_pool);
    vec3 col = mix(c0, c1, clamp(0.25 + 0.4 * hot + 0.25 * rip, 0.0, 1.0));
    float a = pool * (0.36 + 0.18 * rip) * gain;
    return vec4(col, clamp(a, 0.0, 1.0));
  }
  // Flat themes: two crisp ripple rings slipping outward over the water.
  float w = max(p_waveW, 0.5 * PIXEL);
  float ring = stroke(rr - p_waveR, w) + 0.6 * stroke(rr - (p_waveR + p_pool * 0.3), w * 0.7);
  vec3 col = mix(c0, c1, 0.25 + 0.55 * hot);
  return vec4(col, clamp(ring * p_waveA * step(0.0001, p_waveA), 0.0, 1.0));
}`,
});

/**
 * Upright post or crate silhouette with a glowing rim for hosts that draw shapes in place of solid meshes.
 * `round` from 0 (boxy crate) to 1 (capsule post).
 */
export const raftUpright = defineShape({
  name: 'raft-upright',
  about: 'Dark rounded post or crate silhouette with a glowing rim, the flat-host stand-in for the raft solids.',
  params: { round: 0.7, thick: 0.06, haloR: 0.14, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 h = vec2(0.66, 0.94);
  float rad = p_round * 0.62;
  vec2 a = abs(uv) - (h - rad);
  float d = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - rad;
  vec3 body = mix(c0, c1, 0.2 + 0.18 * (1.0 - smoothstep(-0.6, 0.6, uv.x))) * 0.62;
  if (EDGE > 0.2) {
    float line = stroke(d, p_thick);
    float inner = halo(max(-d, 0.0), p_haloR * 0.5) * (1.0 - smoothstep(0.0, 0.02, d));
    float bloom = halo(max(d, 0.0), p_haloR) * 0.36 + inner * 0.2;
    float glowA = clamp(max(line * 0.95, bloom * 0.75) * p_gain, 0.0, 1.0);
    vec3 col = mix(body, c2, clamp(glowA * 1.1, 0.0, 1.0));
    return vec4(col, clamp(max(fill(d), glowA), 0.0, 1.0));
  }
  float band = fillw(d - p_thick, 0.45) * fillw(-(d + p_thick * 1.25), 0.45);
  return vec4(inked(mix(body, c2, band), d), fill(d));
}`,
});
