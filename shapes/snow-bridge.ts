import { defineShape } from '../core/define.ts';

// Both profiles use the same cross section. The opening narrows with depth, while
// the outer faces get cut away at a steeper angle to leave two broken ice teeth.
export const glacierCut = defineShape({
  name: 'glacier-cut',
  about: 'A tapered glacial cleft with fluted, offset fracture planes on each wall.',
  params: { gap: 0.53, depth: 1.12, grain: 0.5, bend: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
    float h = (0.34 - uv.y) / p_depth;
    float side = sign(uv.x);
    float z = h + 0.14 * side + p_grain;
    float split = 0.20 * abs(fract(2.35*z)-0.5) - 0.05 + 0.08 * abs(fract(5.4*z)-0.5);
    float x = abs(uv.x - h * 0.065);
    float inner = p_gap * (1.0 - 0.82*h) + split;
    float outer = 0.889 - 0.29*h - 0.27*h*h + 0.032 * sin(z * 17.0);
    float bottom = 0.94 - 0.16 * abs(uv.x) + 0.072 * sin(uv.x*17.0 + p_grain*9.0);
    float t = min(1.0, abs(uv.x) / p_gap);
    float arch = (1.0 - t*t) * (1.0 - 0.42*t*t);
    float roof = 0.385 - p_bend*arch + 0.027*sin(11.0*uv.x+p_grain*7.0) + 0.014*sin(28.0*uv.x);
    float d = max(max(x - outer, (h-bottom)*p_depth), uv.y-roof);
    float plane = (x - inner) / max(0.12, outer - inner);
    float flutes = abs(fract(plane * 2.7 + 0.4*h + p_grain) - 0.5);
    float edge = 1.0 - smoothstep(0.0, 0.12, flutes);
    vec3 ledge = mix(c1, c0, 0.22 + 0.45*step(0.22,flutes));
    ledge = mix(ledge, c2, 0.43 * edge + 0.24 * step(0.74,plane));
    ledge *= (0.94 - 0.57*h) * (0.95 + side*0.05);
    vec3 deep = mix(c1, c0, 0.22 * smoothstep(0.08, 0.46, x)) * (0.36 - 0.23*h);
    vec3 rgb = mix(deep, ledge, smoothstep(-0.01, 0.01, x-inner));
    rgb = mix(rgb, c2, 0.56 * fillw(abs(x-inner-0.025) - 0.012, 0.05) * (1.0-h));
    return vec4(inked(rgb,d), fillw(d,0.32));
  }`,
});

export const snowShelf = defineShape({
  name: 'snow-shelf',
  about: 'A wind-packed snow bridge bending between fixed shoulders, with a fractured lower crust.',
  params: { gap: 0.53, thickness: 0.21, bend: 0.32, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float a = abs(x);
    float t = min(1.0, a / p_gap);
    float arch = (1.0 - t*t) * (1.0 - 0.42*t*t);
    float drift = 0.027 * sin(11.0*x + p_grain*7.0) + 0.014 * sin(28.0*x);
    float top = 0.32 + p_thickness + drift + 0.078*smoothstep(0.34,0.78,a) - p_bend*arch;
    float teeth = abs(fract(10.0*x+p_grain) - 0.5);
    float base = top - p_thickness * (1.02-0.21*arch) - 0.09*smoothstep(0.35,0.7,a);
    base -= 0.082 * (1.0-smoothstep(0.0,0.21,teeth)) * (0.6+0.4*sin(21.0*x));
    float rim = min(uv.y-base, top-uv.y);
    float d = max(-rim, a - 0.925 + 0.32*abs(uv.y - 0.43));
    float snow = (top - uv.y) / p_thickness;
    float lip = 0.53 + 0.085*sin(16.0*x) + 0.06*sin(40.0*x+p_grain);
    vec3 rgb = mix(c0, c1, 0.18*smoothstep(0.04,lip,snow));
    rgb = mix(rgb,mix(c1,c2,0.38),smoothstep(lip-0.025,lip+0.025,snow));
    rgb = mix(rgb,c2*0.56,0.82*fillw(uv.y-base-0.038,0.08));
    float fault = abs(a - p_gap*(0.69+0.06*sign(x)) + 0.03*abs(snow-0.42) - 0.012*sin(12.0*snow));
    float crack = fillw(fault - 0.012, 0.035) * (1.0-smoothstep(p_bend*1.7,p_bend*1.7+0.06,snow));
    rgb = mix(rgb,c2*0.52,crack);
    return vec4(inked(rgb,d*1.9), fillw(d,0.17));
  }`,
});
