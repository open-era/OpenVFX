import { defineShape } from '../core/define.ts';

export const portSky = defineShape({
  name: 'port-sky',
  about: 'An oblique band of distant starlight behind a recessed round window.',
  params: { aperture: 0.8, phase: 0, travel: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv / p_aperture;
  float r = length(p);
  float t = (U * p_travel + p_phase) * 6.2831853;
  vec2 q = p * vec2(1.8, 3.2) + vec2(0.16*cos(t), 0.12*sin(t)) + p_phase * 9.0;
  float dust = fbm(q);
  float band = p.y - 0.46*p.x - 0.2 + 0.63*(dust - 0.5);
  float belt = halo(abs(band), 0.52);
  vec3 sky = mix(c0, c1, smoothstep(-0.08,0.62,-band));
  sky = mix(sky, c2, 0.82*belt);
  sky *= (0.46 + 0.41*dust + 0.18*belt) * (1.0 - 0.45*smoothstep(0.72,1.0,r));
  return vec4(sky, fillw(length(uv) - p_aperture - 0.015, 0.12));
}`,
});

export const portTracks = defineShape({
  name: 'port-tracks',
  about: 'Sideways star trails projected from a moving plane through a circular aperture.',
  params: { aperture: 0.8, depth: 1, lanes: 16, travel: 4, exposure: 0.45, point: 0.015, phase: 0, bank: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = rot2(p_bank) * uv / p_aperture;
  float r = length(p);
  // Intersect a view ray with this stratum. Curvature bends tracks at the lip.
  vec3 ray = vec3(p * (1.0 + 0.10*r*r), 1.0);
  vec3 world = ray * (p_depth / ray.z);
  float row = world.y * p_lanes * 0.5;
  float lane = floor(row);
  vec2 key = vec2(lane, p_phase*31.0);
  float a = hash21(key);
  float b = hash21(key + 3.7);
  float c = hash21(key + 8.9);
  float y = (fract(row) - 0.28 - 0.44*c) * 2.0 / p_lanes;
  float period = 2.55 + 1.2*a;
  float x = (fract(world.x/period + b + U*p_travel + 0.12) - 0.12)*period;
  float len = p_exposure * (0.48 + 1.02*a);
  float weight = EDGE < 0.2 ? 1.52 : 1.0;
  float w = min(0.49/p_lanes, weight * p_point * (0.78 + 0.64*c));
  float s = clamp(x/len, 0.0, 1.0);
  float tail = w * (1.0 - (EDGE < 0.2 ? 0.58 : 0.92)*s);
  float d = length(vec2(x - s*len, y)) - max(tail, 0.59*PIXEL*p_depth/p_aperture);
  float h = length(vec2(x*0.77,y)) - 1.55*w;
  float dist = min(h, d) / p_depth;
  float body = fillw(dist, 0.018) * (1.0 - smoothstep(0.58, 1.0, s));
  float glow = EDGE * 0.54 * halo(max(dist, 0.0), 3.3*w/p_depth) * (1.0-s);
  vec3 tint = mix(c0, c1, smoothstep(0.18,0.75,b));
  vec3 col = mix(tint, c2, 0.96 * halo(max(h,0.0), 3.0*w));
  return vec4(col, max(body, glow) * fillw((r-0.997)*p_aperture, 0.06));
}`,
});

export const portFrame = defineShape({
  name: 'port-frame',
  about: 'Machined window surround with a rubber gasket, recessed bolts and a polished lip.',
  params: { aperture: 0.8, bolts: 10, phase: 0, sweep: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float breadth = 0.963 - p_aperture;
  float f = (r-p_aperture) / breadth;
  float d = max(p_aperture-r, r-0.963);
  vec2 n = uv / max(r, 0.001);
  float key = 0.5 + 0.5*dot(n, vec2(-0.6,0.8));
  float gleam = 0.18*sin(6.2831853*(p_phase+U*p_sweep));
  float shine = pow(abs(dot(n, vec2(cos(2.1+gleam),sin(2.1+gleam)))), 12.0);
  vec3 metal = mix(c1, c0, smoothstep(0.18,0.8,key)) * (0.66 + 0.22*key + 0.2*shine);
  metal *= 0.25 + 0.75*smoothstep(0.18,0.32,f);
  metal = mix(metal, c2, stroke((f-0.13)*breadth,0.12*breadth) * (0.68+0.32*shine));
  metal = mix(metal, c2, stroke((f-0.8)*breadth,0.15*breadth) * (0.52+0.45*key));
  metal *= 1.0 - 0.74*smoothstep(0.86,0.94,f);
  float pitch = 6.2831853 / p_bolts;
  float angle = mod(atan(uv.y,uv.x + 0.00001),pitch) - pitch*0.5;
  vec2 pin = vec2(r*sin(angle),r*cos(angle)-p_aperture-breadth*0.55) / breadth;
  metal = mix(metal,c1*0.13,fillw((length(pin)-0.195)*breadth,0.022));
  metal = mix(metal,mix(c0,c2,0.68),fillw((length(pin-vec2(0.0,0.035))-0.112)*breadth,0.014));
  // Two foreshortened reflections just inside the gasket on opposite sides.
  float glint = dot(n,vec2(-0.84,0.54));
  float arc = smoothstep(0.76,0.98,abs(glint) + gleam*0.18);
  float glass = stroke(r-p_aperture*0.92,0.021*arc) * arc;
  glass += stroke(r-p_aperture*0.87,0.011) * smoothstep(0.93,1.0,glint);
  float frame = fillw(d,0.08);
  return vec4(mix(c2,inked(metal,d*4.0),frame), max(frame,glass*0.78));
}`,
});
