import { defineShape } from '../core/define.ts';

/** Orthographic view of a fluted sandstone stack. The soft bed recedes fastest on the windward face. */
export const scouredStack = defineShape({
  name: 'scoured-stack',
  about: 'Faceted sandstone with a hard cap and a softer bed hollowed by wind near the ground.',
  params: { cut: 0, seam: 0.23, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y * 0.5 + 0.5;
  float x = uv.x + 0.06 - 0.12*y;
  float side = smoothstep(-0.05, 0.05, x);
  float seed = p_grain + side * 4.2;
  float bed = y + x*0.044 + 0.015*sin(x*5.0 + p_grain + 8.0*y);
  float nick = abs(mix(bed,y,0.52) - p_seam) / 0.185;
  float hollow = p_cut * (1.0 - smoothstep(0.0, 1.0, nick));
  float cap = smoothstep(0.785, 0.81, bed) * (1.0 - smoothstep(0.885, 0.966, y));
  float ledge = smoothstep(0.384,0.412,bed) - smoothstep(0.46,0.58,bed);
  float edge = 0.745 + 0.115*cap + 0.064*ledge - 0.052*y;
  edge += (0.11 + 0.15*smoothstep(0.34,0.68,y))*(vnoise(vec2(14.0*y,seed))-0.5) + 0.072*(vnoise(vec2(55.0*y,seed))-0.5);
  edge += 0.1*(1.0-smoothstep(0.02,0.115,y));
  edge -= hollow * (1.0 - 0.34*side);
  float roof = 0.956 - abs(x-0.16)*0.065 + 0.029*vnoise(vec2(x*6.0,p_grain));
  float foot = 0.025 + 0.045*abs(x) + 0.012*sin(x*8.0);
  float d = max(abs(x)-edge, 2.0*max(foot-y,y-roof));
  float face = (x - 0.17*hollow) / max(0.2,edge + 0.17*hollow*(1.0-2.0*side));
  float flute = face + 0.12*vnoise(vec2(6.0*y, p_grain)) - 0.07*sin(9.0*bed);
  float lightness = 0.22 + 0.54*step(-0.84,flute) - 0.26*step(-0.36,flute) - 0.4*step(0.31,flute) + 0.16*step(0.77,flute);
  float layer = bed - 0.044*face*face;
  float strata = vnoise(vec2(layer*37.0,p_grain));
  float split = min(abs(layer-0.775),min(abs(layer-0.576),abs(layer-0.405)));
  vec3 rock = mix(c1,c0,clamp(lightness + (strata-0.5)*0.36,0.0,1.0));
  rock = mix(rock,c2,0.42*cap + 0.29*ledge);
  rock *= 0.85 + 0.15*vnoise(vec2(42.0*x,96.0*y));
  float joint = x + 0.1*vnoise(vec2(42.0*y, p_grain)) - 0.35*y;
  float crack = min(max(abs(joint+0.48),abs(layer-0.723)*0.26),max(abs(joint-0.12),abs(layer-0.512)*0.24));
  rock *= 1.0 - 0.56*(1.0-smoothstep(0.002,0.012,split)) - 0.48*hollow;
  rock *= 0.48 + 0.52*smoothstep(0.004,0.017,crack);
  float crown = smoothstep(0.888,0.892, y + 0.055*abs(x+0.06));
  rock = mix(rock,mix(c0,c2,0.62),crown);
  return vec4(inked(rock,d),fillw(d,0.14));
}`,
});
