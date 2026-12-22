import { defineShape } from '../core/define.ts';

/**
 * A small running mouse in side view, facing right (+x): plump body with a round rump, pointed snout,
 * big cupped ear, an eye, and two sturdy legs swinging with `stride` and `run`. Drawn upright in space.
 */
export const mouseRunner = defineShape({
  name: 'mouse-runner',
  about: 'A running mouse in side view with swinging legs, facing right. Use upright in space.',
  params: { stride: 22, run: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Plump body and round rump.
  vec2 pb = (q - vec2(-0.08, 0.0)) / vec2(0.58, 0.35);
  float body = min((length(pb) - 1.0) * 0.35, length(q - vec2(-0.34, -0.02)) - 0.30);
  // Neck tapering to a pointed snout.
  vec2 a = vec2(0.24, 0.10);
  vec2 b = vec2(0.93, -0.03);
  vec2 pa = q - a;
  vec2 ba = b - a;
  float hd = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float head = length(pa - ba * hd) - mix(0.225, 0.045, hd);
  // Big round cupped ear.
  float ear = length(q - vec2(0.13, 0.41)) - 0.20;
  float earIn = length(q - vec2(0.11, 0.41)) - 0.115;
  // Hind and front legs swing opposite ways; the paw lifts on the forward stroke.
  float w = T * p_stride;
  float sw = p_run;
  vec2 hipH = vec2(-0.30, -0.14);
  vec2 pawH = vec2(-0.30 + 0.30 * sw * sin(w), -0.52 + 0.14 * sw * max(0.0, cos(w)));
  vec2 ph = q - hipH; vec2 bh = pawH - hipH;
  float th = clamp(dot(ph, bh) / dot(bh, bh), 0.0, 1.0);
  float legH = length(ph - bh * th) - mix(0.16, 0.085, th);
  vec2 hipF = vec2(0.20, -0.12);
  vec2 pawF = vec2(0.22 - 0.28 * sw * sin(w), -0.52 + 0.14 * sw * max(0.0, -cos(w)));
  vec2 pf = q - hipF; vec2 bf = pawF - hipF;
  float tf = clamp(dot(pf, bf) / dot(bf, bf), 0.0, 1.0);
  float legF = length(pf - bf * tf) - mix(0.145, 0.075, tf);
  float d = min(min(body, head), min(ear, min(legH, legF)));
  // Roles: body in c0, belly, eye and nose in c1, inner ear in c2.
  vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.45, 0.05, q.y)) * 0.42);
  col = mix(col, c2, fillw(earIn, 0.14));
  col = mix(col, c1, fillw(length(q - vec2(0.46, 0.13)) - 0.055, 0.04));
  col = mix(col, c1, fillw(length(q - vec2(0.94, -0.025)) - 0.042, 0.03));
  return vec4(inked(col, d), fill(d));
}`,
});
