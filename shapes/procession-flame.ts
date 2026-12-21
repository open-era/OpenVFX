import { defineShape } from '../core/index.ts';

/** The lower tip sits just inside the cup. A trailing tongue splits from the
 * larger flame as a pocket of cold air passes the windward edge. */
export const processionFlame = defineShape({
  name: 'procession-flame',
  about: 'A wind-bent torch flame with a forked tip and a bright wick.',
  params: { phase: 0, speed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase + T * p_speed;
  float h = clamp((uv.y + 0.78) / 1.54, 0.0, 1.0);
  float x = uv.x - 0.12 * h * sin(7.0 * h - t) - 0.055 * sin(13.0 * h - 1.6 * t) * h;
  float belly = 0.49 * (1.0 - 0.79 * h) * (1.0 + 0.12 * sin(10.0 * h - t));
  float d = length(vec2(x / belly, (uv.y + 0.08) / 0.7)) - 1.0;
  float fork = length(vec2((x + 0.32 - 0.09 * sin(t - 5.0 * h)) / 0.12, (uv.y + 0.1 - 0.12 * sin(t)) / 0.45)) - 1.0;
  float edge = min(d * belly, fork * 0.12);
  float wick = length(vec2((x - 0.04) * 1.75, uv.y + 0.46)) + 0.18 * h;
  vec3 body = mix(c2, c1, smoothstep(0.01, 0.17, -edge + 0.08 - 0.15 * h));
  body = mix(body, c0, 1.0 - smoothstep(0.24, 0.29 + EDGE * 0.1, wick));
  return vec4(inked(body, edge), fillw(edge, 0.29));
}`,
});
