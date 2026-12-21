// Shapes for a ground scan pulse whose rings bend locally where they cross a flaw: the concentric scan rings
// warped along a fault line (`scanWarpRings`), and the glowing fissure that flares where the pulse finds it
// (`defectFlare`).
import { defineShape } from '../core/define.ts';

/**
 * Concentric scan rings expanding across the ground. Near a flaw at (wx, wy) the ring paths are displaced along the
 * fault direction (tx, ty) with an elongated kernel (`wk` along the fault, `wr` across it), so each ring jogs sideways
 * where it crosses the flaw and returns to its circle beyond it. The leading ring carries a hot core line and a
 * trailing wash; trailing rings are thinner and dimmer. All lengths are world units inside the ground quad.
 * c0 is the leading ring, c1 the accent echo rings and hot core, c2 the wash and far echo rings.
 */
export const scanWarpRings = defineShape({
  name: 'scan-warp-rings',
  about: 'Expanding ground scan rings that bend locally along a fault line as they cross a flaw.',
  params: {
    radius: 0,
    width: 0.15,
    gap: 0.5,
    rings: 3,
    bendX: 0,
    bendY: 0,
    tx: 1,
    ty: 0,
    wk: 0.6,
    wr: 0.25,
    wx: 0,
    wy: 0,
    gain: 1,
    trail: 0.45,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  vec2 q = w - vec2(p_wx, p_wy);
  float al = dot(q, vec2(p_tx, p_ty));
  float ac = dot(q, vec2(-p_ty, p_tx));
  float kern = exp(-(al * al) / max(p_wk * p_wk, 1e-4) - (ac * ac) / max(p_wr * p_wr, 1e-4));
  float dist = length(w - vec2(p_bendX, p_bendY) * kern);

  float soft = step(0.2, EDGE);
  float pxW = max(PIXEL * SIZE.x, 1e-4);
  float aa = fwidth(dist) * 0.75 + 0.002;
  vec4 acc = vec4(0.0);
  float lead = 1.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi, p_rings - 0.5);
    float rr = p_radius - fi * p_gap;
    float hw = max(0.5 * p_width * (1.0 - 0.15 * fi), 0.004);
    float amp = p_gain * on * step(0.03, rr) * smoothstep(0.06, 0.34, rr) * (1.0 - 0.16 * fi);
    if (amp > 0.004) {
      float qd = dist - rr;
      float line = 1.0 - smoothstep(-aa, aa, abs(qd) - hw);
      float core = 1.0 - smoothstep(-aa, aa, abs(qd) - hw * 0.42);
      float lag = rr - dist;
      float tm = clamp(lag / max(p_trail, 1e-3), 0.0, 1.0);
      float wash = lead * step(0.0, lag) * (1.0 - tm) * (1.0 - tm) * 0.6;
      float glow = EDGE * 0.5 * halo(max(abs(qd) - hw, 0.0), max(hw * 2.6, 0.08)) * (0.4 + 0.6 * lead);

      // Soft themes: primary leading line with an accent core, a secondary wash behind it and accent echo rings.
      float softA = clamp((line + core * 0.4 + wash + glow) * amp, 0.0, 1.0);
      float echo = clamp(1.35 - 0.65 * fi, 0.0, 1.0);
      vec3 ringCol = mix(c2, c0, clamp(lead * ((1.0 - tm) * 0.72 * step(0.0, lag) + 0.5 * line + 0.22), 0.0, 1.0));
      ringCol = mix(ringCol, c1, clamp(lead * core * 0.8 + (1.0 - lead) * (echo * 0.75 + line * 0.3), 0.0, 1.0));

      // Flat themes: solid bars, kept at least one art pixel wide so they still read when small.
      float wF = hw * amp;
      float flatA = step(abs(qd), max(wF, 0.75 * pxW)) * step(0.05, amp);
      vec3 flatCol = mix(c2, c0, lead * 0.88);
      flatCol = mix(flatCol, c1, (1.0 - lead) * echo);
      flatCol = mix(flatCol, c1, lead * step(abs(qd), max(hw * amp * 0.45, 0.5 * pxW)));

      vec4 top = mix(vec4(flatCol, flatA), vec4(ringCol, softA), soft);
      acc.rgb = top.rgb * top.a + acc.rgb * (1.0 - top.a);
      acc.a = top.a + acc.a * (1.0 - top.a);
    }
    lead = 0.0;
  }
  float inv = acc.a > 1e-4 ? 1.0 / acc.a : 0.0;
  return vec4(acc.rgb * inv, acc.a);
}`,
});

/**
 * The flaw found by the scan pulse: a jagged fissure along the local x axis with short branches, a pool of light
 * around it and a rebound ripple that runs out from it once the pulse arrives. Local coordinates are world units
 * inside the ground quad, rotated with the layer so the main crack runs along the ring's local jog.
 * c0 is the crack and ripple, c1 the hot centre, c2 the surrounding pool.
 */
export const defectFlare = defineShape({
  name: 'defect-flare',
  about: 'A jagged ground fissure that flares with a light pool and a small rebound ripple when a scan pulse finds it.',
  params: {
    gain: 1,
    ripple: 0,
    rgain: 0,
    thick: 0.05,
    rwidth: 0.04,
    len: 0.5,
    pool: 0.4,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float soft = step(0.2, EDGE);
  float pxW = max(PIXEL * SIZE.x, 1e-4);
  float aw = 0.7071 * length(fwidth(w)) + 0.002;
  float L = max(p_len, 0.04);
  float s = SEED * 17.0;

  // Jagged fissure along local x with two short branches.
  vec2 wj = w - vec2(0.0, 0.03 * sin(w.x * 13.0 + s) + 0.012 * sin(w.x * 29.0 + s * 2.3));
  float d0 = segDist(wj, vec2(-L, 0.0), vec2(L, 0.0));
  float d1 = segDist(wj, vec2(0.10 * L, 0.0), vec2(0.60 * L, 0.36 * L));
  float d2 = segDist(wj, vec2(-0.10 * L, 0.0), vec2(-0.55 * L, 0.32 * L));
  float dc = min(d0, min(d1, d2));
  float fall = 1.0 - 0.5 * clamp(length(wj) / L, 0.0, 1.0);
  float wline = max(p_thick * fall, 0.004);

  float r = length(w);
  float rr = p_ripple * p_pool * 2.2;
  float rw = max(p_rwidth * (1.0 - 0.45 * p_ripple), 0.004);
  float ringD = r - rr;
  float aar = 0.7071 * length(fwidth(w)) + 0.002;

  // Soft themes: fissure with a hot core and halo, a light pool, and a crisp rebound ripple.
  float crack = 1.0 - smoothstep(-aw, aw, dc - wline);
  float hot = 1.0 - smoothstep(-aw, aw, dc - wline * 0.45);
  float haloA = halo(max(dc - wline, 0.0), max(wline * 3.2, 0.05)) * 0.7;
  float poolA = halo(r, max(p_pool, 0.04)) * 0.5;
  float coreA = halo(r, max(p_pool * 0.42, 0.03)) * 0.55;
  float ringLine = 1.0 - smoothstep(-aar, aar, abs(ringD) - rw);
  float ringHot = 1.0 - smoothstep(-aar, aar, abs(ringD) - rw * 0.4);
  float ringGlow = EDGE * 0.5 * halo(max(abs(ringD) - rw, 0.0), max(rw * 2.4, 0.06));
  float softA = clamp(max(max(crack, haloA) * p_gain, max(max(poolA, coreA) * p_gain, (ringLine + ringGlow * 0.7) * p_rgain)), 0.0, 1.0);
  vec3 softRgb = mix(c2, c0, clamp(max(max(crack, ringLine * 0.9), poolA * 0.9), 0.0, 0.92));
  softRgb = mix(softRgb, c1, clamp((hot * 0.45 + ringHot * 0.28 * p_rgain) * p_gain + coreA * 0.45, 0.0, 1.0));

  // Flat themes: solid fissure and ripple, a solid hot centre and never thinner than one art pixel.
  float wf = max(wline * p_gain, 0.75 * pxW);
  float crackF = step(dc, wf) * step(0.06, p_gain);
  float ringWF = max(rw * p_rgain, 0.75 * pxW);
  float ringF = step(abs(ringD), ringWF) * step(0.06, p_rgain);
  float coreF = step(r, 0.3 * p_pool) * step(0.06, p_gain);
  float flatA = max(max(crackF, ringF), coreF);
  vec3 flatRgb = mix(c2, c0, clamp(max(crackF, ringF), 0.0, 1.0));
  flatRgb = mix(flatRgb, c1, coreF);

  return mix(vec4(flatRgb, flatA), vec4(softRgb, softA), soft);
}`,
});
