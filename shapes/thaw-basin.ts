import { defineShape } from '../core/define.ts';

// The same contour cuts the lit shelf, its recessed wall and the waterline.
export const thawBasin = defineShape({
  name: 'thaw-basin',
  about: 'A scalloped snow basin, its low sun projection and the spreading melt pool beneath it.',
  params: { pass: 0, seed: 1, melt: 0, depth: 0.29, lip: 0.3, roughness: 1, reach: 1, clock: 0, frost: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_melt;
  float s = p_seed;
  if (p_pass < 0.5) {
    // Sweep the footprint towards the lower right, narrowing at the far end.
    vec2 ray = p_reach * vec2(1.0, -0.64);
    vec2 q = uv * (vec2(1.12, 0.67) + 0.5*abs(ray)) + 0.5*ray;
    float f = clamp(dot(q, ray*vec2(1.0, 3.0)) / max(dot(ray, ray*vec2(1.0, 3.0)), 0.001), 0.0, 1.0);
    vec2 v = (q - ray*f) * vec2(1.0, 1.82);
    float d = length(v) - 0.88 + 0.13*f + 0.055*p_roughness*(vnoise(q*5.0+s)-0.5);
    vec3 shade = mix(c0, c1, 0.06+0.17*f+0.09*smoothstep(-0.3,0.0,d)) * (0.52+0.29*f);
    return vec4(shade, fillw(d, 0.65) * (1.0 - EDGE*0.23*f));
  }
  if (p_pass < 1.5) {
    vec2 q = uv*1.26;
    float r = length(q);
    float d = r - 0.94 + p_roughness*(0.23*(vnoise(q*3.4+s)-0.5) + 0.075*(vnoise(q*8.0+s)-0.5));
    float wave = abs(r - fract(p_clock + s)*0.9);
    float shine = smoothstep(0.63,0.84,vnoise(vec2(q.x*4.0+s, q.y*21.0+p_clock)));
    vec3 water = mix(c0, c1, 0.66+0.29*smoothstep(-0.65,-0.06,d)) * (0.7+0.3*smoothstep(-0.65,0.0,d));
    water = mix(water, c2, max(shine, 0.7*stroke(wave,0.033)*(1.0-smoothstep(0.45,0.9,r))));
    water = mix(water,c2,0.65*stroke(d+0.075,0.037)*smoothstep(-0.4,0.6,q.y-q.x));
    return vec4(inked(water,d*1.8),fillw(d,0.45));
  }
  vec2 q = uv * vec2(1.19, 1.15);
  float h = p_depth*(1.0-0.84*t);
  float scallop = p_roughness * (0.16*(vnoise(q*3.4+s)-0.5) + 0.065*(vnoise(q*8.6+s)-0.5));
  float y = q.y-h;
  vec2 top = vec2(q.x, y*1.96);
  float rim = length(top) + scallop;
  float side = length(vec2(q.x, (q.y-clamp(q.y,0.0,h))*1.96)) + scallop;
  float outer = side - 0.96;
  float mouth = 0.94 - p_lip*(1.0-0.64*t);
  float inside = rim - mouth;
  float light = clamp(0.49 - 0.48*q.x + 0.27*q.y,0.0,1.0);
  float bank = smoothstep(0.76,1.0,rim);
  vec3 snow = mix(c1,c0,clamp(0.56+0.44*light - bank*(0.86-0.51*light),0.0,1.0));
  snow = mix(snow,c2,0.58*smoothstep(0.97,1.22,rim)*(1.0-light));
  // The far wall is in shade on the sunward side; water climbs it as the lip settles.
  float waterline = length(top + vec2(0.0,h*0.66)) + scallop*0.6 - mouth*(0.82+0.18*t);
  float ice = max(snow.r,max(snow.g,snow.b));
  snow = mix(snow,vec3(ice),p_frost*(0.64+0.26*light));
  vec3 wall = mix(c2,c1,smoothstep(-0.46,0.55,q.x)*0.86)*(0.48+0.28*light);
  vec3 pool = mix(c2,c1,0.33+0.58*smoothstep(-0.16,0.3,-y+q.x*0.26));
  float fleck = smoothstep(0.66,0.87,vnoise(vec2(q.x*5.0+s,q.y*35.0+p_clock)));
  pool = mix(pool,c0,max(fleck,0.72*stroke(waterline+0.06,0.033)));
  vec3 hollow = mix(pool,wall,smoothstep(-0.018,0.018,waterline));
  snow = mix(hollow,snow,smoothstep(-0.02,0.02,inside));
  return vec4(inked(snow,outer*1.4),fillw(outer,0.55));
}`,
});
