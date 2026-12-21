import { defineShape } from '../core/define.ts';

// Every moving layer uses the same ship-to-world transform, inside a fixed aperture.
const bearing = `vec2 bearing(vec2 uv) {
  float c = cos(p_roll), s = sin(p_roll);
  vec2 q = uv - vec2(0.0, p_heave);
  return vec2(c*q.x+s*q.y, c*q.y-s*q.x);
}`;
const motion = { roll: 0, heave: 0, sunX: 0.25, elevation: 0.24 };

export const seaSky = defineShape({
  name: 'ship-roll-sky', about: 'A low sun and two banks of thin cloud over the open sea.',
  params: { ...motion, sun: 0.13, drift: 0, aperture: 1 },
  glsl: `${bearing}
vec4 shape(vec2 uv) {
  vec2 q = bearing(uv);
  float edge = max(length(uv)-min(0.827, 1.08*p_aperture-0.04), -q.y-0.008);
  float sky = smoothstep(0.0, 0.82, q.y);
  vec3 rgb = mix(mix(c0, c2, 0.27), c1, sky);
  vec2 rays = q-vec2(p_sunX, p_elevation);
  float d = length(rays) - p_sun;
  float bright = smoothstep(0.28, 0.83, (c2.r + c2.g + c2.b)/3.0);
  vec3 sunlit = mix(1.75*c0 + 0.65*c1, c2, bright);
  rgb = mix(rgb, sunlit, 0.5*halo(max(d, 0.0), p_sun*1.65));
  rgb = mix(rgb, sunlit, fillw(d, 0.08));
  vec2 cloud = q - vec2(-0.39+p_drift, 0.32);
  float band = min(length(cloud*vec2(0.15, 1.0))-0.037,
                   length((cloud-vec2(0.16, 0.046))*vec2(0.21, 1.0))-0.032);
  band = min(band, length((cloud-vec2(0.63, 0.19))*vec2(0.12, 1.0))-0.023);
  rgb = mix(rgb, mix(c0, c2, 0.58), fillw(band, 0.05));
  return vec4(rgb, fillw(edge, 0.08));
}`,
});

export const rollingSea = defineShape({
  name: 'ship-roll-sea', about: 'An unbroken horizon with shallow ridges widening toward the viewer.',
  params: { roll: 0, heave: 0, chop: 0.028, phase: 0, aperture: 1 },
  glsl: `${bearing}
vec4 shape(vec2 uv) {
  vec2 q = bearing(uv);
  float edge = max(length(uv)-min(0.827, 1.08*p_aperture-0.04), q.y);
  float depth = max(0.0, -q.y);
  float wave = sin(10.0*q.x + p_phase) + 0.45*sin(19.0*q.x - p_phase*2.0);
  float trough = depth + p_chop*wave*smoothstep(0.0, 0.42, depth);
  float zone = smoothstep(0.0, 0.86, trough);
  float ridges = 0.5+0.5*cos(34.0*sqrt(0.12+trough) - 0.7*sin(p_phase));
  vec3 rgb = mix(c0, c1, 0.29+0.63*zone);
  rgb *= 0.88-0.42*zone+0.13*smoothstep(0.46, 0.55, ridges);
  rgb = mix(rgb, c2, fillw(depth-0.019, 0.035));
  return vec4(rgb, fillw(edge, 0.055));
}`,
});

export const seaGlitter = defineShape({
  name: 'ship-roll-glitter', about: 'Broken glints stretch across the swells beneath the sun.',
  params: { roll: 0, heave: 0, sunX: 0.25, phase: 0, rows: 6, shimmer: 0.05, aperture: 1 },
  glsl: `${bearing}
vec4 shape(vec2 uv) {
  vec2 q = bearing(uv);
  float depth = -q.y;
  float row = floor(sqrt(max(depth, 0.0))*p_rows);
  float line = (row+0.52+0.12*sin(row*3.7+p_phase))/p_rows;
  float y = line*line;
  float offset = sin(7.0*row+p_phase)*p_shimmer;
  float reach = (0.095+0.18*y)*(1.0+0.32*sin(p_phase*2.0+row*2.3));
  float x = q.x-p_sunX-offset;
  float w = max(0.009+0.018*y, PIXEL*0.53);
  float d = length(vec2(x*w/reach, depth-y))-w;
  float fleck = length(vec2((x+0.56+0.18*cos(row*4.1))*0.17, depth-y-0.014))-w*0.8;
  float mask = max(length(uv)-min(0.823, 1.08*p_aperture-0.04), 0.038-depth);
  float a = fillw(max(mask, min(d,fleck)), 0.035);
  vec3 glint = mix(c1*1.35 + c2, c0, smoothstep(0.28, 0.83, (c0.r + c0.g + c0.b)/3.0));
  return vec4(mix(glint, c1, smoothstep(0.0, 0.24, abs(x))), a);
}`,
});

export const shipPort = defineShape({
  name: 'ship-roll-port', about: 'A stationary bevelled porthole with recessed fasteners and side lugs.',
  params: { rim: 0.115, aperture: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float radius = length(uv);
  float middle = 0.814+0.5*p_rim;
  float band = abs(radius-middle)-0.5*p_rim;
  float lug = max(abs(abs(uv.x)-middle)-0.084, abs(uv.y)-0.123);
  float edge = max(min(band, lug), radius-(1.08*p_aperture-0.04));
  vec3 metal = mix(c0, c1, 0.5+0.41*uv.y-0.13*uv.x);
  metal *= 0.68+0.32*smoothstep(-0.026, -0.014, band);
  metal = mix(metal, c2, stroke(radius-0.829, 0.012));
  float angle = atan(uv.y, uv.x);
  float sector = mod(angle+0.392699, 0.785398)-0.392699;
  vec2 bolt = vec2(radius-middle, sector*middle);
  float cap = length(bolt) - 0.31*p_rim;
  metal = mix(metal, c0*0.28, fillw(cap-0.006, 0.045));
  metal = mix(metal, c2, fillw(length(bolt-vec2(-0.004,0.005))-0.22*p_rim, 0.03));
  return vec4(inked(metal, edge*3.8), fillw(edge, 0.13));
}`,
});
