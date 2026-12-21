import { defineShape } from '../core/define.ts';

// Orthographic intersection with a short cylinder. Its local y axis follows the
// projected axle. The outline is the union of all cross sections between caps.
export const wobbleCoin = defineShape({
  name: 'wobble-coin',
  about: 'A milled coin with two bevels, a recessed field and a raised mint mark.',
  params: { nx: 0, ny: 0.8, nz: 0.6, half: 0.08, phase: 0, reeds: 36, stamp: 0.54, relief: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axle = vec2(p_nx, p_ny);
  float span = length(axle);
  vec2 minor = axle / max(span, 0.0001);
  vec2 major = vec2(minor.y, -minor.x);
  vec2 q = vec2(dot(uv, major), dot(uv, minor)) * 1.12;
  float depth = max(abs(p_nz), 0.002);
  float side = p_nz < 0.0 ? -1.0 : 1.0;
  float lip = p_half * span;
  float chord = sqrt(max(0.0, 1.0 - q.x*q.x));
  float outer = max(abs(q.x)-1.0, abs(q.y)-lip-depth*chord);
  vec2 face = vec2(q.x, (q.y-side*lip)*side/depth);
  float r = length(face);
  float cap = fillw((r-1.0)*depth, 0.15);
  float c = cos(p_phase), s = sin(p_phase);
  vec2 die = vec2(c*face.x+s*face.y, c*face.y-s*face.x);
  float a = atan(die.y, die.x+0.00001);
  float lamp = dot(uv, vec2(-0.75,0.66));
  float glint = smoothstep(0.72, 0.98, cos(6.0*lamp+2.8*p_nx-1.8*p_ny));
  if (p_relief > 0.5) {
    // Fold a five-point die into one sector and measure to the straight flank.
    float k = abs(mod(a-0.9424778,1.2566371)-0.6283185);
    vec2 v = r*vec2(cos(k),sin(k));
    float star = dot(v-vec2(p_stamp,0.0),vec2(0.444,0.896));
    float edge = min(star, abs(r-0.745)-0.019);
    float relief = fillw(edge,0.12)*cap*smoothstep(0.04,0.15,depth);
    vec3 metal = mix(c0,c1,0.22+0.34*cos(5.0*a)+0.26*glint);
    metal = mix(metal,c2,0.72*smoothstep(-0.045,-0.008,edge));
    return vec4(metal,relief);
  }
  float rib = cos(p_reeds*(asin(clamp(q.x,-1.0,1.0))-p_phase));
  float shine = smoothstep(0.06,0.81,rib);
  vec3 wall = mix(c1,c0,0.30+0.38*shine)*(0.61+0.34*chord);
  vec3 field = mix(c0,c1,0.14+0.15*r-0.12*lamp);
  float cut = fillw(abs(r-0.83)-0.036,0.08);
  field = mix(field,c1*0.58,cut);
  float bevel = smoothstep(0.86,0.89,r);
  field = mix(field,mix(c0,c2,0.44+0.42*lamp),bevel);
  field = mix(field,c2,glint*(0.23+0.47*bevel));
  field *= 1.0-0.43*smoothstep(0.96,1.0,r);
  return vec4(inked(mix(wall,field,cap),outer),fillw(outer,0.14));
}`,
});
