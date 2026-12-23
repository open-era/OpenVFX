import { defineShape } from '../core/define.ts';

export const puckeredShell = defineShape({
  name: 'puckered-shell',
  about: 'A round membrane folding into valleys as its internal light drains.',
  params: { fold: 0, frequency: 14, phase: 1, charge: 1, bands: 0 },
  glsl: `
// Crease coordinates live on the sphere, not in the plane of the picture.
float pleats(vec3 n) {
  vec3 q = n * p_frequency;
  float a = q.x + 0.51*q.y - 0.46*q.z + p_phase;
  float b = 0.79*q.y + 0.48*q.z - 0.32*q.x - p_phase;
  float curl = 1.8*sin(b*0.49) + 0.94*sin(q.z*0.68 + a*0.27);
  float fan = cos(a + curl + 0.64*sin(b));
  float crossFold = cos(b + 1.7*sin(a*0.39) + 0.8*cos(q.z*0.5));
  float groove = 0.5 + 0.5*mix(fan, crossFold, 0.42 + 0.28*sin(b*0.32));
  return groove*groove;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 ray = uv / max(r, 0.001);
  float pinch = pleats(vec3(ray, 0.0));
  float edge = 0.84 - p_fold*(0.04 + 0.17*pinch);
  float d = r - edge;
  vec2 xy = uv / mix(0.84, edge, smoothstep(0.32, 0.83, r));
  vec3 n = normalize(vec3(xy, sqrt(max(0.0001, 1.0 - dot(xy,xy)))));
  float valley = pleats(n);
  // Project the relief gradient onto the tangent plane to turn the light over each lip.
  vec3 h = vec3(0.012, vec2(0.0));
  vec3 grad = vec3(pleats(n+h.xyy), pleats(n+h.yxy), pleats(n+h.yyx)) - vec3(valley);
  float relief = 145.0 * p_fold / p_frequency;
  vec3 normal = normalize(n + (grad - n*dot(n,grad)) * relief);
  vec3 key = normalize(vec3(-0.55,0.68,0.64));
  float light = max(0.0, dot(normal,key));
  vec3 eye = vec3(vec2(0.0), 1.0);
  float gleam = pow(max(0.0,dot(normal,normalize(key + eye))),32.0);
  float rim = pow(abs(1.0 - n.z), 2.0);
  float lit = clamp(0.13 + 0.69*light + 0.27*p_charge - 0.52*valley*p_fold,0.0,1.0);
  lit = mix(lit, floor(lit*4.0+0.5)*0.25, p_bands);
  vec3 skin = mix(c1,c0,lit) * (0.38 + 0.44*lit + 0.49*p_charge);
  skin = mix(skin,c2,clamp(rim*(0.42+0.57*p_charge) + 0.29*p_charge*n.z,0.0,1.0));
  skin += c2 * (gleam*(0.44 + 1.35*p_charge) + 0.48*p_charge*pow(abs(n.z),4.0));
  return vec4(inked(skin,d),fillw(d,0.23));
}`,
});

export const sphereRadiance = defineShape({
  name: 'sphere-radiance',
  about: 'Light bleeding out from the limb of a luminous sphere.',
  params: { charge: 1, bands: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 v = uv / max(r,0.001);
  float beam = 0.5 + 0.5*sin(v.x*13.0+p_phase)*sin(v.y*10.0-p_phase);
  float d = r - 0.49;
  float width = (0.18 + 0.12*beam)*p_charge;
  float blur = halo(max(0.0,d), max(0.001,width)) * p_charge;
  float cut = fill(d - width*0.41);
  vec3 light = mix(c0,c1,smoothstep(0.0,0.15,d));
  return vec4(light,mix(blur,cut,p_bands));
}`,
});
