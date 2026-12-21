import { defineShape } from '../core/define.ts';

export const aerialSolo = defineShape({
  name: 'aerial-solo',
  about: 'A rim-lit soloist opens both arms and folds one leg as the haze rises.',
  params: { pose: 0, reach: 1, turn: 1 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float ra, float rb) {
    vec2 v = b - a;
    float s = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
    return length(q - a - s*v) - mix(ra, rb, s);
  }
  vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x * p_turn, uv.y);
    float t = p_pose;
    vec2 hip = vec2(-0.04, -0.02);
    vec2 chest = vec2(0.025 + 0.05*t, 0.39);
    vec2 head = chest + vec2(0.025, 0.265);
    float d = limb(q, hip, chest, 0.114, 0.15);
    d = min(d, limb(q, chest, head, 0.073, 0.055));
    d = min(d, length((q - head) * vec2(1.09, 0.91)) - 0.133);
    d = min(d, length(q - head - vec2(-0.105, 0.086)) - 0.078);
    vec2 knee = vec2(-0.12 - 0.07*t, -0.42);
    vec2 ankle = vec2(-0.19 - 0.14*t, -0.79);
    d = min(d, limb(q, hip - vec2(0.048, 0.0), knee, 0.102, 0.068));
    d = min(d, limb(q, knee, ankle, 0.074, 0.038));
    d = min(d, limb(q, ankle, ankle + vec2(0.084, -0.092), 0.051, 0.031));
    vec2 high = vec2(0.18 + 0.16*t, -0.405 + 0.255*t);
    vec2 toe = vec2(0.21 - 0.14*t, -0.81 + 0.35*t);
    d = min(d, limb(q, hip + vec2(0.048, 0.0), high, 0.11, 0.068));
    d = min(d, limb(q, high, toe, 0.072, 0.037));
    d = min(d, limb(q, toe, toe + vec2(0.11 - 0.09*t, -0.07), 0.051, 0.031));
    vec2 left = chest - vec2(0.12, 0.01);
    vec2 elbow = left + vec2(-0.32, -0.22 + 0.25*t) * p_reach;
    vec2 hand = elbow + vec2(-0.31, -0.16 + 0.27*t) * p_reach;
    d = min(d, limb(q, left, elbow, 0.081, 0.055));
    d = min(d, limb(q, elbow, hand, 0.06, 0.035));
    d = min(d, length(q - hand) - 0.052);
    vec2 right = chest + vec2(0.115, 0.0);
    vec2 bend = right + vec2(0.29 - 0.08*t, -0.16 + 0.36*t) * p_reach;
    vec2 tip = bend + vec2(0.275 - 0.125*t, 0.08 + 0.17*t) * p_reach;
    d = min(d, limb(q, right, bend, 0.081, 0.055));
    d = min(d, limb(q, bend, tip, 0.06, 0.035));
    d = min(d, length(q - tip) - 0.055);
    float coat = max(abs(q.x + 0.04 + 0.24*(0.12-q.y)) - (0.158 - q.y*0.39),
      max(q.y - 0.105, -0.192 - q.y + 0.17*q.x));
    d = min(d, coat);
    float sash = abs(q.y - 0.15 - 0.28*q.x);
    vec3 fabric = mix(c0, c1, 1.0 - smoothstep(0.016, 0.037, sash));
    vec3 lit = mix(fabric, c2, smoothstep(-0.036, -0.008, d) * (0.6 + 0.3*q.y));
    return vec4(inked(lit, d*2.8), fillw(d, 0.09));
  }`,
});

export const soloSpot = defineShape({
  name: 'solo-spot',
  about: 'Overhead theatre light with a narrow bright filament inside a spreading cone.',
  params: { side: 1, aperture: 0.4, focus: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
    float h = clamp((uv.y + 0.9) / 1.8, 0.0, 1.0);
    float x = uv.x * p_side - mix(-0.08, p_focus, h);
    float r = mix(p_aperture, 0.034, h);
    float w = abs(x) / r;
    float cap = abs(uv.y) - 0.90;
    float d = max(abs(x) - r, cap);
    float strand = abs(x + 0.45*r) - 0.12*r;
    vec3 beam = mix(c0, c1, smoothstep(0.08, 0.85, h));
    beam = mix(beam, c2, 0.64 * fillw(strand, 0.04));
    float a = fillw(d, 0.24) * (0.18 + 0.48*h) * (1.0 - smoothstep(0.22, 1.0, w));
    if (EDGE < 0.2) a = fillw(max(cap, min(strand, abs(x) - 0.22*r)), 0.09);
    return vec4(beam, a);
  }`,
});
