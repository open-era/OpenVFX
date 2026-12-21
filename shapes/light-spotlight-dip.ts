import { defineShape } from '../core/define.ts';

export const dimmerShaft = defineShape({
  name: 'dimmer-shaft',
  about: 'A tapered shaft with a chord of illuminated air and fine radial striations.',
  params: { power: 1, mouth: 0.13, phase: 0, grain: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(0.5 - uv.y / 1.8, 0.0, 1.0);
  float r = mix(p_mouth, 0.84, t);
  float x = uv.x / r;
  float chord = sqrt(max(0.0, 1.0 - x*x));
  float d = max(abs(uv.x) - r, abs(uv.y) - 0.9);
  float streak = vnoise(vec2(13.0*x + p_phase, 0.22*T));
  float rays = 1.0 - p_grain * (1.0 - streak);
  float hot = (1.0 - t) * (1.0 - t);
  float light = p_power * (0.25 + 0.75 * chord) * rays;
  vec3 tint = mix(c0, c1, smoothstep(0.12, 0.86, chord));
  tint = mix(tint, c2, clamp(0.8*hot + 0.26*streak*chord, 0.0, 1.0));
  if (EDGE < 0.2) {
    float cut = 0.57 - 0.7*p_power;
    float edge = max(d, (cut - 0.66*streak - 0.31*chord + 0.15*t*(1.0-p_power)) * r);
    float band = 0.48*light + 0.52*floor(5.0*light + 0.4) * 0.2;
    return vec4(inked(tint * (0.44 + 0.63*band), edge*5.0), fillw(edge, 0.2));
  }
  float a = light * (0.42 + 0.5*hot + 0.12*t*t);
  return vec4(tint, fillw(d, 0.3) * a);
}`,
});

export const dimmerPool = defineShape({
  name: 'dimmer-pool',
  about: 'A feathered disc of light bounded by a bright crescent at the front of the stage.',
  params: { power: 1, rim: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.8;
  float lip = stroke(d + p_rim, p_rim) * smoothstep(-0.3, 0.5, -uv.y);
  float focus = 1.0 - smoothstep(0.05, 0.79, r);
  vec3 tint = mix(c0, c1, 1.0 - smoothstep(0.44, 0.8, r));
  tint = mix(tint, c2, max(lip, focus * p_power));
  if (EDGE < 0.2) return vec4(inked(tint * (0.41 + 0.59*p_power), d*2.0), fill(d));
  float bloom = 0.36 * halo(max(0.0, d), 0.14);
  return vec4(tint, p_power * max(bloom, fillw(d, 0.4) * (0.64 + 0.3*focus + 0.3*lip)));
}`,
});
