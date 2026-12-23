// Shapes for the rising dough effect: a ceramic mixing bowl and the sticky puddle of spilled dough.
import { defineShape } from '../core/define.ts';

/** A glazed mixing bowl seen from a raised three-quarter view: rolled lip, inner basin and short foot. */
export const doughBowl = defineShape({
  name: 'dough-bowl',
  about: 'A glazed ceramic bowl from a raised view, with a rolled lip, an inner basin and a short foot.',
  params: { sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float rimY = 0.19;
  // Wall profile: wide at the lip, curving down to a narrow foot.
  float t = clamp((rimY - uv.y) / 1.12, 0.0, 1.0);
  float hw = 0.317 + 0.633 * sqrt(max(0.0, 1.0 - t * t));
  float dWall = max(abs(uv.x) - hw, max(uv.y - rimY, -0.93 - uv.y));
  vec2 q = uv - vec2(0.0, rimY);
  float dOuter = (length(q / vec2(0.95, 0.76)) - 1.0) * 0.76;
  float dInner = (length(q / vec2(0.86, 0.687)) - 1.0) * 0.687;
  float footW = 0.27 + 0.05 * clamp((-0.90 - uv.y) / 0.08, 0.0, 1.0);
  float dFoot = max(abs(uv.x) - footW, abs(uv.y + 0.94) - 0.04);
  float dBody = min(dWall, dOuter);
  float dSil = min(min(dBody, dInner), dFoot);

  // Glaze body, lit from the upper left and darkening toward the foot.
  float lit = (1.0 - smoothstep(-0.80, 0.95, uv.x + 0.32 * (uv.y - rimY)));
  vec3 wall = mix(c0 * 0.72, mix(c0, c1, 0.82), lit);
  wall *= 0.70 + 0.30 * smoothstep(-0.94, 0.20, uv.y);
  // A painted accent stripe round the upper flank.
  float stripeY = -0.20 + 0.10 * uv.x * uv.x;
  float stripe = fillw(abs(uv.y - stripeY) - 0.045, 0.14);
  wall = mix(wall, mix(c2, c1, 0.25), 0.9 * stripe);
  // Glaze highlight down the left shoulder.
  float sheen = halo(abs(uv.x + 0.56 + 0.18 * (uv.y + 0.10)), 0.10) * p_sheen;
  wall = mix(wall, c2, clamp(0.80 * sheen, 0.0, 1.0));

  // Rolled rim lip.
  float lipMask = fillw(max(dOuter, -dInner), 0.16);
  float rimLit = (1.0 - smoothstep(-0.65, 0.90, uv.x - 0.40 * q.y));
  vec3 rimCol = mix(c1, c2, 0.35 + 0.65 * rimLit);

  // Inner basin, deeper in shadow at the back wall.
  float innerMask = fillw(dInner, 0.16);
  float deep = (1.0 - smoothstep(-0.26, 0.32, q.y));
  vec3 basin = mix(c0 * 0.38, c0 * 0.74, deep);
  basin = mix(basin, c1 * 0.55, 0.55 * smoothstep(0.16, 0.42, q.y) * p_sheen);
  basin *= 1.0 - 0.30 * halo(abs(q.x + 0.30), 0.30);

  float footMask = fillw(dFoot, 0.14);
  vec3 rgb = wall;
  rgb = mix(rgb, basin, innerMask);
  rgb = mix(rgb, rimCol, lipMask);
  rgb = mix(rgb, c0 * 0.58, footMask * (1.0 - lipMask));
  return vec4(inked(rgb, dSil), fill(dSil));
}`,
});

/** A thick sticky puddle of spilled dough with an irregular edge, a wet rim and a glossy highlight. */
export const doughPool = defineShape({
  name: 'dough-pool',
  about: 'A thick sticky puddle with an irregular lobe edge, a darker wet rim and a glossy highlight.',
  params: { radius: 0.82, spread: 1, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 0.55 * sin(ang * 3.0 + PLAY * 6.28) + 0.30 * sin(ang * 5.0 - 1.7 + PLAY * 3.1)
    + 0.15 * sin(ang * 8.0 + 2.4 + PLAY * 4.7);
  float rad = p_radius * (0.86 + 0.13 * wob * p_spread);
  float r = length(uv);
  float d = (r - rad) * 0.92;
  float t = clamp(r / max(rad, 0.001), 0.0, 1.0);
  vec3 body = mix(c0, mix(c0, c1, 0.45), smoothstep(0.15, 0.95, t));
  body = mix(body, c1 * 0.70, smoothstep(0.80, 1.0, t));
  vec2 q = uv / vec2(max(rad, 0.001), max(rad * 0.86, 0.001));
  float hl = halo(abs(length(q - vec2(-0.28, 0.30)) - 0.52), 0.12);
  float rimHl = halo(abs(length(q) - 0.78), 0.075) * (1.0 - smoothstep(-0.35, 0.75, q.x + q.y));
  vec3 rgb = mix(body, c2, clamp(p_sheen * (0.80 * hl + 0.62 * rimHl), 0.0, 1.0));
  rgb = mix(rgb, c0 * 1.06, 0.22 * (1.0 - smoothstep(0.0, 0.55, t)));
  return vec4(inked(rgb, d), fillw(d, 0.92));
}`,
});
