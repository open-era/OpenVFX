import { defineShape } from '../core/define.ts';

export const lakeSection = defineShape({
  name: 'lake-section',
  about: 'A chipped section of clear lake ice with a bevel and thin planes of frost.',
  params: { sun: 0, slope: 0.44, bevel: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float top = q.y - 0.84 - 0.07*q.x;
  float side = abs(q.x + 0.055*q.y) - 0.87;
  float base = -q.y - 0.84 + 0.045*q.x;
  float corner = max(abs(q.x + 0.18*q.y) + abs(q.y)*0.73 - 1.29,
                     abs(q.x - 0.27*q.y) + abs(q.y)*0.65 - 1.31);
  float d = max(max(top,base),max(side,corner));
  float grain = vnoise(q*5.4 + PLAY*11.0);
  float facet = step(0.5,grain + 0.23*q.y);
  float ray = q.x + q.y*p_slope - p_sun;
  float lightBand = halo(abs(ray),0.48) + 0.35*halo(abs(ray+0.38),0.12);
  float bed = q.y*4.5 - 0.28*q.x + 0.10*grain + PLAY;
  float seam = abs(fract(bed)-0.5)/4.5;
  float line = fillw(seam-0.006,0.05)*smoothstep(0.16,0.78,abs(q.x));
  float edge = fillw(-d-p_bevel,0.14);
  vec3 col = mix(c0,c1,clamp(0.22+0.24*q.y+0.13*facet+0.32*lightBand,0.0,1.0));
  col *= 0.52 + 0.13*q.y + 0.14*facet + 0.17*lightBand;
  col = mix(col,c1,edge*0.24);
  col = mix(col,c2,0.38*edge + 0.13*facet + 0.14*lightBand);
  col = mix(col,c2,0.48*line + 0.52*fillw(-top-p_bevel,0.15));
  col = mix(col,c2,0.55*stroke(d+0.024,0.018));
  float a = EDGE < 0.2 ? 1.0 : 0.54 + 0.17*grain + 0.24*edge;
  return vec4(inked(col,d),fill(d)*a);
}`,
});

export const airLens = defineShape({
  name: 'trapped-air-lens',
  about: 'Light on an oblate air pocket, with a reflected foot and an off-centre sun catch.',
  params: { sun: 0, slope: 0.44, depth: 0, ratio: 0.35, grain: 0.5, axis: 0, radius: 0.3, left: 0.5, right: 0.5, far: 0, near: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Find the closest of the three projected lenses before evaluating its surface.
  float height = uv.y * (0.68 / 0.36);
  vec2 q = vec2((uv.x - p_axis) / p_radius, height / 0.68);
  vec2 l = vec2((uv.x + p_left) / (0.41*p_radius), (height - p_far*0.6) / 0.32);
  vec2 r = vec2((uv.x - p_right) / (0.36*p_radius), (height - p_near*0.6) / 0.27);
  float depth = p_depth;
  if (dot(l,l) < dot(q,q)) { q = l; depth = p_far; }
  if (dot(r,r) < dot(q,q)) { q = r; depth = p_near; }
  q.y += 0.055*sin(q.x*5.0+p_grain*6.28) + 0.06*q.x*q.x;
  float d = length(q) - 1.0;
  float z = sqrt(max(0.0,1.0-dot(q,q)));
  vec3 normal = normalize(vec3(q.x,q.y/p_ratio,z+0.001));
  vec3 lightDir = normalize(vec3(-p_slope,0.85,0.6));
  float incident = max(0.0,dot(normal,lightDir));
  float sun = halo(abs(p_sun + uv.x + 0.10*z + depth*0.13),0.39);
  float rim = 1.0-smoothstep(0.28,0.72,z);
  float focus = fillw(abs(length(q+vec2(0.08,0.19))-0.57)-0.10,0.18)*smoothstep(0.12,0.64,-q.y);
  vec2 spot = (q-vec2(-0.35+0.14*sun,0.49))*vec2(0.76,1.25);
  float glint = fillw(length(spot)-0.13-0.12*sun,0.2);
  float shade = 0.16 + 0.37*incident + 0.18*sun + 0.13*z;
  if (EDGE < 0.2) shade = floor(shade*4.0)*0.25;
  vec3 col = mix(c0,c1,shade) * (0.52+0.46*incident+0.18*sun);
  col = mix(col,c2,clamp(0.88*rim + 0.76*focus + glint + sun*incident*0.65,0.0,1.0));
  float a = EDGE < 0.2 ? 1.0 : 0.74+0.26*max(rim,glint);
  return vec4(inked(col,d),fillw(d,0.55)*a);
}`,
});

export const iceShaft = defineShape({
  name: 'ice-sun-shaft',
  about: 'A tapering fan of light split at the top face of the ice.',
  params: { sun: 0, slope: 0.44, spread: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((0.9-uv.y)*0.56,0.0,1.0);
  float x = uv.x + uv.y*p_slope - p_sun;
  float w = p_spread*(0.42+1.2*h);
  float rays = min(abs(x)-w*0.55,min(abs(x+w*1.21)-w*0.19,abs(x-w*0.94)-w*0.08));
  float corner = max(abs(uv.x + 0.18*uv.y) + abs(uv.y)*0.73 - 1.28,
                     abs(uv.x - 0.27*uv.y) + abs(uv.y)*0.65 - 1.30);
  float border = max(corner,max(abs(uv.x+0.055*uv.y)-0.86,max(uv.y-0.83-0.07*uv.x,-uv.y-0.83+0.045*uv.x)));
  float a = fillw(max(rays,border),0.16);
  if (EDGE < 0.2) a = fillw(max(rays+w*0.1+h*0.035,border),0.09);
  else a = (a*0.46 + 0.22*halo(max(0.0,rays),0.13)*fill(border))*(1.0-h*h);
  return vec4(mix(c0,c1,h),a);
}`,
});
