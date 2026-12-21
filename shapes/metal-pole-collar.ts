import { defineShape } from '../core/index.ts';

// Orthographic view from 30 degrees above the shaft. The circular sections share
// the same projection as the compression ring, with the near side below centre.
export const collarPole = defineShape({
  name: 'collar-pole',
  about: 'Hollow metal post with a rolled lip and a long reflected stripe.',
  params: { radius: 0.43, length: 1.15, shine: -0.35 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / p_radius;
    float z = sqrt(max(0.0, 1.0 - x*x));
    float cap = length(vec2(uv.x, (abs(uv.y) - p_length)*2.0)) - p_radius;
    float d = abs(uv.y) > p_length ? cap * 0.5 : abs(uv.x) - p_radius;
    float lip = length(vec2(uv.x, (uv.y - p_length)*2.0))/p_radius;
    float ridge = uv.y + z*p_radius*0.5;
    float gloss = abs(x - p_shine);
    vec3 metal = mix(c1, c0, smoothstep(-0.15, 0.98, z - x*0.48));
    metal = mix(metal, c2, 0.83*(1.0-smoothstep(0.075,0.21,gloss)) + 0.34*step(0.87,x));
    metal *= 0.62 + 0.38*smoothstep(0.01, 0.12, ridge + p_length);
    metal *= 1.0 - 0.3*stroke(ridge + p_length - 0.11, 0.024);
    if (lip < 1.0) {
      metal = mix(c0, c2, 0.53 - 0.43*x);
      if (lip < 0.74) metal = mix(c1*0.25, c1, smoothstep(-0.3,0.36,(uv.y-p_length)/p_radius));
    }
    return vec4(inked(metal,d), fillw(d,0.24));
  }`,
});

export const collarBand = defineShape({
  name: 'collar-band',
  about: 'Split sleeve with a machined top face, bevels and two square clamping ears.',
  params: { radius: 0.66, gap: 0.08, half: 0.28, shine: -0.45, shaft: 0.44 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float nx = uv.x / p_radius;
    float depth = sqrt(max(0.0,p_radius*p_radius - x*x));
    float face = uv.y + depth*0.5;
    float rim = length(vec2(uv.x, (uv.y-p_half)*2.0));
    float side = max(x-p_radius,abs(face)-p_half);
    float top = max(rim-p_radius, max(p_shaft,p_radius-0.18)-rim)*0.5;
    top = max(top, min(p_shaft-x, uv.y-p_half));
    float d = max(min(side,top),p_gap-x);
    float spec = abs(nx-p_shine);
    vec3 rgb = mix(c1*0.54,c0,smoothstep(0.0,0.73,depth/p_radius));
    rgb = mix(rgb,c2,0.82*(1.0-smoothstep(0.035,0.2,spec)) + 0.42*step(0.88,nx));
    if (face < -p_half+0.078) rgb = mix(c1*0.37,c0,0.6*step(-p_half+0.042,face));
    if (face > p_half) rgb = mix(c0,c2,0.66 - nx*0.29);
    rgb = mix(rgb,c2,stroke(face-p_half+0.024,0.027)*0.78);
    float earY = uv.y + p_radius*0.5;
    vec2 b = abs(vec2(x-p_gap-0.113,earY)) - vec2(0.09,p_half*0.94);
    float ear = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.03;
    if (ear < 0.0) {
      rgb = mix(c0,c1,0.32+0.25*sign(uv.x));
      if (earY > p_half*0.65) rgb = c2;
      if (x < p_gap + 0.045 || earY < -p_half*0.65) rgb = c1*0.5;
      rgb = mix(rgb,c1*0.28,stroke(ear+0.012,0.023));
    }
    d = min(d,ear);
    return vec4(inked(rgb,d*1.9),fillw(d,0.16));
  }`,
});

export const collarBolt = defineShape({
  name: 'collar-bolt',
  about: 'Threaded draw bolt passing through a pair of ears with a turning fluted head.',
  params: { gap: 0.08, travel: 0.38, turn: 0.0, gauge: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y / p_gauge;
    float x = uv.x;
    float anchor = p_gap + 0.21;
    float phase = (x-anchor)*12.0 + y*0.24;
    float thread = abs(fract(phase)-0.5);
    float shank = max(max(x-anchor,-anchor-0.16-p_travel-x), (abs(y)-0.47+thread*0.24)*p_gauge);
    float nut = max(abs(x+anchor)-0.098,(abs(y)-0.91)*p_gauge);
    float head = max(abs(x-anchor-0.15)-0.145,(abs(y)-1.0)*p_gauge);
    float d = min(shank,min(head,nut));
    vec3 rgb = mix(c1*0.5,c2,smoothstep(0.07,0.31,thread));
    if (nut < 0.0) rgb = y > 0.47 ? c2 : (y < -0.42 ? c1*0.46 : c0);
    if (head < 0.0) {
      float roll = asin(clamp(y,-1.0,1.0))*0.96 + p_turn;
      float flute = fract(roll*0.95);
      rgb = mix(c1*0.47,c0,0.22+0.72*flute);
      if (flute > 0.77) rgb = c2;
      if (x > anchor+0.245) rgb = mix(c1,c0,0.45+0.39*y);
      if (x < anchor+0.055) rgb = c2;
    }
    rgb *= 0.52+0.48*smoothstep(-1.0,0.25,y);
    return vec4(inked(rgb,d*2.7),fillw(d,0.09));
  }`,
});
