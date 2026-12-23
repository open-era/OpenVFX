import { defineShape } from '../core/define.ts';

// A raking bar of light crossing a floor patch (pass 0) and the hairline crack web it reveals (pass 1).
// Both passes share the same moving front so the fissures ignite exactly as the bar passes over them.

// Nearest and second-nearest jittered site distances; 3x3 neighbourhood unrolled so the web is seamless.
const CRACK_FIELD = `
void crackAdd(inout float f1, inout float f2, vec2 p, vec2 c, vec2 sv) {
  vec2 k = c + sv * 7.3;
  vec2 s = c + vec2(0.16 + 0.68 * hash21(k + 2.1), 0.16 + 0.68 * hash21(k + 9.7));
  vec2 d = p - s;
  float dd = dot(d, d);
  if (dd < f1) {
    f2 = f1;
    f1 = dd;
  } else if (dd < f2) {
    f2 = dd;
  }
}
vec2 crackField(vec2 p, vec2 sv) {
  vec2 base = floor(p + 0.5) - 1.0;
  float f1 = 9.0;
  float f2 = 9.0;
  crackAdd(f1, f2, p, base + vec2(0.0, 0.0), sv);
  crackAdd(f1, f2, p, base + vec2(1.0, 0.0), sv);
  crackAdd(f1, f2, p, base + vec2(2.0, 0.0), sv);
  crackAdd(f1, f2, p, base + vec2(0.0, 1.0), sv);
  crackAdd(f1, f2, p, base + vec2(1.0, 1.0), sv);
  crackAdd(f1, f2, p, base + vec2(2.0, 1.0), sv);
  crackAdd(f1, f2, p, base + vec2(0.0, 2.0), sv);
  crackAdd(f1, f2, p, base + vec2(1.0, 2.0), sv);
  crackAdd(f1, f2, p, base + vec2(2.0, 2.0), sv);
  return vec2(sqrt(f1), sqrt(f2));
}
`;

export const crackSweep = defineShape({
  name: 'hairline-crack-sweep',
  about: 'A raking bar of light crossing a floor patch and the fine branching cracks it uncovers.',
  params: { front: 0, band: 0.3, trail: 0.32, tilt: 0.16, scale: 2.1, fork: 0.65, seed: 0, pass: 0, env: 1 },
  glsl: `${CRACK_FIELD}vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 1.04);
  float sway = 0.028 * sin(3.1 * uv.y + 6.2831853 * PLAY);
  float frontX = p_front + p_tilt * uv.y + sway;
  float behind = frontX - q.x;
  float radius = length(q * vec2(0.94, 1.08));
  float edgeFade = 1.0 - smoothstep(0.64, 0.97, radius);
  float env = clamp(p_env, 0.0, 1.0) * edgeFade;
  if (env <= 0.001) return vec4(c0, 0.0);
  float aheadW = max(0.04, p_band);
  float trailW = max(0.05, p_trail);
  float ahead = smoothstep(-aheadW, 0.0, behind);
  float wake = exp(-pow(max(behind, 0.0) / trailW, 1.3));
  float body = ahead * wake;
  float hotW = max(0.035, 0.22 * p_band);
  float hot = exp(-pow(abs(behind / hotW), 2.0));
  if (p_pass < 0.5) {
    // The travelling bar of light: soft falloff in soft themes, a crisp cel band with a hot lip in flat ones.
    if (EDGE < 0.2) {
      float dBand = max((0.38 - body * env) * 0.55, radius - 0.92);
      vec3 frgb = mix(c0, c1, step(0.52, body * env));
      frgb = mix(frgb, c2, step(0.55, hot * env));
      return vec4(frgb, fillw(dBand, 0.14));
    }
    vec3 rgb = mix(c0, c1, smoothstep(0.06, 0.5, body));
    rgb = mix(rgb, c2, smoothstep(0.34, 0.86, body * (0.58 + 0.42 * hot)));
    return vec4(rgb, body * env * (0.88 + 0.12 * hot));
  }
  // Hairline fractures: a warped polygonal plate web (main fissures) plus a finer web that feathers off them.
  float sc = max(0.5, p_scale);
  vec2 seedv = vec2(fract(p_seed) * 13.7 + 1.3, fract(p_seed * 1.71) * 17.1 + 4.9);
  vec2 qc = vec2(q.x, q.y * 1.1) * sc + seedv;
  vec2 warp = vec2(vnoise(qc * 0.75 + 2.7 + seedv * 0.13), vnoise(qc * 0.75 - 4.1 + seedv * 0.29)) - 0.5;
  vec2 fine = vec2(vnoise(qc * 3.1 + 7.3), vnoise(qc * 3.1 - 2.9 + seedv * 0.4)) - 0.5;
  vec2 gp = qc + warp * 0.4 + fine * 0.13;
  vec2 f = crackField(gp, seedv);
  float e1 = max(f.y - f.x, 0.0);
  vec2 f2v = crackField(vec2(gp.y, gp.x) * 2.37 + vec2(4.1, 8.3) + seedv * 0.57, seedv + vec2(3.1, 5.7));
  float e2 = max(f2v.y - f2v.x, 0.0);
  float area = smoothstep(0.14, 0.42, fbm(qc * 0.46 + vec2(6.2, 1.4) + seedv * 0.23));
  float forkAmt = clamp(p_fork, 0.0, 1.0);
  float nearMain = 1.0 - smoothstep(0.02, 0.05 + 0.6 * forkAmt, e1);
  float fe1 = max(fwidth(e1), 1e-5);
  float fe2 = max(fwidth(e2), 1e-5);
  float linK = EDGE < 0.2 ? 2.0 : 1.0;
  float mainCore = 1.0 - smoothstep(0.0, linK * fe1 * 1.05, e1);
  float mainHalo = 1.0 - smoothstep(0.0, fe1 * 6.5, e1);
  float brCore = (1.0 - smoothstep(0.0, linK * fe2 * 1.15, e2)) * forkAmt * nearMain;
  float brHalo = (1.0 - smoothstep(0.0, fe2 * 6.0, e2)) * forkAmt * nearMain * 0.6;
  float core = max(mainCore, brCore) * area;
  float glow = max(core, max(mainHalo, brHalo) * area * 0.5);
  // The bar releases them: brightest where it stands, lingering a while behind it.
  float lit = smoothstep(-0.09, 0.04, behind) * exp(-max(behind, 0.0) / max(0.08, p_trail * 0.85));
  float vis = lit * env;
  if (max(core, glow) * vis <= 0.002) return vec4(c2, 0.0);
  if (EDGE < 0.2) {
    // Flat themes: crisp solid hairline, no half-transparent sheet or dither.
    float on = step(0.38, max(core, glow * 0.78) * vis);
    return vec4(mix(c1, c0, step(0.45, mainCore)), on);
  }
  vec3 rgb = mix(c2, c1, smoothstep(0.04, 0.55, glow * (0.45 + 0.55 * core)));
  rgb = mix(rgb, c0, smoothstep(0.35, 0.9, core * (0.6 + 0.4 * hot)));
  return vec4(rgb, clamp(glow * vis, 0.0, 1.0));
}`,
});
