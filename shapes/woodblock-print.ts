import { defineShape } from '../core/define.ts';

// Sample once per short, staggered gouge rather than blurring across the marks.
export const blockFacets = defineShape({
  name: 'woodblock-facets',
  about: 'Short staggered cuts hold a single scene colour along the grain.',
  warp: true,
  params: { cut: 0.021, tilt: 0.07, phase: 1 },
  glsl: `vec2 warp(vec2 uv) {
    vec2 q = uv * vec2(ASPECT, 1.0);
    float bow = p_tilt * q.x + 0.026 * sin(5.0*q.x + p_phase);
    float row = floor((q.y - bow) / p_cut);
    float shift = fract(row * 0.618 + p_phase);
    float stride = 1.4 * min(p_cut, 0.029);
    float x = (floor(q.x / stride + shift) + 0.5 - shift) * stride;
    float y = (row + 0.5) * p_cut + p_tilt*x + 0.026*sin(5.0*x + p_phase);
    return 0.5 * (vec2(x,y) - q);
  }`,
});

// The colour plates and key block share one cut. Only the pigment slips out of register.
const grain = `float cutLine(vec2 q) {
  vec2 d = (q - vec2(p_knot, -0.13)) * vec2(0.83, 2.6);
  float ring = dot(d,d);
  return q.y - p_tilt*q.x + 0.11*sin(3.2*q.x + p_phase + 1.4*q.y)
    + 0.038*sin(7.6*q.x - 2.0*q.y + p_phase) + 0.36*exp(-ring*2.1)
    + 0.023*(vnoise(q*vec2(14.0,28.0) + p_phase) - 0.5);
}`;
const block = { phase: 1, tilt: 0.07, knot: 0.5, bands: 4.5 };

export const blockPlates = defineShape({
  name: 'woodblock-plates',
  about: 'Three overlapping spot inks laid down in flat, long-grained bands.',
  params: { ...block, slip: 0.014 },
  glsl: `${grain}
  vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(ASPECT, 1.0);
    float line = cutLine(q + vec2(p_slip, -p_slip)) * p_bands;
    float i = mod(floor((line + 1.5) / 3.0), 3.0);
    vec3 pigment = i < 1.0 ? c0 : (i < 2.0 ? c1 : c2);
    float edge = max(abs(uv.x),abs(uv.y));
    float pressure = 0.46 + 0.54*smoothstep(0.36,0.98,edge);
    return vec4(pigment, pressure);
  }`,
});

export const blockKey = defineShape({
  name: 'woodblock-key',
  about: 'Tapering ink contours with a second fine cut and a worn edge rule.',
  params: { ...block, width: 0.013, margin: 0.05 },
  glsl: `${grain}
  vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(ASPECT, 1.0);
    float line = cutLine(q) * p_bands;
    float dist = (fract(line) - 0.5) / p_bands;
    float weight = vnoise(vec2(q.x*4.0+p_phase, floor(line)*2.3));
    float w = p_width * (0.28 + weight*1.5);
    float rim = min((1.0-abs(uv.x))*ASPECT,1.0-abs(uv.y)) - p_margin;
    rim += 0.009*(vnoise(q*32.0 + p_phase)-0.5);
    float key = stroke(dist, w) * (0.3 + 0.7*weight);
    float nick = stroke(dist - 2.0*w, 0.36*w) * smoothstep(0.42,0.72,weight);
    float rule = max(stroke(rim, p_width*1.5), 0.7*stroke(rim-0.028,p_width*0.48));
    float relief = PIXEL > 0.0 ? 0.4 : 1.0;
    vec3 ink = mix(c0,c1,0.55*nick) * (0.62 + 0.18*weight);
    return vec4(ink, max(rule,relief*max(key,nick)));
  }`,
});

export const blockFibres = defineShape({
  name: 'woodblock-fibres',
  about: 'Broken paper slivers where the ridges of the block took less ink.',
  params: { ...block, cut: 0.021 },
  glsl: `${grain}
  vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(ASPECT, 1.0);
    float row = cutLine(q) / p_cut;
    vec2 site = vec2(q.x*0.16/p_cut + p_phase, floor(row));
    float dry = smoothstep(0.54,0.85,vnoise(site));
    float fibre = stroke((fract(row)-0.5)*p_cut, p_cut*(0.12+0.35*dry));
    vec3 paint = mix(c0, c1, step(0.5,fract(site.y*0.37)));
    return vec4(paint, fibre*dry*(PIXEL > 0.0 ? 0.42 : 0.82));
  }`,
});
