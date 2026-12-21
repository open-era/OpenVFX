import { defineShape } from '../core/index.ts';

export const sandbagCourses = defineShape({
  name: 'sandbag-courses',
  about: 'Alternating courses of pinched, stitched sacks with a slumped middle and gathered ends.',
  params: { bags: 4, height: 1, course: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_height);
  if (abs(q.y + 0.07) > 0.43 || abs(q.x) > 0.91) return vec4(0.0);
  float row = clamp(floor((q.y + 0.4175) / 0.235),0.0,2.0);
  if (abs(row - p_course) > 0.5) return vec4(0.0);
  float count = p_bags - mod(row, 2.0);
  float pitch = (1.76 - 0.14 * row) / count;
  float cell = clamp(floor(q.x / pitch + count * 0.5), 0.0, count - 1.0);
  float tilt = fract((cell + 6.0 * row)*0.618 + PLAY)*2.0 - 1.0;
  float x = (q.x / pitch + count * 0.5 - cell - 0.5) * 2.0;
  float y = (q.y + 0.30 - row * 0.235) / 0.141 + 0.07*x*tilt + 0.07*(1.0-x*x);
  float end = abs(x);
  float pinch = smoothstep(0.54, 1.0, end);
  vec2 b = vec2(end * 0.97, abs(y) + pinch * 0.24) - vec2(0.59, 0.56);
  float sack = (length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.40) * 0.135;
  float d = min(sack, max(abs(end - 0.89) * pitch * 0.5 - 0.026, (abs(y) - 0.36 - 1.9 * (end - 0.89)) * 0.13));
  float crease = abs(abs(y + 0.05) - 0.31 * (1.0 - end));
  float seams = smoothstep(0.34,0.95,end) * (1.0 - smoothstep(0.015,0.115,crease));
  float shade = 0.65 + 0.23*y - 0.17*pinch + 0.055*tilt;
  float stitch = (1.0 - smoothstep(0.014,0.060,abs(y + 0.56 - 0.13*x*x))) * step(0.42,fract(x*8.0));
  vec3 paint = mix(c0, c1, 0.13 + 0.28*smoothstep(0.14,0.85,y)) * (shade - 0.26*seams - 0.22*stitch);
  paint = mix(paint,c2 * 0.52,0.67 * (1.0 - smoothstep(-0.68,0.08,y)));
  return vec4(inked(paint, d*2.5),fillw(d,0.13));
}`,
});

export const sandbagSheet = defineShape({
  name: 'sandbag-sheet',
  about: 'A pleated sheet drawn out over a crown of sacks, with a turned hem and punched eyelets.',
  params: { reach: 1, height: 1, folds: 5, gust: 0.08, drop: 0.34, phase: 0, hem: 0.067, crown: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_reach;
  float x = uv.x;
  float y = uv.y / p_height;
  if (x < -0.97 || x > -0.70 + 1.72*t || y > 0.49 || y < -0.55) return vec4(0.0);
  float s = (x + 0.86) / (1.72 * t);
  float f = clamp(s,0.0,1.0);
  float wave = p_phase + PLAY * 6.283;
  float flutter = p_gust * sin(9.0*x - wave) * (0.2 + 0.8*f);
  float ridge = 0.36 + 0.026*cos(13.0*x + 0.7) - 0.18*x*x*x*x + flutter * 0.45;
  if (p_crown > 0.5) {
    // The back fold spans the depth of the stack and follows the same leading edge.
    float back = smoothstep(-0.16,0.14,y);
    float end = max(-0.743-x, x+0.967-1.72*t-0.037*sin(wave));
    float edge = max(end + 0.025*back, max(-0.16-y, y-ridge+0.285));
    float crease = (x + 0.025*sin(wave+4.0*x) + 0.018*back) * p_folds * 3.14;
    vec3 fabric = mix(c1,c0,0.62 + 0.3*sin(crease));
    fabric = mix(fabric,c2,0.16+0.2*back);
    return vec4(inked(fabric,edge*3.5),fillw(edge,0.075));
  }
  float v = (ridge - y) / p_drop;
  if (v < -0.06 || v > 1.65) return vec4(0.0);
  float pleat = (x + 0.08*v*sin(x*4.0 + wave*0.24) + 0.025*sin(wave + 4.0*x)) * p_folds * 3.14;
  float lip = ridge - p_drop * (0.86 + 0.12*cos(5.0*x + 0.8) + 0.075*cos(pleat)) + 0.58*flutter - 0.055*f*f*f*f*f*t;
  float left = -0.86 + 0.09*(1.0 - v) - 0.025*sin(4.0*v);
  float right = -0.86 + 1.72*t - 0.085*(1.0 - v) + 0.037*sin(4.0*v + wave);
  float side = max(left-x,x-right);
  float d = max(side,max(y-ridge,lip-y));
  float edge = min(y-lip,-side);
  vec3 cloth = c0;
  if (edge < p_hem) {
    float hole = length(vec2((fract(s*5.0)-0.5)*0.344*t,y-lip-p_hem*0.5));
    cloth = mix(c1,c0,0.25 + 0.2*cos(pleat));
    cloth *= 0.57 + 0.37*smoothstep(0.006,0.028,edge);
    cloth = mix(cloth,c2,1.0-smoothstep(0.016,0.023,hole));
    cloth *= 0.19 + 0.81*smoothstep(0.006,0.012,hole);
  } else {
    float fold = 0.57 + 0.33*sin(pleat) + 0.12*cos(2.0*pleat + 0.8);
    cloth = mix(c1 * 0.78,c0,clamp(fold - v*0.23,0.0,1.0));
    float crest = smoothstep(0.72,0.99,sin(pleat-0.65)) * smoothstep(0.0,0.16,v) * (1.0 - smoothstep(0.32,0.95,v));
    cloth = mix(cloth,c2,0.36*crest + 0.32*(1.0-smoothstep(0.07,0.21,v)));
    cloth *= 0.81 + 0.17*smoothstep(0.25,0.40,v) - 0.19*smoothstep(0.74,1.0,v);
  }
  return vec4(inked(cloth,d*3.5),fillw(d,0.11));
}`,
});
