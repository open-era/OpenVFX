import { defineShape } from '../core/define.ts';

// The crust turns beneath a fixed light. Only its broken outer edge moves the silhouette.
export const packedSnow = defineShape({
  name: 'packed-snow-roll',
  about: 'Rolling patches of compressed snow under a scalloped cap of loose powder.',
  params: { angle: 0, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float ca = cos(p_angle);
    float sa = sin(p_angle);
    vec2 q = vec2(ca*uv.x - sa*uv.y, sa*uv.x + ca*uv.y);
    vec2 cell = q * 4.3 + PLAY * 12.0;
    float patchy = vnoise(cell);
    float grit = vnoise(cell * 3.6);
    float snow = (patchy - 0.5) + 0.38 * (grit - 0.5);
    float d = length(uv) - 0.90 - 0.065 * p_grain * snow;
    float z = sqrt(max(0.0, 1.0 - dot(uv, uv) / 0.81));
    float key = dot(uv, vec2(-0.46, 0.74)) + 0.54*z + 0.54 * snow * p_grain;
    float pen = 0.025 + 0.16*EDGE;
    vec3 ice = mix(c2, c1, smoothstep(-0.21-pen, -0.21+pen, key));
    ice = mix(ice, c0, smoothstep(0.36-pen, 0.36+pen, key));
    float flake = smoothstep(0.70,0.79,grit) * smoothstep(-0.52,0.26,key);
    ice = mix(ice, c0, flake);
    ice = mix(ice, c1, 0.64 * smoothstep(0.73,0.88,patchy) * p_grain);
    return vec4(inked(ice, d), fillw(d, 0.42));
  }`,
});

export const rimeFern = defineShape({
  name: 'snowball-rime-fern',
  about: 'A six-pointed crystal with a fork near the tip of each arm.',
  params: { stem: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    if (q.y > 0.57735*q.x) q = vec2(0.5*q.x + 0.866025*q.y, abs(0.866025*q.x - 0.5*q.y));
    float stem = max(q.y - p_stem, q.x - 0.89);
    vec2 b = q - vec2(0.42, 0.0);
    vec2 axis = vec2(0.66,0.75);
    float fork = length(b - axis * clamp(dot(b,axis),0.0,0.37)) - p_stem * 0.82;
    float d = min(stem,fork);
    return vec4(mix(c0, c1, smoothstep(0.2,0.9,q.x)), fillw(d,0.18));
  }`,
});
