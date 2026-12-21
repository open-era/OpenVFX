import { defineShape } from '../core/define.ts';

export const cargoCast = defineShape({
  name: 'cargo-cast',
  about: 'A dock light and the projected shadows of a hoist, a two-leg sling and a pallet crate.',
  params: { pass: 0, aperture: 1.04, angle: 0, lean: 0, heading: 0, width: 0.34, height: 0.52, sling: 0.53,
    gauge: 0.016, slats: 5, shade: 0.86, stripe: 0.18 },
  glsl: `float cargoBox(vec2 v, vec2 h) {
  vec2 q = abs(v) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float cargoLine(vec2 v, vec2 a, vec2 b) {
  vec2 e = b - a;
  return length(v - a - e * clamp(dot(v-a,e) / dot(e,e), 0.0, 1.0));
}
// The first two axes span the receiving floor. Project height along the dock lamp's rays.
vec2 castPoint(vec3 a) { return a.xy + vec2(0.0, 0.68) * a.z; }
vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(0.0, 0.055);
  vec2 falloff = abs(v * vec2(0.99, 1.12));
  float pool = mix(length(falloff), sqrt(sqrt(dot(falloff*falloff,falloff*falloff))), 0.65);
  float edge = pool - 0.925;
  float lit = fillw(pool-p_aperture,0.15);
  if (p_pass < 1.5) {
    float band = abs(abs(v.y) - 0.605) - 0.051;
    if (p_pass > 0.5) {
      float cut = abs(fract((v.x + 0.74 * abs(v.y)) / p_stripe) - 0.5) - 0.245;
      float bars = max(band, cut * p_stripe);
      float rail = abs(abs(v.y) - 0.521) - 0.009;
      float d = max(min(bars,rail), edge + 0.018);
      return vec4(mix(c1,c2,0.82),lit*fillw(d,0.09));
    }
    vec2 slab = vec2(0.48,0.37);
    vec2 tile = (fract((v + vec2(0.24,0.185))/slab)-0.5)*slab;
    vec2 gap = 0.5*slab - abs(tile);
    float seam = min(gap.x,gap.y);
    float pin = length(gap - 0.036);
    float lux = 1.0 - smoothstep(0.22,1.0,pool);
    vec3 paint = mix(c1,c0,0.23+0.64*lux);
    paint = mix(paint,c2,0.29*lux);
    paint *= 1.0 - 0.23*fillw(seam-0.005,0.04) - 0.31*fillw(pin-0.012,0.04);
    paint *= 1.0 - 0.54*fillw(band-0.008,0.06);
    return vec4(inked(paint,edge), lit*max(fill(edge),0.4*EDGE*halo(max(edge,0.0),0.046)));
  }
  vec3 pivot = vec3(0.0,-0.5,2.05);
  vec3 travel = vec3(cos(p_heading),sin(p_heading),0.0);
  vec3 up = vec3(vec2(0.0), 1.0);
  vec3 hook = pivot + 0.85 * (travel*sin(p_angle) - up*cos(p_angle));
  vec3 right = travel*cos(p_lean) + up*sin(p_lean);
  vec3 down = travel*sin(p_lean) - up*cos(p_lean);
  vec3 top = hook + down*p_sling;
  vec2 eye = castPoint(hook);
  vec2 a = castPoint(top);
  vec2 x = castPoint(right);
  vec2 y = castPoint(down);
  float d;
  float lightLeak = 0.0;
  if (p_pass < 2.5) {
    vec2 tether = x * (p_width*0.81);
    float cable = cargoLine(uv,castPoint(pivot),eye) - p_gauge;
    float straps = min(cargoLine(uv,eye,a+tether),cargoLine(uv,eye,a-tether)) - p_gauge;
    float bore = 0.028 - length(uv-eye);
    float shackle = -bore - 1.75*p_gauge;
    d = max(edge+0.006,max(bore,min(min(cable,straps),shackle)));
  } else {
    // Undo the two projected crate axes so the slats, diagonal bracing and feet stay rigid.
    vec2 r = uv-a;
    vec2 local = vec2(r.x*y.y-r.y*y.x, x.x*r.y-x.y*r.x)/(x.x*y.y-x.y*y.x);
    vec2 h = vec2(p_width,p_height*0.5);
    vec2 q = local-vec2(0.0,h.y);
    float hull = cargoBox(q,h);
    vec2 f = abs(q);
    float frame = abs(max(f.x-h.x+0.021,f.y-h.y+0.026))-0.028;
    float rib = abs(f.x-0.81*h.x)-0.027;
    float crossbar = cargoLine(f,vec2(0.0),vec2(0.78*h.x,0.87*h.y))-0.028;
    float spaces = abs(fract(local.y/p_height*p_slats+0.5)-0.5)*p_height/p_slats;
    float gap = max(0.016,PIXEL*0.51)-spaces;
    float boards = max(hull,min(gap,min(rib,crossbar)));
    float runners = cargoBox(vec2(abs(q.x)-0.79*h.x,q.y-h.y),vec2(h.x*0.15,0.052));
    d = min(min(boards,frame),runners)*0.76;
    lightLeak = 0.17*(1.0-fillw(min(frame,min(rib,crossbar)),0.065));
  }
  float blur = 0.009 + 0.012*max(top.z,0.0);
  float cover = max(fillw(d,0.07), EDGE*0.42*halo(max(d,0.0),blur));
  vec3 tint = mix(c1,c0,0.16+lightLeak);
  return vec4(inked(tint * (0.65*(1.0-p_shade)+lightLeak),d*3.0),lit*cover);
}`,
});
