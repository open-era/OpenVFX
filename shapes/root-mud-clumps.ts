import { defineShape } from '../core/define.ts';

/** A lumpy knot of roots with gnarled roots fanning down from it and wet mud lumps caught between them. */
export const rootMudArch = defineShape({
  name: 'root-mud-arch',
  about: 'A lumpy hanging knot of roots with gnarled roots fanning down and wet mud lumps caught between them.',
  params: { girth: 1, shake: 0, phase: 0, cling: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x *= ASPECT;
  float seed = 2.0 + 6.0 * p_phase;
  // Shudder: the hanging roots sway, most toward the dangling tips.
  q.x += p_shake * (0.012 + 0.055 * (1.0 - smoothstep(-0.3, 0.85, q.y))) * sin(p_phase * 2.3 + q.y * 3.1);
  q.y += p_shake * 0.012 * sin(p_phase * 1.9 + q.x * 4.2);

  float dRoots = 3.0;
  // The lumpy root knot at the top.
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    vec2 c = vec2(-0.57 + 0.38 * n + 0.06 * sin(n * 2.7 + seed), 0.58 + 0.07 * sin(n * 1.9 + 0.4 + seed * 1.6));
    float rc = p_girth * (0.17 + 0.09 * (0.5 + 0.5 * sin(n * 2.3 + seed * 1.3)));
    float dc = length((q - c) * vec2(0.92, 1.12)) * 0.92 - rc * (0.88 + 0.24 * vnoise(q * 6.0 + vec2(n * 3.0, seed)));
    dRoots = min(dRoots, dc);
  }
  // Five gnarled roots fan down from the knot; each forks into a thinner side rootlet.
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    float xb = -0.62 + 0.31 * n + 0.05 * sin(n * 2.4 + seed * 0.7);
    float L = 0.74 + 0.4 * (0.5 + 0.5 * sin(n * 2.1 + 0.6 + seed));
    float lean = 0.26 * (xb / 0.62) * (0.72 + 0.28 * sin(n * 1.7 + seed)) + 0.07 * sin(n * 2.3 + 0.5 + seed);
    float curl = 0.09 * sin(n * 1.3 + 1.2 + seed * 1.4);
    float t = 0.7 - q.y;
    float tt = clamp(t, 0.0, L);
    float cx = xb + lean * tt + curl * tt * tt + 0.025 * sin(tt * 8.0 + n * 1.7 + seed);
    float rk = p_girth * (0.15 - 0.09 * tt / max(L, 0.1)) * (0.8 + 0.2 * sin(n * 2.7 + seed));
    rk = max(rk, 0.042);
    float dk = max(abs(q.x - cx) - rk, max(-t - 0.08, t - L));
    dRoots = min(dRoots, dk);

    float tf = L * (0.32 + 0.16 * sin(n * 3.1 + seed));
    float side = hash21(vec2(n + 1.7, seed)) > 0.5 ? 1.0 : -1.0;
    float Lf = L * (0.3 + 0.18 * sin(n * 1.9 + seed));
    float t2 = tt - tf;
    float cxf = xb + lean * tf + curl * tf * tf + side * (0.26 * t2 + 0.12 * t2 * t2);
    float rf = p_girth * max(0.034, 0.078 - 0.045 * clamp(t2 / max(Lf, 0.1), 0.0, 1.0));
    float dfork = max(abs(q.x - cxf) - rf, max(-t2 - 0.03, t2 - Lf));
    dRoots = min(dRoots, dfork);
  }

  // Wet mud lumps wedged under the knot between the roots.
  float dMud = 3.0;
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    float xj = -0.72 + 0.29 * n + 0.09 * sin(n * 4.1 + seed * 1.3);
    float yj = 0.2 + 0.14 * sin(n * 1.9 + 0.7 + seed * 1.1) + 0.04 * sin(n * 3.7 + seed);
    float rj = p_girth * p_cling * (0.075 + 0.085 * (0.5 + 0.5 * sin(n * 2.3 + seed * 1.7)));
    float on = step(0.02, rj);
    vec2 dv = vec2((q.x - xj) * 1.0, (q.y - yj) * 0.78);
    float lump = length(dv) - rj * (0.84 + 0.4 * vnoise(q * 7.0 + vec2(n * 5.1, seed)));
    lump = mix(3.0, lump, on);
    dMud = min(dMud, lump);
  }

  float d = min(dRoots, dMud);

  // Bark: lit from the upper left, with grain.
  vec2 gb = vec2(dFdx(dRoots), dFdy(dRoots));
  float litb = 0.5 + 0.5 * dot(gb / max(length(gb), 1e-5), vec2(-0.36, 0.93));
  float grain = 0.5 + 0.5 * sin(q.x * 19.0 + q.y * 13.0 + 3.5 * sin(q.y * 6.0 + p_phase * 5.0) + seed);
  vec3 bark = mix(c1 * 0.82, c0, clamp(0.16 + 0.7 * litb + 0.12 * grain, 0.0, 1.0));
  bark = mix(bark, c2, 0.26 * smoothstep(0.74, 1.0, litb));

  // Mud: darker and wetter, with an accent gleam on the lit crown.
  vec2 gm = vec2(dFdx(dMud), dFdy(dMud));
  float litm = 0.5 + 0.5 * dot(gm / max(length(gm), 1e-5), vec2(-0.36, 0.93));
  float wet = vnoise(q * 10.0 + vec2(seed, 3.0));
  vec3 mud = mix(c1 * 0.68, c2, clamp(0.46 + 0.4 * wet + 0.35 * litm, 0.0, 1.0));
  mud = mix(mud, c0, 0.2 * smoothstep(0.55, 1.0, litm));
  float mudMask = 1.0 - smoothstep(-0.03, 0.03, dMud - dRoots);
  vec3 paint = mix(bark, mud, mudMask);
  return vec4(inked(paint, d), fillw(d, 0.16));
}`,
});
