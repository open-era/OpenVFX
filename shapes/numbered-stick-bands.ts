import { defineShape } from '../core/define.ts';

export const counterStick = defineShape({
  name: 'counter-stick',
  about: 'A polished rod with a lit bevel and two ferrules.',
  params: { gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = abs(uv.y);
  float x = abs(uv.x);
  float collar = smoothstep(0.78, 0.80, h) * (1.0 - smoothstep(0.89, 0.90, h));
  float d = max((x - 0.61 - 0.17 * collar) * 0.12, h - 0.96 + 0.024*x*x);
  float ridge = 1.0 - smoothstep(0.02, 0.27, abs(uv.x + 0.26));
  float light = 0.18 + 0.37 * ridge + 0.24 * smoothstep(0.38, 0.62, uv.x);
  vec3 shaft = mix(c0, c1, light) * (0.46 + 0.31 * ridge);
  shaft = mix(shaft, c2, 0.52 * collar + 0.42 * smoothstep(0.93, 0.95, h));
  shaft = mix(shaft, c1, 0.68 * stroke(h - 0.84, 0.019));
  shaft += c1 * (0.36 * halo(abs(uv.y - p_gleam), 0.18));
  return vec4(inked(shaft, d*3.8), fillw(d, 0.09));
}`,
});

// The far arc is behind the stick. The near arc carries a travelling reflection,
// and its graduations bunch up as they turn away from the viewer.
export const counterBand = defineShape({
  name: 'counter-band',
  about: 'A curved luminous scale with a rolled edge and a moving glint.',
  params: { back: 0, bend: 0.16, half: 0.21, sweep: 0, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.78;
  float arc = sqrt(max(0.0, 1.0 - x*x));
  float mid = p_bend * arc * (2.0*p_back-1.0);
  float y = uv.y - mid;
  float w = p_half * mix(1.0, 0.31, p_back);
  vec2 border = vec2(abs(uv.x) - 0.78, abs(y) - w);
  float bevel = 0.33*w;
  vec2 corner = border + vec2(bevel);
  float d = length(max(corner,vec2(0.0))) + min(max(corner.x,corner.y),0.0) - bevel;
  float rim = 1.0 - smoothstep(0.66, 0.78, abs(y)/w);
  float gleam = halo(abs(x - p_sweep), 0.17);
  vec3 body = mix(c1, c0, 0.22 + 0.68*arc);
  body *= 0.53 + 0.26*arc + 0.18*y/w;
  float tick = abs(fract(asin(clamp(x, -1.0, 1.0))*3.2 + 0.5) - 0.5);
  float marks = (1.0-smoothstep(0.055, 0.12, tick)) * step(0.31, abs(x)) * step(abs(y), w*0.37);
  body = mix(c2, body, rim);
  body = mix(body, c2, max(marks, 0.66 * gleam) * (1.0-p_back));
  body *= (1.0-0.32*p_back) * p_shine;
  float haze = EDGE * 0.68 * halo(max(d,0.0), 0.16) * p_shine;
  return vec4(mix(c0, inked(body, d*2.5), fillw(d,0.15)), max(fillw(d,0.15),haze));
}`,
});

export const counterDigit = defineShape({
  name: 'counter-digit',
  about: 'A single luminous tally numeral cut into an enamel shield.',
  params: { digit: 1 },
  glsl: `float segmentD(vec2 p, vec2 a, vec2 b) {
  vec2 dir = b - a;
  return length(p - a - dir * clamp(dot(p-a,dir) / dot(dir,dir),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float plate = max(max(q.x - 0.77, q.y - 0.92), q.x + q.y - 1.4);
  float d;
  if (p_digit < 1.5) {
    d = min(segmentD(uv,vec2(-0.26,0.32),vec2(0.04,0.55)),segmentD(uv,vec2(0.04,0.55),vec2(0.04,-0.55)));
    d = min(d,segmentD(uv,vec2(-0.26,-0.55),vec2(0.31,-0.55)));
  } else if (p_digit < 2.5) {
    d = min(segmentD(uv,vec2(-0.32,0.55),vec2(0.32,0.55)), segmentD(uv,vec2(0.32,0.55),vec2(0.32,0.18)));
    d = min(d,segmentD(uv,vec2(0.32,0.18),vec2(-0.32,-0.43)));
    d = min(d,segmentD(uv,vec2(-0.32,-0.43),vec2(-0.32,-0.55)));
    d = min(d,segmentD(uv,vec2(-0.32,-0.55),vec2(0.32,-0.55)));
  } else if (p_digit < 3.5) {
    vec2 folded = vec2(uv.x,q.y);
    d = min(segmentD(folded,vec2(-0.31,0.55),vec2(0.22,0.55)),segmentD(folded,vec2(0.22,0.55),vec2(0.34,0.36)));
    d = min(d,segmentD(folded,vec2(0.34,0.36),vec2(0.21,0.0)));
    d = min(d,segmentD(uv,vec2(-0.14,0.0),vec2(0.21,0.0)));
  } else {
    d = min(segmentD(uv,vec2(0.2,0.55),vec2(0.2,-0.55)),segmentD(uv,vec2(0.08,0.55),vec2(-0.38,-0.15)));
    d = min(d,segmentD(uv,vec2(-0.38,-0.15),vec2(0.38,-0.15)));
  }
  float luminance = 0.3*c0.r + 0.6*c0.g + 0.1*c0.b;
  float paleDigit = smoothstep(0.32,0.58,luminance);
  vec3 tint = c2 + c1;
  vec3 brightPlate = sqrt(tint / max(0.001,max(tint.r,max(tint.g,tint.b))));
  vec3 enamel = mix(mix(brightPlate,c1*0.16,paleDigit), c2, smoothstep(-0.13,-0.075,plate));
  vec3 digit = mix(enamel, c0 * mix(0.21,1.0,paleDigit), fillw(d - max(0.123,PIXEL*0.54),0.24));
  return vec4(inked(digit,plate*2.0),fill(plate));
}`,
});
