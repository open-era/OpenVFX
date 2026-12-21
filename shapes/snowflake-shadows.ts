import { defineShape } from '../core/define.ts';

// Fold six arms onto one axis. The two tines are mirrored across that axis.
const crystal = `
float frostDistance(vec2 point, float weight) {
  vec2 q = abs(point);
  if (q.y > q.x * 0.57735027) q = vec2(dot(q,vec2(0.5,0.8660254)), abs(dot(q,vec2(-0.8660254,0.5))));
  float stem = length(q - vec2(min(q.x,0.85),0.0)) - weight;
  vec2 a = q - vec2(0.43,0.0);
  vec2 tine = vec2(0.65,0.76);
  float fork = length(a - tine * clamp(dot(a,tine),0.0,0.35)) - weight * 0.78;
  return min(min(stem,fork),length(q)-weight*2.4);
}`;

export const frostLetter = defineShape({
  name: 'frost-letter',
  about: 'Seven rows of sliding crystal shadows, each row carrying five bits of a letter.',
  params: { r0: 0, r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, r6: 0,
    spread: 0, turn: 0, scale: 0.6, cast: 0.2, phase: 0, melt: 0 },
  glsl: `${crystal}
vec4 shape(vec2 uv) {
  vec2 p = uv * 6.0;
  float shade = 10.0;
  float face = 10.0;
  float ice = 0.0;
  for (int i=0; i<7; i++) {
    float bits = i==0 ? p_r0 : i==1 ? p_r1 : i==2 ? p_r2 : i==3 ? p_r3 : i==4 ? p_r4 : i==5 ? p_r5 : p_r6;
    float row = float(i);
    float wave = p_phase + row*2.39;
    vec2 q = p - vec2(sin(wave)*p_spread,3.0-row + cos(wave)*p_spread*0.64);
    float col = clamp(floor(q.x+2.5),0.0,4.0);
    float bit = mod(floor(bits/exp2(4.0-col)),2.0);
    if (bit > 0.5) {
      float seed = sin(wave+col*3.73);
      float radius = p_scale * (1.0+0.06*seed) * max(0.0,1.0-p_melt*(1.2+0.19*seed));
      vec2 v = q - vec2(col-2.0,0.14*p_spread*seed);
      mat2 spin = rot2(p_turn*seed+wave+col*1.2);
      float s = max(radius,0.001);
      // A narrow arm can land between art pixels. Keep a central facet in each cell.
      float facet = min(0.79,0.45+PIXEL*2.6);
      float d = min(frostDistance(spin*v/s,0.185)*s,length(v)-s*facet);
      float front = frostDistance(spin*(v+vec2(p_cast,-p_cast))/s,0.115)*s;
      if (front < face) ice = 0.5 + 0.5*seed;
      face = min(face,front);
      shade = min(shade,d);
    }
  }
  float d = min(face,shade)/6.0;
  float lit = smoothstep(-0.035,0.015,-face);
  vec3 frost = mix(c1,c2,smoothstep(0.22,0.78,ice));
  vec3 shadow = mix(c0,inked(c0,d*1.9),0.6);
  return vec4(mix(shadow,frost,lit),fillw(d,0.035));
}`,
});

export const snowSeal = defineShape({
  name: 'snow-seal', about: 'A forked six-point crystal with a faceted centre and a displaced silhouette.',
  params: { cast: 0.12, weight: 0.067 },
  glsl: `${crystal}
vec4 shape(vec2 uv) {
  vec2 q = uv*1.25;
  vec2 offset = vec2(p_cast,-p_cast);
  float face = frostDistance(q+offset,p_weight);
  float shade = frostDistance(q,p_weight*1.35);
  float d = min(face,shade)/1.25;
  vec3 bright = mix(c1,c2,smoothstep(0.28,0.82,length(q+offset)));
  return vec4(inked(mix(c0,bright,fillw(face,0.08)),d*2.0),fillw(d,0.13));
}`,
});
