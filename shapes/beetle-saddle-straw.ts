import { defineShape } from '../core/define.ts';

// Coordinates are in the mount's local frame, with the shell crown just below the pad.
export const packBeetle = defineShape({
  name: 'pack-beetle',
  about: 'Side view of a ridged wing case, scutellum, collar and bright-eyed beetle head.',
  params: { girth: 1, gaze: 0 },
  glsl: `float ovalB(vec2 q, vec2 r) {
    return (length(q / r) - 1.0) * min(r.x, r.y);
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv * 1.45;
    vec2 back = q - vec2(-0.27, -0.10);
    back.y /= p_girth;
    float abdomen = ovalB(back, vec2(0.96, 0.59));
    float lid = max(abdomen, -back.y - 0.18 + 0.20 * back.x * back.x);
    float collar = ovalB(q - vec2(0.53,-0.065), vec2(0.39,0.49));
    float head = ovalB(q - vec2(0.94,-0.14), vec2(0.39,0.355));
    float d = min(abdomen, min(head, collar));
    vec3 rgb = c1 * (0.34 + 0.32 * smoothstep(-0.60,0.0,back.y));
    float seam = back.y + 0.18 - 0.20 * back.x * back.x;
    float ridge = sin(24.0 * seam + 0.45 * back.x);
    vec3 shell = mix(c1,c0,clamp(0.55 + 0.74 * back.y + 0.09 * ridge,0.0,1.0));
    shell = mix(shell,c0,fillw(abs(seam - 0.05) - 0.022,0.04));
    float shine = ovalB(back - vec2(-0.55,0.22 + 0.64*(back.x+0.55)),vec2(0.20,0.045));
    shell = mix(shell,c2,0.82 * fillw(shine,0.06));
    rgb = mix(rgb,shell,fillw(lid,0.22));
    vec3 face = mix(c1*0.38,c0,0.32 + 0.30*smoothstep(-0.23,0.15,q.y));
    rgb = mix(rgb,face,fillw(head,0.15));
    vec3 neck = mix(c1*0.46,c0,0.74*smoothstep(-0.38,0.32,q.y));
    neck = mix(neck,c0,fillw(abs(collar+0.066)-0.026,0.06));
    rgb = mix(rgb,neck,fillw(collar,0.14));
    vec2 eye = q - vec2(1.037,-0.058);
    rgb = mix(rgb,c2,fillw(length(eye)-0.135,0.10));
    rgb = mix(rgb,c1*0.12,fillw(length(eye-vec2(0.025+p_gaze,0.002))-0.092,0.065));
    rgb = mix(rgb,c2,fillw(length(eye-vec2(0.046,0.04))-0.035,0.03));
    return vec4(inked(rgb,d/1.45),fillw(d/1.45,0.22));
  }`,
});

export const packSaddle = defineShape({
  name: 'pack-saddle',
  about: 'Dished saddle with a high cantle, raised pommel, piped edge and studded skirt.',
  params: { rise: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float rim = 0.29 + p_rise * pow(abs(x)/0.79, 3.0) - 0.055*x;
    float hem = -0.105 + 0.23*x*x;
    float skirt = max(abs(x)-0.74-0.15*y, max(hem-y, y-rim));
    float roll = max(abs(y-rim)-0.065, abs(x)-0.80);
    float cantle = length(uv-vec2(-0.80,0.335+p_rise))-0.095;
    float pommel = length(uv-vec2(0.79,0.25+p_rise))-0.103;
    float d = min(min(skirt,roll),min(cantle,pommel));
    vec3 leather = mix(c1*0.52,c0,0.52+0.42*smoothstep(hem,rim,y));
    float piping = abs(y-hem-0.072)-0.024;
    leather = mix(leather,c2,fillw(piping,0.04));
    float stud = length(vec2(abs(x)-0.56,y-hem-0.185))-0.043;
    leather = mix(leather,c2,fillw(stud,0.05));
    leather = mix(leather,c1*0.57,fillw(roll,0.07));
    leather = mix(leather,c2,fillw(min(cantle,pommel),0.08));
    return vec4(inked(leather,d),fillw(d,0.14));
  }`,
});
