import { defineShape } from '../core/define.ts';

export const candleNight = defineShape({
  name: 'holly-candle-night',
  about: 'Room light falls away at the edges, leaving a pool of reflected light near the wick.',
  params: { radius: 1, heat: 1, tinted: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) * 1.93;
    float d = length(q - vec2(0.0, 0.54)) / p_radius;
    float pool = exp(-2.6*d*d);
    vec3 night = mix(c1, c2, 0.28) * (0.023 + 0.06*pool);
    vec3 spill = c0 * (0.41 * pool + 0.045 * exp(-0.7*d*d)) * p_heat;
    // A supplied palette paints the room itself, from the outer shade to the candle's reflection.
    vec3 walls = mix(c2, c1, smoothstep(0.62,1.55,d));
    vec3 tint = mix(walls * (0.49 + 0.18*pool), c0*p_heat, exp(-1.9*d*d));
    return vec4(mix(night + spill, tint, p_tinted), 1.0 - 0.12*pool);
  }`,
});

export const winterWax = defineShape({
  name: 'holly-candle-wax',
  about: 'Pillar with an elliptical melt pool, a charred wick and wax that has run down the front.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv;
    float x = p.x;
    float rim = sqrt(max(0.0, 1.0 - x*x/0.72));
    float side = max(abs(x)-0.85, abs(p.y+0.14)-0.63-0.115*rim);
    float top = length(vec2(x, (p.y-0.49)*6.9)) - 0.85;
    float wick = max(abs(x+0.21*(p.y-0.5))-0.048,abs(p.y-0.62)-0.15);
    float d = min(side, wick);
    float drip = min(length(vec2(x+0.48, min(p.y-0.03,0.0)))-0.113,
                     length(vec2(x-0.32, min(p.y-0.19,0.0)))-0.085);
    float collar = min(0.22 - p.y + 0.042*sin(9.0*x), drip);
    float light = (0.57 + 0.36*rim - 0.16*x) * p_heat;
    vec3 wax = mix(c1*0.35, c0, smoothstep(-0.92,0.6,p.y+0.18*rim)) * light;
    wax = mix(wax, mix(c0,c2,0.32)*light, fillw(collar,0.16));
    wax = mix(wax, mix(c2,c0,0.58)*p_heat, fillw(top,0.2));
    wax = mix(wax, c1*0.14, fillw(wick,0.07));
    return vec4(inked(wax,d*1.65),fillw(d,0.42));
  }`,
});

export const winterLeaf = defineShape({
  name: 'holly-candle-leaf',
  about: 'A folded holly blade with three pairs of prickles and a candlelit midrib.',
  params: { bend: 0, heat: 1, flip: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float s = clamp((uv.x+0.94)/1.88,0.0,1.0);
    float y = (uv.y - p_bend*sin(3.14159*s))*p_flip;
    float arch = sin(3.14159*s);
    float tooth = abs(fract(4.0*s + y*0.042)-0.5)*2.0;
    float span = 0.7*pow(max(arch,0.0),0.69) + 0.18*sin(6.28318*s);
    float edge = span*(0.68+0.56*tooth*tooth);
    float d = max(abs(uv.x)-0.94,abs(y)-edge);
    float rib = abs(y)-0.036*(1.0-s*0.8);
    float veins = abs(fract(s*4.0-abs(y)*0.48+0.29)-0.5)-0.033;
    float light = p_heat * (0.84-0.66*s + 0.19*smoothstep(0.0,0.15,y));
    vec3 blade = mix(c1*0.29,c0,0.54+0.4*step(0.0,y))*light;
    blade = mix(blade,c2*light,0.72*fillw(min(rib,veins),0.045));
    float glint = smoothstep(-0.12,0.0,d)*smoothstep(0.0,0.25,y);
    blade = mix(blade,c2,0.67*glint*p_heat);
    return vec4(inked(blade,2.0*d),fillw(d,0.33));
  }`,
});

export const winterBerry = defineShape({
  name: 'holly-candle-berry',
  about: 'A glossy round berry with a little reflected flame on its shoulder.',
  params: { heat: 1, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float d = length(uv)-0.89;
    vec2 q = uv-vec2(p_glint,0.37);
    float reflection = length(q*vec2(1.0,1.25))-0.18;
    vec3 fruit = mix(c1*0.34, c0, 1.0-smoothstep(0.3,1.38,length(q)));
    fruit = mix(fruit,c2,fillw(reflection,0.17));
    return vec4(inked(fruit*p_heat,d),fill(d));
  }`,
});

export const vigilFlame = defineShape({
  name: 'holly-candle-flame',
  about: 'A pointed tongue of fire with a pear-shaped luminous heart and a bending tip.',
  params: { lean: 0 },
  glsl: `vec4 shape(vec2 a) {
    // Leave a little empty margin above and below the drawn tongue inside its quad, so a quad-edge sample
    // (which rounds to a pixel centre near the border) never lands on the glow or the flame itself.
    vec2 uv = vec2(a.x, a.y * 1.15);
    float h = clamp((uv.y+0.85)/1.7,0.0,1.0);
    float x = uv.x-p_lean*h*h;
    float span = 1.52*sqrt(h)*(1.0-h);
    float d = max(abs(x)-span,abs(uv.y)-0.85);
    float heart = length(vec2(x*1.3,(uv.y+0.37)*0.95))-0.39;
    // Material order for the fire volume: c0 hot core, c1 body, c2 cooling shade.
    vec3 fire = mix(c2,c1,0.68+0.32*smoothstep(-0.86,0.28,uv.y));
    fire = mix(fire,c0,fillw(heart,0.4));
    float glow = 0.48*EDGE*halo(max(0.0,d),0.19)*(1.0-smoothstep(0.84,0.99,length(uv)));
    return vec4(inked(fire,d*1.8),max(fillw(d,0.5),glow));
  }`,
});
