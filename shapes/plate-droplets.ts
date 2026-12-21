import { defineShape } from '../core/define.ts';

export const glazedPlate = defineShape({
  name: 'glazed-plate',
  about: 'Foreshortened glazed dish with a rolled lip, painted pinstripes and a shallow well.',
  params: { rim: 0.19, glaze: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float side = length(vec2(uv.x, (uv.y + 0.073) * 1.045));
    float d = min(r - 0.94, side - 0.934);
    float well = 0.94 - p_rim;
    float facing = dot(uv, vec2(-0.52, 0.84));
    float roll = smoothstep(well - 0.044, well + 0.07, r);
    float shade = 0.14 + 0.18 * (uv.y + 0.7) + roll * (-0.31 * facing - 0.09);
    vec3 porcelain = mix(c0, c1, clamp(shade, 0.0, 0.8));
    float luminance = 0.28 * porcelain.r + 0.56 * porcelain.g + 0.16 * porcelain.b;
    porcelain = mix(porcelain, vec3(luminance), p_glaze);
    porcelain = mix(porcelain, c2, roll * (0.45 - 0.15 * facing));
    float line = stroke(r - well, 0.017);
    float band = stroke(r - 0.891, 0.041);
    float tip = smoothstep(0.65, 0.88, abs(facing));
    vec3 face = mix(porcelain, c1, line * 0.65);
    face = mix(face, mix(c1, c2, 0.35 + 0.32 * facing), band);
    face = mix(face, c0, tip * stroke(r - 0.921, 0.021));
    vec3 foot = mix(c1 * 0.45, c2, 0.35 + 0.25 * uv.x);
    return vec4(inked(mix(foot, face, fillw(r - 0.94, 0.06)), d), fillw(d, 0.14));
  }`,
});

export const slidingDrop = defineShape({
  name: 'sliding-drop',
  about: 'A liquid lens drawn out at the trailing edge with a curved reflection and a lower caustic.',
  params: { stretch: 0.4, shine: 0.85, roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(dot(uv, vec2(0.78, 0.626)), dot(uv, vec2(-0.626, 0.78)));
    q.y /= 1.0 + p_stretch * 0.55;
    q.x *= 1.0 + p_stretch * q.y * 0.85;
    float d = length(q) - 0.57;
    float shadow = length(q + vec2(-0.025, 0.09)) - 0.589;
    vec3 body = mix(c1, c0, 0.19 + 0.81 * smoothstep(-0.51, 0.35, -q.y));
    float crescent = fillw(length(q) - 0.496, 0.12) * (1.0 - fillw(length(q - vec2(-0.05, 0.15)) - 0.47, 0.1));
    body = mix(body, c2, crescent * 0.79);
    vec2 h = q - vec2(0.045 * p_roll, 0.325);
    h.y += 0.95 * h.x * h.x;
    float reflection = fillw(length(h * vec2(0.53, 1.0)) - max(0.108, PIXEL * 0.56), 0.11);
    float dotLight = fillw(length(q - vec2(-0.286, 0.079)) - 0.061, 0.07);
    body = mix(body, c2, p_shine * max(reflection, dotLight));
    vec3 col = mix(c1 * 0.36, inked(body, d), fillw(d, 0.1));
    return vec4(col, fillw(min(d, shadow), 0.16));
  }`,
});
