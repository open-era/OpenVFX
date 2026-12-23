import { defineShape } from '../core/define.ts';

// A string post viewed from the front, with a paddle on a short worm shaft.
export const tuningKey = defineShape({
  name: 'tuning-key',
  about: 'Bevelled string post with a slotted cap and a foreshortened winding key.',
  params: { angle: 0, face: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float post = r - 0.332;
  vec2 shaft = abs(uv - vec2(0.0, 0.43)) - vec2(0.073, 0.225);
  float stem = max(shaft.x, shaft.y);
  vec2 q = uv - vec2(0.0, 0.712);
  float w = 0.30 * p_face;
  vec2 grip = abs(q) - vec2(w - 0.075, 0.073 + 0.042 * pow(abs(abs(q.x) / w), 2.0));
  float paddle = length(max(grip, 0.0)) + min(max(grip.x, grip.y), 0.0) - 0.075;
  float d = min(post, min(stem, paddle));
  vec3 metal = mix(c1, c0, smoothstep(-0.068, 0.022, uv.x));
  if (paddle < stem) {
    float facet = q.x / w + q.y * 1.85;
    metal = mix(c1, c0, smoothstep(-0.85, -0.18, facet));
    metal = mix(metal, c2, 0.85 * fillw(abs(facet + 0.23) - 0.16, 0.10));
    metal = mix(metal, c1, 0.7 * smoothstep(0.045, 0.145, -q.y));
  }
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  vec2 cap = vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x)));
  vec3 rim = mix(c1, c0, smoothstep(-0.22, 0.15, uv.y - uv.x));
  rim = mix(rim, c2, 0.85 * fillw(abs(r - 0.285) - 0.018, 0.055));
  rim = mix(rim, c1, fillw(r - 0.235, 0.17));
  rim = mix(rim, mix(c0, c2, smoothstep(-0.11, 0.18, cap.x + cap.y)), fillw(r - 0.174, 0.15));
  float slot = length(vec2(max(abs(cap.x) - 0.089, 0.0), cap.y)) - 0.033;
  rim = mix(rim, c1, fillw(slot, 0.065));
  metal = mix(metal, rim, fillw(post, 0.3));
  return vec4(inked(metal, d * 1.6), fillw(d, 0.23));
}`,
});

export const pegFlare = defineShape({
  name: 'peg-flare',
  about: 'A tapered four-point reflection with a bright pin of light where the rays cross.',
  params: { breadth: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float along = max(q.x, q.y);
  float side = min(q.x, q.y);
  float tip = max(0.0, 1.0 - along / 0.92);
  float d = max(along - 0.92, side - p_breadth * tip * tip - 0.012 * tip);
  float r = length(uv);
  float a = fillw(d, 0.14);
  vec3 ray = mix(c0, c1, smoothstep(0.14, 0.78, r));
  ray = mix(ray, c2, 1.0 - smoothstep(0.16, 0.48, r));
  return vec4(inked(ray, d * 3.5), max(a, EDGE * 0.64 * halo(r, 0.39)));
}`,
});
