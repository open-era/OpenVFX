import { defineShape } from '../core/define.ts';

export const wetTyre = defineShape({
  name: 'wet-wheel-tyre',
  about: 'Rounded sidewall with a fluted shoulder for hosts without meshes.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float d = abs(r - .901) - .095;
    float tread = smoothstep(.943, .964, r) * smoothstep(.2, .55, cos(54. * atan(uv.y, uv.x) + 39. * r));
    float key = max(0., dot(uv, vec2(-.56,.83)));
    vec3 rubber = mix(c0, c1, .22 * key) * (.36 + .28 * key - .15 * tread);
    rubber += c2 * stroke(r - .938, .009) * .25;
    return vec4(inked(rubber, d), fillw(d, .14));
  }`,
});

export const wheelFace = defineShape({
  name: 'dew-wheel-face',
  about: 'Recessed spoke faces, concentric polished lips and a raised lug cap.',
  params: { spokes: 5, turn: 0, lip: .072, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = atan(uv.y, uv.x);
    float pitch = 6.2831853 / p_spokes;
    float local = mod(a - p_turn + pitch*.5, pitch) - pitch*.5;
    float across = r * sin(local);
    float beam = abs(across) - (.049 + .042*smoothstep(.49,.82,r) + .033*(1.-smoothstep(.2,.4,r)));
    float lip = abs(r - .781) - p_lip;
    float d = min(lip, min(r - .216, max(beam, r - .78)));
    float key = .5 + .5*cos(2.*a + 1.2 + p_shine);
    float ridge = smoothstep(-.04,.02,across) - smoothstep(.02,.05,across);
    vec3 spoke = mix(c0*.43, c1, .19 + .34*key + .3*ridge);
    spoke = mix(spoke, c0*.32, smoothstep(-.022,-.005,beam));
    float roll = (r - .781) / p_lip;
    float shine = pow(key, 4.) * (.4 + .6*smoothstep(-.2,.9,roll));
    vec3 metal = mix(c0*.52, c1, .24 + .42*key + .2*roll);
    metal = mix(metal, c2, .6*shine + .25*stroke(roll-.65, .17));
    metal *= 1. - .58*stroke(roll+.4,.26);
    vec3 paint = mix(spoke,metal,fillw(lip,.09));
    float lug = length(vec2(r*cos(local)-.156, across));
    vec3 hub = mix(c0*.45,c1,.38+.37*key);
    hub = mix(hub,c0*.24,fillw(lug-.032,.04));
    hub = mix(hub,c2,fillw(lug-.018,.03));
    hub = mix(hub,c0*.38,fillw(r-.104,.08));
    hub = mix(hub,c1,fillw(r-.079,.08));
    paint = mix(paint, hub, fillw(r-.216,.08));
    return vec4(inked(paint, d*2.9), fillw(d,.115));
  }`,
});

// Four lenses share a draw call. Each record is a centre, a radius and a light value.
const seats = {
  x0: 0, y0: 0, r0: 0, f0: 0, x1: 0, y1: 0, r1: 0, f1: 0,
  x2: 0, y2: 0, r2: 0, f2: 0, x3: 0, y3: 0, r3: 0, f3: 0,
};
const batch = `vec4 shape(vec2 uv) {
  vec4 a = lens(uv-vec2(p_x0,p_y0),p_r0,p_f0);
  vec4 b = lens(uv-vec2(p_x1,p_y1),p_r1,p_f1);
  vec4 c = lens(uv-vec2(p_x2,p_y2),p_r2,p_f2);
  vec4 e = lens(uv-vec2(p_x3,p_y3),p_r3,p_f3);
  if (b.a > a.a) a = b;
  if (c.a > a.a) a = c;
  if (e.a > a.a) a = e;
  return a;
}`;

export const wheelDrop = defineShape({
  name: 'wheel-drop',
  about: 'Convex water beads with dark contact rims and focused crescents opposite their reflections.',
  params: seats,
  glsl: `vec4 lens(vec2 delta, float radius, float gleam) {
    if (radius <= 0. || dot(delta,delta) > radius*radius*1.3) return vec4(0.);
    vec2 uv = delta / radius;
    vec2 q = uv * vec2(1. + .10 * uv.y, .96);
    q.x += .08 * q.y;
    float r = length(q) / .86;
    float z = sqrt(max(0., 1.-r*r));
    vec3 n = vec3(q/.86,z);
    vec3 h = normalize(vec3(-.42 + gleam*.19,.49,.78));
    float key = max(0.,dot(h,n));
    float lens = smoothstep(-.25,.68, dot(n.xy,vec2(.46,-.89)));
    vec3 water = mix(c1*.31,c0,.17 + .45*z + .33*lens);
    water = mix(water,c2,.8*lens*smoothstep(.54,.74,r));
    water *= 1.-.62*smoothstep(.84,.97,r);
    float spot = smoothstep(.934-.04*gleam,.975,key);
    water = mix(water,c2*1.45,spot) + c0 * (.23 + gleam*.52) * pow(key, 8.);
    water = mix(water,c2*1.6,fillw(length(q-vec2(.14,.53))-.11,.09));
    return vec4(inked(water, length(q)-.86),fillw(length(q)-.86,.4));
  }
  ${batch}`,
});

export const wheelGlint = defineShape({
  name: 'wheel-glint',
  about: 'Sharp four-point reflections with short cross rays.',
  params: seats,
  glsl: `vec4 lens(vec2 delta, float radius, float angle) {
    if (radius <= 0. || dot(delta,delta) > radius*radius) return vec4(0.);
    vec2 uv = vec2(dot(delta,vec2(cos(angle),sin(angle))),dot(delta,vec2(-sin(angle),cos(angle)))) / radius;
    vec2 q = abs(uv)*vec2(1.35,1.);
    float d = q.x + q.y + 8.*q.x*q.y - .96;
    float a = fillw(d, .2);
    if (EDGE > .2) a = max(a, .57*halo(length(uv),.54));
    return vec4(mix(c0,c1,smoothstep(.09,.65,length(q))), a);
  }
  ${batch}`,
});
