import { defineShape } from '../core/define.ts';

/** A scalloped bank. The flanks inflate after the first column of moisture arrives. */
export const sproutCloud = defineShape({
  name: 'sprout-cloud',
  about: 'A rain bank with a high sunlit crown, two swelling wings and a scalloped shelf of shade.',
  params: { wings: 1, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.0, 0.54);
    float w = p_wings;
    vec2 peak = q - vec2(-0.09 + p_lean, 0.113);
    vec2 shoulder = q - vec2(0.28*w, 0.035);
    vec2 left = q - vec2(-0.57*w, -0.075);
    vec2 right = q - vec2(0.625*w, -0.106);
    float crown = length(peak) - 0.337;
    float flank = min(length(left)-0.26*w, length(right)-0.239*w);
    float shelf = length(vec2(max(abs(q.x)-0.57*w,0.0),q.y+0.155*w)) - 0.19*w;
    float d = min(min(crown, length(shoulder)-0.28*w), min(flank,shelf));
    float scallop = min(length(peak-vec2(-0.05,0.14))-0.32, length(shoulder-vec2(0.015,0.125))-0.245*w);
    scallop = min(scallop, min(length(left-vec2(-0.02,0.103))-0.216*w, length(right-vec2(-0.03,0.092))-0.20*w));
    float shade = smoothstep(-0.024,0.005,scallop) * (1.0-smoothstep(-0.1,0.19,q.y));
    vec3 paint = mix(c0,c1,0.14+0.86*shade);
    float rim = smoothstep(-0.098,-0.042,d) * smoothstep(0.015,0.22,q.y-0.21*q.x);
    return vec4(inked(mix(paint,c2,rim),d*1.25),fillw(d,0.35));
  }`,
});
