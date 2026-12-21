import { defineShape } from '../core/define.ts';

// The glove is palm-in, with the thumb folded over the first two knuckles.
export const glovedForearm = defineShape({
  name: 'gloved-forearm',
  about: 'Clenched glove, wrist seam and a tapered sleeve, in arm-local coordinates.',
  params: { reach: 2, radius: 0.44 },
  glsl: `float cuffBox(vec2 q, vec2 h, float r) {
  vec2 a = abs(q) - h + r;
  return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.15,1.25);
  float r = p_radius;
  float x = q.x + 0.5 * p_reach;
  float y = q.y / r;
  float t = clamp(x / p_reach, 0.0, 1.0);
  float w = 0.57 + 0.39 * t + 0.065 * sin(3.14159 * t);
  float arm = cuffBox(vec2(x - p_reach * 0.5, q.y), vec2(p_reach * 0.5 + 0.16, r * w), 0.135);
  float plane = y / w + 0.16 * sin(4.0*t);
  vec3 col = mix(c0, c1, 0.08 + 0.32 * smoothstep(-0.6, 0.55, plane));
  col = mix(col, c1, 0.54 * smoothstep(0.53, 0.58, plane));
  col *= 1.0 - 0.32 * (1.0 - smoothstep(-0.65, -0.56, plane));
  float cuff = cuffBox(vec2(x + 0.112, q.y), vec2(0.092, r * 0.665), 0.04);
  float d = min(arm, cuff);
  if (cuff < 0.0) col = mix(c0, c2, abs(x + 0.115) < 0.026 ? 0.88 : 0.14);
  vec2 palm = vec2(x + 0.425, q.y - 0.025);
  float hand = cuffBox(palm, vec2(0.262, 0.735*r), 0.13);
  vec3 leather = mix(c0, c1, smoothstep(-0.72, 0.7, y)*0.6);
  if (hand < 0.0) col = leather;
  d = min(d, hand);
  for (int j=0; j<4; j++) {
    float k = float(j);
    vec2 v = vec2(x + 0.55 + 0.04*sin(k), q.y - r * (0.55 - 0.358*k));
    float finger = cuffBox(v, vec2(0.165 - 0.012*k, r*0.198), r*0.135);
    if (finger < 0.0) {
      col = mix(c0, c1, 0.12 + 0.62*smoothstep(-0.07, 0.065, v.y));
      col = mix(col, c2, 0.47 * (1.0 - smoothstep(0.012, 0.023, abs(v.x + 0.082))) * smoothstep(0.01, 0.05, v.y));
      if (finger > -0.014) col = 0.57*c0;
    }
    d = min(d, finger);
  }
  vec2 a = vec2(x + 0.365, q.y - 0.53*r);
  vec2 b = vec2(0.76*a.x + 0.65*a.y, 0.76*a.y - 0.65*a.x);
  float thumb = cuffBox(b, vec2(0.232, r*0.278), 0.089);
  if (thumb < 0.0) col = thumb > -0.018 ? 0.53*c0 : mix(c0,c1,0.48+0.45*smoothstep(-0.04,0.035,b.y));
  d = min(d, thumb);
  return vec4(inked(col,d*1.65), fillw(d/2.15,0.12));
}`,
});

// Project alternate half turns on either side of the sleeve. The same phase
// drives the cut end and the lay of the fibres, so neither slides on a set turn.
export const climbingCord = defineShape({
  name: 'climbing-cord',
  about: 'A climbing helix with twisted strands and a rounded leading end.',
  params: { reach: 2, radius: 0.44, count: 4, width: 0.14, head: 0, slack: 0.1, phase: 0, back: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.15,1.25);
  float pitch = p_reach / p_count;
  float side = 1.0 - 2.0*p_back;
  float best = 10.0;
  vec3 col = c0;
  for (int j=0; j<6; j++) {
    float n = float(j) + p_back*0.5;
    if (n < p_count && n < p_head) {
      vec2 turn = vec2(n,n+0.5);
      vec2 t = turn/p_count;
      vec2 w = 0.57 + 0.39*t + 0.065*sin(3.14159*t);
      vec2 rad = w*p_radius + 0.16*p_width + p_slack*smoothstep(vec2(-0.65),vec2(0.0),turn-p_head);
      float f = clamp((rad.x + side*q.y)/(rad.x+rad.y), 0.0, min(1.0,2.0*(p_head-n)));
      float bow = 4.0*f*(1.0-f);
      float x = (n + 0.5*f)*pitch - 0.5*p_reach - side*0.24*p_radius*bow;
      float y = side * mix(-rad.x,rad.y,f);
      float slope = (pitch*0.5 - side*0.96*p_radius*(1.0-2.0*f))/(rad.x+rad.y);
      float z = (q.x-x) * inversesqrt(1.0+slope*slope);
      float across = z / p_width;
      float twist = (n*2.0+f)*8.0 + side*across*0.74 + p_phase;
      float ridge = 0.5 + 0.5*cos(6.283185*twist);
      float endBand = (p_count-n < 0.75 && f > 0.76 && f < 0.95) ? 1.0 : 0.0;
      float d = length(vec2(z,q.y-y)) - p_width*(0.46 + 0.045*ridge + 0.10*endBand);
      if (d < best) {
        best = d;
        float shade = smoothstep(-0.48,0.15,across) * (1.0-smoothstep(0.24,0.5,across));
        col = mix(c0,c1,0.21+0.75*shade);
        col *= 0.58 + 0.42*smoothstep(0.01,0.25,ridge);
        col = mix(col,c2,0.86*smoothstep(0.54,0.92,ridge)*shade);
        col = mix(col,mix(c0,c2,shade),endBand);
        col *= 0.72 + 0.28*bow;
      }
    }
  }
  return vec4(inked(col,best*2.35),fillw(best/2.15,0.042));
}`,
});
