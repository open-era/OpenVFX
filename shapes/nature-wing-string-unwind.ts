// Custom shape for nature.wing-string-unwind: a spread bird wing whose leading edge carries the
// coiled string. c0 (`primary`) is the wing body, c1 (`secondary`) the shaded underside, root
// and notches, c2 (`accent`) the leading-edge bone, coverts and feather tips.
import { defineShape } from '../core/define.ts';

export const stringWing = defineShape({
  name: 'string-wing',
  about:
    'A single spread bird wing: a curved leading edge with a swept fan of rounded flight feathers, a covert band and quill lines. Animate open for the feather fan and ruff for a beat flutter.',
  params: { open: 1, ruff: 0, feathers: 7 },
  glsl: `vec4 shape(vec2 uv) {
  // Sweep the feathers back as they hang below the leading edge.
  float x = uv.x + 0.18 * (uv.y - 0.08);
  // Along-wing coordinate from shoulder (0) to tip (1). The wing spans local x -0.8..0.8.
  float fx = clamp((x + 0.8) / 1.6, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  // Leading edge arching gently from shoulder to tip; opening lifts the arm and spreads the fan.
  float top = 0.12 + 0.205 * x - 0.05 * x * x + 0.05 * op;
  // Fan of overlapping rounded feathers along the trailing edge.
  float nf = max(3.0, floor(p_feathers + 0.5));
  float cell = fx * nf;
  float ci = min(nf - 1.0, floor(cell));
  float t = fract(cell);
  float u2 = 2.0 * t - 1.0;
  float blade = 0.30 + 0.70 * sqrt(max(0.0, 1.0 - u2 * u2));
  // The outer primaries are the longest; the inner secondaries are shorter.
  float depth = (0.44 + 0.48 * pow(fx, 0.85)) * (0.82 + 0.18 * op);
  depth *= 0.90 + 0.16 * hash21(vec2(ci, 4.7));
  // A gentle beat ruffles the feather lengths.
  depth *= 1.0 + 0.12 * p_ruff * sin(ci * 1.9 + 2.3);
  float edgeY = top - 0.08 - depth * pow(blade, 0.85);
  float d = max(max(uv.y - top, edgeY - uv.y), abs(x) - 0.8);
  float cov = fill(d);
  // Base body colour: deep at the shoulder, brighter toward the tip.
  vec3 body = mix(c1, c0, smoothstep(-0.78, 0.3, x));
  // Shade down toward the trailing edge.
  float under = 1.0 - smoothstep(edgeY, top - 0.06, uv.y);
  body = mix(body, c1, 0.55 * under);
  // Brighter colour on the feather tips toward the outer wing.
  float tipMix = smoothstep(0.15, 0.95, fx);
  body = mix(body, c2, 0.55 * tipMix * (1.0 - smoothstep(edgeY + 0.03, edgeY + 0.2, uv.y)));
  // A shorter band of covert feathers along the leading edge.
  float covT = fract(cell * 2.0 + 0.25);
  float covBlade = sqrt(max(0.0, 1.0 - (2.0 * covT - 1.0) * (2.0 * covT - 1.0)));
  float covEdge = top - 0.05 - 0.13 * (0.42 + 0.58 * covBlade);
  float covert = smoothstep(covEdge - 0.02, covEdge + 0.05, uv.y);
  body = mix(body, c2, 0.5 * covert);
  // Leading-edge bone stripe.
  float bone = 1.0 - smoothstep(0.022, 0.08, abs(uv.y - (top - 0.035)));
  body = mix(body, c2, 0.92 * bone);
  // Quill down the middle of each flight feather, fading out at its base and tip.
  float along = clamp((top - uv.y - 0.16) / max(0.06, depth * 0.85), 0.0, 1.0);
  float quill = (1.0 - smoothstep(0.02, 0.06, abs(u2)))
    * smoothstep(0.02, 0.12, along) * (1.0 - smoothstep(0.84, 1.0, along));
  body = mix(body, c2, 0.55 * quill);
  // Soft shadow in the notch between neighbouring feathers.
  float notch = smoothstep(0.74, 1.0, abs(u2));
  body = mix(body, c1, 0.42 * notch);
  return vec4(inked(body, d), cov);
}`,
});
