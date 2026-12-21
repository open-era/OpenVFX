import { defineShape } from '../core/index.ts';

// A pinwheel of hooked thorn branches radiating from a knotted boss, folded into one sector per blade.
export const thornFan = defineShape({
  name: 'thorn-fan',
  about: 'Curved thorn branches with hooked barbs around a boss, folded into a spinning fan.',
  params: { blades: 6, sweep: 0.55, chord: 0.2, barb: 1, hub: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float stepA = 6.2831853 / max(p_blades, 1.0);
  float bend = p_sweep * smoothstep(0.06, 0.92, r);
  float la = mod(ang + bend + stepA * 0.5, stepA) - stepA * 0.5;
  vec2 q = r * vec2(cos(la), sin(la));
  float x = q.x;
  float y = q.y;
  float root = 0.15;
  float tipR = 0.9;
  float t = clamp((x - root) / (tipR - root), 0.0, 1.0);
  float chord = min(p_chord, 0.42 * stepA * max(x, 0.12));
  float taper = 0.2 + 0.8 * smoothstep(0.0, 0.26, t);
  float w = chord * taper * pow(1.0 - t, 0.62);
  float ex = max(root - x, x - tipR);
  float ey = abs(y) - w;
  float dBlade = length(max(vec2(ex, ey) + 0.022, 0.0)) + min(max(ex, ey) + 0.022, 0.0) - 0.022;

  // Three hooked barbs along the leading edge of each blade.
  float dBarb = 1e5;
  float barbT = 0.0;
  vec2 axis = normalize(vec2(0.42, 1.0));
  vec2 perp = vec2(axis.y, -axis.x);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float xk = root + 0.19 + 0.21 * fi;
    float tk = clamp((xk - root) / (tipR - root), 0.0, 1.0);
    float ck = min(p_chord, 0.42 * stepA * max(xk, 0.12));
    float wk = ck * (0.2 + 0.8 * smoothstep(0.0, 0.26, tk)) * pow(1.0 - tk, 0.62);
    float len = p_barb * (0.125 + 0.03 * fi);
    vec2 rel = vec2(x - xk, y - wk + 0.018);
    float along = dot(rel, axis);
    float across = dot(rel, perp);
    float hw = 0.058 * (1.0 - clamp(along / len, 0.0, 1.0));
    float db = max(abs(across) - hw, max(-along, along - len));
    if (db < dBarb) { dBarb = db; barbT = clamp(along / len, 0.0, 1.0); }
  }

  float dHub = r - p_hub;
  float d = min(min(dBlade, dHub), dBarb);

  float wn = max(w, 0.02);
  vec3 body = mix(c1, c0, smoothstep(-1.05, 0.35, y / wn));
  body = mix(body, c2, 0.42 * fillw(abs(y) - wn * 0.08, 0.1));
  // Hot leading edge that runs out into a glowing needle tip.
  body = mix(body, c2, 0.8 * fillw(abs(y - wn * 0.8) - wn * 0.14, 0.13));
  vec3 barbCol = mix(c0, c2, barbT);
  vec3 col = mix(body, barbCol, fillw(dBarb, 0.16));
  vec3 hubCol = mix(c1, c0, smoothstep(p_hub, 0.02, r));
  hubCol = mix(hubCol, c2, fillw(abs(r - p_hub * 0.66) - 0.02, 0.09));
  hubCol = mix(hubCol, c1, fillw(r - p_hub * 0.28, 0.16));
  col = mix(col, hubCol, fillw(dHub, 0.2));
  return vec4(inked(col, d), fill(d));
}`,
});
