import { defineShape } from '../core/define.ts';

// A flared round bin. The near half of the rolled lip passes in front of the load.
export const pickerBin = defineShape({
  name: 'picker-bin',
  about: 'Fluted picking bin with a recessed mouth, rolled lip and reinforced foot.',
  params: { front: 0, ribs: 6, view: 0.24 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * 1.18;
  vec2 mouth = vec2(uv.x, (uv.y - 0.61) / p_view);
  float radial = length(mouth);
  float edge = (radial - 0.81) * max(0.1,radial) / max(0.1,length(vec2(mouth.x,mouth.y/p_view)));
  float lip = abs(edge) - 0.055;
  float h = clamp((uv.y + 0.71) / 1.32, 0.0, 1.0);
  float radius = mix(0.55, 0.79, h);
  float x = clamp(uv.x / radius, -1.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - x*x));
  float y = uv.y + radius * z * p_view;
  float side = abs(uv.x) - radius;
  float wall = max(side, max(-0.69 - y, uv.y - 0.61));
  float foot = max(side - 0.033, abs(y + 0.64) - 0.056);
  float rim = max(lip, uv.y - 0.61);
  float d = min(min(wall, foot), min(edge, lip));
  float angle = asin(x);
  float light = clamp(0.78*z - 0.42*x, 0.0, 1.0);
  float flutes = cos(p_ribs * 2.0 * angle);
  float rib = smoothstep(0.45, 0.9, flutes) * fillw(abs(y + 0.135) - 0.37, 0.13);
  vec3 paint = mix(c1, c0, 0.22 + 0.74*light - 0.2*rib);
  paint = mix(paint, c2, 0.48 * smoothstep(0.78, 1.0, flutes) * rib * light);
  float band = fillw(abs(y-0.29)-0.036,0.1);
  paint = mix(paint,mix(c1,c2,0.37*light),band);
  paint = mix(paint, mix(c1,c2,0.21+0.38*light), fillw(foot,0.12));
  paint = mix(paint, mix(c1, c0, 0.23*max(0.0,-mouth.y)), fillw(edge,0.22));
  vec3 roll = mix(c0, c2, 0.34 + 0.53*light);
  paint = mix(paint, roll, fillw(lip,0.12));
  if (p_front > 0.5) return vec4(inked(roll, rim*1.8), fillw(rim,0.18));
  return vec4(inked(paint,d), fillw(d,0.36));
}`,
});

export const spottedPileus = defineShape({
  name: 'spotted-pileus',
  about: 'Spotted mushroom dome with a cut stem and pleats radiating under the rim.',
  params: { fleck: 1, phase: 0, crown: 0.8, view: 0.23, exposed: 1 },
  glsl: `float scaleSpot(vec2 p, vec2 center, float r) {
  vec2 q = (p-center) / vec2(1.0-0.51*abs(center.x), 0.96-0.48*center.y);
  return length(q) - r*p_fleck;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 0.23);
  vec2 p = vec2(q.x, q.y / p_crown);
  float dome = max((length(p) - 0.9)*p_crown, -q.y);
  vec2 bottom = vec2(q.x, q.y / p_view);
  float underside = (length(bottom)-0.9)*p_view;
  float stub = max(abs(q.x)-0.18, abs(q.y+0.24)-0.135) - 0.04;
  float d = max(min(min(dome, underside),stub), -uv.y - p_exposed);
  float z = sqrt(max(0.0, 0.81 - dot(p,p)));
  float sun = clamp(0.78*z + 0.53*p.y - 0.48*p.x, 0.0, 1.0);
  vec3 skin = mix(c1, c0, 0.47+0.53*sun);
  skin = mix(skin,c2,0.21*smoothstep(0.80,0.96,sun));
  p.x += p_phase * (1.0 - p.y);
  float spot = min(scaleSpot(p,vec2(-0.49,0.47),0.16),scaleSpot(p,vec2(0.08,0.71),0.17));
  spot = min(spot,scaleSpot(p,vec2(0.52,0.39),0.19));
  spot = min(spot,scaleSpot(p,vec2(-0.06,0.32),0.11));
  spot = min(spot,scaleSpot(p,vec2(-0.74,0.19),0.085));
  skin = mix(skin, c2, fillw(spot,0.12));
  float folds = cos(22.0*atan(bottom.y,bottom.x));
  vec3 gills = mix(c1,c2,0.32 + 0.20*folds + 0.22*length(bottom));
  skin = mix(skin, gills, fillw(underside,0.19));
  skin = mix(skin, c2, fillw(abs(underside)-0.024,0.08)*step(-0.03,q.y));
  skin = mix(skin, mix(c2,c1,smoothstep(-0.12,0.25,q.x)*0.62), fillw(stub,0.14));
  return vec4(inked(skin,d),fillw(d,0.31));
}`,
});
