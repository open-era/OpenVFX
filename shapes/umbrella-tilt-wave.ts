import { defineShape } from '../core/define.ts';

// Orthographic view of a half ellipsoid. Invert the pitched meridian at
// each x to recover the front surface and keep the sewn gores on the cloth.
export const tiltCanopy = defineShape({
  name: 'tilt-canopy',
  about: 'A pitched umbrella with radial fabric panels, a piped scalloped hem and a ferrule.',
  params: { pitch: 0.16, rise: 0.78, fluting: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.16;
    float halfChord = sqrt(max(0.0, 1.0 - q.x*q.x));
    float a = cos(p_pitch) * p_rise;
    float b = sin(p_pitch);
    float h = length(vec2(a,b));
    float top = length(vec2(q.x, q.y/h)) - 1.0;
    float z = max(0.0, (a*sqrt(max(0.0, h*h*halfChord*halfChord - q.y*q.y)) - b*q.y) / (h*h));
    float az = atan(q.x, max(z, 0.0001));
    float panel = abs(az) * 1.9098593;
    float rib = abs(fract(panel) - 0.5);
    float hem = -b*halfChord + p_fluting*(1.0-pow(2.0*rib, 2.0));
    float cloth = max(top, hem - q.y);
    float pole = length(vec2(q.x, q.y-clamp(q.y,a-0.04,a+0.115))) - 0.039;
    float d = min(cloth,pole);
    vec3 paint = mix(c0, c1, step(0.5, panel));
    paint = mix(paint, c2, step(1.5,panel));
    float shine = clamp(0.54 + 0.41*q.y/h - 0.25*q.x + 0.16*z, 0.32, 1.0);
    paint *= mix(0.94,shine,smoothstep(0.1,0.55,EDGE));
    float piping = max(stroke(rib*max(0.05,length(vec2(q.x,z))),0.038),stroke(q.y-hem-0.044,0.05));
    paint = mix(paint, c2, 0.82*piping);
    paint = mix(paint,c1,step(pole,cloth));
    return vec4(inked(paint,d*1.3),fillw(d,0.34));
  }`,
});

export const tiltHandle = defineShape({
  name: 'tilt-handle',
  about: 'A slender umbrella shaft fitted with a curved grip and a collar.',
  params: { length: 1.03 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.52;
    float shaft = length(vec2(q.x,q.y-clamp(q.y,-p_length,0.32))) - 0.061;
    vec2 p = q - vec2(-0.183,-p_length);
    float hook = abs(length(p)-0.183);
    if (p.y > 0.0) hook = length(vec2(abs(p.x)-0.183, p.y));
    float grip = min(hook,length(vec2(q.x,p.y-clamp(p.y,0.0,0.21)))) - 0.084;
    float d = min(shaft,grip);
    vec3 paint = mix(c0,c1,step(grip,shaft));
    paint = mix(paint,c2,stroke(p.y-0.17,0.058));
    return vec4(inked(paint,d*2.5),fillw(d,0.085));
  }`,
});
