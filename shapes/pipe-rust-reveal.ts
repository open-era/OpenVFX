import { defineShape } from '../core/define.ts';

export const coatedPipe = defineShape({
  name: 'coated-pipe', about: 'Enamelled pipe with raised ribbed couplings and a rolled steel lip.',
  params: { wear: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float collar = abs(x - 0.736);
    float band = 1.0 - smoothstep(0.08, 0.105, collar);
    float rim = 1.0 - smoothstep(0.018, 0.034, abs(x - 0.923));
    float r = 0.65 + 0.246 * band + 0.094 * rim;
    float y = uv.y/r;
    float d = max((x - 0.952)*2.8, abs(uv.y) - r);
    float arch = sqrt(max(0.0, 1.0-y*y));
    float lit = 0.15 + 0.53 * arch + 0.26*y;
    float seam = 1.0 - smoothstep(0.01, 0.024, abs(collar-0.075));
    float glint = 1.0 - smoothstep(0.075, 0.21, abs(y-0.51));
    float hair = 1.0 - smoothstep(0.02, 0.063, abs(y+0.74));
    vec3 body = mix(c1, c0, lit) * (0.5 + 0.48*arch);
    body = mix(body, c2, 0.7*glint + 0.29*hair);
    body = mix(body, mix(c1, c2, 0.15 + 0.56*lit + 0.27*glint), max(band, rim));
    body *= 1.0 - 0.68*seam - 0.31*(1.0-smoothstep(0.0,0.028,abs(x-0.624)));
    body *= 0.93 + 0.09*vnoise(uv*vec2(12.0,65.0) + p_wear);
    return vec4(inked(body,d), fillw(d,0.32));
  }`,
});

export const oxide = defineShape({
  name: 'pipe-oxide', about: 'Two pitted scars with a chipped enamel border and deep oxide pockets.',
  params: { first: 0, second: 0, pits: 0, width: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(3.1,1.0);
    vec2 tex = q + p_pits;
    float grain = vnoise(tex*24.0);
    float crust = 0.78*vnoise(tex*5.0) + 0.22*grain;
    float left = length((q-vec2(-0.55,0.19))*vec2(0.66/p_width,1.0)) - 0.42*p_first;
    float right = length((q-vec2(0.53,0.06))*vec2(0.62/p_width,0.87)) - 0.46*p_second;
    float d = min(left + 0.4*(1.0-p_first),right + 0.4*(1.0-p_second)) + (crust-0.49)*0.4;
    d = max(d,abs(uv.y)-0.643);
    float hole = smoothstep(0.58,0.72,crust);
    vec3 scale = mix(c1*0.52,c0*0.81,smoothstep(0.24,0.84,0.4*grain+0.6*crust));
    scale *= (0.94+0.24*uv.y)*(1.0-0.72*hole);
    scale = mix(scale,c2,0.76*smoothstep(-0.075,-0.035,d));
    return vec4(inked(scale,d),fillw(d,0.12));
  }`,
});

export const inspectionHammer = defineShape({
  name: 'inspection-hammer', about: 'Bevelled club hammer with a socket, striking face and wrapped handle.',
  params: { grip: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 h = uv + vec2(0.54,0.0);
    float y = abs(h.y);
    float cap = abs(y-0.39);
    float metal = max(abs(h.x)-0.195, y-0.35);
    metal = min(metal,max(max(abs(h.x)-0.249,cap-0.085),abs(h.x)+cap-0.303));
    float handle = max(abs(uv.x-0.21)-0.71, abs(uv.y)-p_grip);
    float grip = max(abs(uv.x-0.578)-0.326, abs(uv.y)-1.3*p_grip);
    float d = min(metal,min(handle,grip));
    float wrap = smoothstep(-0.15,0.24,sin(43.0*(uv.x+0.34*uv.y)));
    vec3 shade = mix(c0,c1,0.41-uv.y*2.2);
    shade = mix(shade, mix(c1,c0,0.12+0.31*wrap),fillw(grip,0.16));
    float bevel = 1.0-smoothstep(0.018,0.055,abs(h.x+0.136));
    vec3 head = mix(c1,c2,0.42-0.89*h.x+0.34*bevel);
    head *= 1.0-0.61*(1.0-smoothstep(0.01,0.03,abs(y-0.31)));
    head = mix(head,c1*0.43,fillw(length(h)-0.104,0.13));
    head = mix(head,c0,fillw(length(h)-0.061,0.08));
    shade = mix(shade,head,fillw(metal,0.18));
    return vec4(inked(shade,d),fillw(d,0.22));
  }`,
});
