import { defineShape } from '../core/define.ts';

// Clods and cut straw share a fixed seed so the sunlight moves, not the dirt.
export const threshingFloor = defineShape({
  name: 'threshing-floor', about: 'A ragged patch of compacted soil strewn with short stalks.',
  params: { seed: 1, litter: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv + vec2(p_seed, 3.17);
    float earth = vnoise(p * 5.0) * 0.6 + vnoise(p * 12.0) * 0.4;
    float grit = vnoise(p * 45.0);
    float d = length(uv) - 0.84 - (earth - 0.5) * 0.21 - (grit - 0.5) * 0.058;
    float value = 0.36 + 0.33 * earth + 0.18 * grit;
    float clods = smoothstep(0.48,0.65,earth + 0.09*(grit-0.5));
    vec3 soil = mix(mix(c0,c1,0.74),mix(c1,c2,0.77),clods) * value;
    vec2 grid = p * 8.0;
    vec2 cell = floor(grid);
    float h = hash21(cell);
    vec2 q = fract(grid) - 0.5 + 0.32 * (vec2(hash21(cell+1.1),hash21(cell+2.3))-0.5);
    float a = 6.28 * hash21(cell + 3.7);
    vec2 axis = vec2(cos(a),sin(a));
    float line = length(q - axis * clamp(dot(q,axis),-0.3,0.3));
    float straw = fillw(line * 0.125 - 0.010, 0.023) * step(h,p_litter);
    float pebble = fillw((length(q * vec2(1.0,1.6)) - 0.14) * 0.125,0.025) * step(0.75,h);
    soil = mix(soil, c1 * 0.31, pebble);
    soil = mix(soil, c2 * 0.91, straw);
    return vec4(inked(soil,d),fillw(d,0.19));
  }`,
});

export const rickShadow = defineShape({
  name: 'rick-shadow', about: 'The broad footprint narrows to a fraying crown along the direction of the sun.',
  params: { bearing: 1, reach: 0.7, foot: 0.29, seed: 1, shade: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 ray = vec2(sin(p_bearing),-cos(p_bearing));
    float x = dot(uv,ray);
    float y = dot(uv,vec2(-ray.y,ray.x));
    float t = clamp(x/p_reach,0.0,1.0);
    float skirt = length(vec2(min(x,0.0),y)) - p_foot;
    float tuft = vnoise(vec2(62.0*y + p_seed, 11.0*x)) - 0.5;
    float body = p_foot * (1.0 - 0.78 * t * t);
    float edge = max(skirt, length(vec2(max(x-p_reach,0.0), y)) - body);
    edge += tuft * (0.012 + t * 0.055);
    float cover = fillw(edge,0.07 + 0.16*t);
    vec3 umbra = mix(c0,c1,0.28 + 0.23*t) * (1.04 - p_shade + 0.08*t);
    return vec4(umbra,cover * (0.92 - 0.19*t));
  }`,
});

export const strawStack = defineShape({
  name: 'straw-stack', about: 'Overlapping straw thatch for a host without solid geometry.',
  params: { seed: 1, sun: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = clamp((uv.y+0.82)*0.59,0.0,1.0);
    float curve = 0.8 - 0.64*t*t;
    float strand = vnoise(vec2(uv.x*31.0/(1.1-0.45*t)+p_seed,t*5.0));
    float d = max(abs(uv.x)-curve,abs(uv.y)-0.81) + (strand-0.5)*0.13;
    vec3 hay = mix(c1,c0,clamp(0.4+t*0.5-uv.x*p_sun*0.5,0.0,1.0));
    return vec4(inked(mix(hay,c2,smoothstep(0.56,0.84,strand)),d),fillw(d,0.18));
  }`,
});
