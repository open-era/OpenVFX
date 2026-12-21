import { defineShape } from '../core/define.ts';

export const rockShelf = defineShape({
  name: 'pile-rock-shelf',
  about: 'A broad irregular face of bedrock cut through by mineral seams.',
  params: { seam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ridge = 0.11*abs(x+0.37) + 0.16*abs(x-0.26);
  float cut = abs(x+0.13*y) + 0.32*abs(y-0.12*x);
  float d = max(cut-0.93,max(abs(y+0.16*x)+ridge-0.84,abs(x-0.25*y)-0.86));
  float grain = vnoise(uv*7.0 + p_seam);
  d += 0.19*(grain-0.5) + 0.055*sin(16.0*x+3.0*y+p_seam);
  float line = y+0.13*x + 0.08*(grain-0.5);
  float plane = floor(5.0 * vnoise(uv*3.4 + p_seam));
  vec3 face = mix(c1,c0,0.15 + plane*0.11);
  face *= 0.72+0.23*grain;
  if (line < -0.26 || cut > 0.74) face *= 0.55+0.15*plane;
  if (abs(line+0.31) < 0.033 || abs(line-0.37-0.23*x) < 0.024) face = mix(face,c2,0.5);
  return vec4(inked(face,d),fillw(d,0.3));
}`,
});

// Rolled pipe in a shallow three-quarter view. The lip and shoe are sections
// of the same cylinder, including the return on the inside of the open bore.
export const drivingPipe = defineShape({
  name: 'driving-pipe',
  about: 'Hollow steel piling with a burnished driving shoe, mill stripes and a rolled top lip.',
  params: { lip: 0.08, gleam: 0, travel: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float arc = sqrt(max(0.0, 1.0 - x*x/0.81));
  float v = y + p_lip * arc;
  float ferrule = max(1.0-smoothstep(-0.65,-0.64,v), smoothstep(0.61,0.62,v));
  float wall = abs(x) - mix(0.74,0.90,ferrule);
  float rim = length(vec2(x/0.90, (y-0.84)/p_lip));
  float d = min(max(wall, max(-0.84-v,y-0.84)),(rim-1.0)*p_lip);
  float facet = clamp(0.62 - x*0.52 + 0.14*sin(10.0*x),0.0,1.0);
  float shine = 1.0-smoothstep(0.05,0.16,abs(x+0.32-p_gleam*0.18));
  float edge = smoothstep(0.62,0.69,abs(x));
  vec3 steel = mix(c1,c0,facet) * (0.79+0.21*facet);
  steel = mix(steel,c2,0.8*shine + 0.16*edge);
  steel *= 0.94 + 0.06*vnoise(vec2(29.0*x+12.0*p_grain,3.0*y));
  float sweep = 1.0-smoothstep(0.0,0.2,abs(v-p_travel+0.09*x));
  steel = mix(steel,c2,p_gleam*sweep);
  if (ferrule > 0.5) {
    float lip = min(abs(v+0.68),abs(v-0.78));
    steel = mix(c1,c0,0.28 + 0.43*facet + 0.25*shine);
    if (lip < 0.027 || v < -0.79) steel = c2;
    if (v > 0.63 && v < 0.75) {
      float stripe = step(0.46, fract(1.9*x - 3.7*v));
      steel = mix(c1*0.55,c2,stripe);
    }
  }
  if (x > 0.18 && x < 0.54 && abs(v) < 0.53 && fract(v*6.0+0.5) < 0.18) steel = c1*0.52;
  if (rim < 1.0) {
    steel = mix(c0,c2,arc);
    if (rim < 0.76) steel = mix(c1*0.30,c1,0.45+0.4*(y-0.84)/p_lip);
  }
  return vec4(inked(steel,d),fillw(d,0.36));
}`,
});
