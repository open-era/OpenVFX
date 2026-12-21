import { defineShape } from '../core/define.ts';

// A vertical cylinder viewed above the rim. The front wall, lid and bottom
// rolled edge share the same projected radius and foreshortening.
export const spinBasket = defineShape({
  name: 'spin-basket',
  about: 'Fluted metal centrifuge with rolled lips and a recessed mouth.',
  params: { phase: 0, half: 0.53, ribs: 9 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.79;
  float arc = sqrt(max(0.0, 1.0 - x*x));
  float wall = uv.y + 0.29*arc;
  float dy = max(abs(uv.y) - p_half, 0.0);
  float edge = (length(vec2(x, dy/0.29)) - 1.0)*0.44;
  float lid = length(vec2(x, (uv.y-p_half)/0.29));
  float az = asin(clamp(x, -1.0, 1.0));
  float tooth = cos((az-p_phase)*p_ribs);
  float band = abs(abs(wall) - (p_half-0.095));
  float light = 0.18 + 0.47*arc + 0.19*cos(az*3.7+1.6);
  vec3 metal = mix(c1*0.35, c0, light * (0.55+0.45*smoothstep(-0.75,0.25,tooth)));
  metal = mix(metal, c2, 0.83*smoothstep(0.83,0.97,tooth)*arc);
  float indexPanel = smoothstep(0.83,0.94,cos(az-p_phase));
  metal = mix(metal, c2, 0.84*indexPanel);
  metal = mix(metal, c1*0.3, 1.0-smoothstep(0.075,0.1,band));
  metal = mix(metal, mix(c0,c2,0.5+0.48*sin(az*4.0+1.2)), 1.0-smoothstep(0.042,0.058,band));
  metal = mix(metal, c1*0.34, 1.0-smoothstep(0.062,0.085,abs(wall)));
  metal = mix(metal, c2, (1.0-smoothstep(0.021,0.042,abs(wall)))*smoothstep(0.38,0.55,tooth));
  vec3 lip = mix(c0,c2,0.5-0.5*x);
  lip = mix(c1*0.26, lip, smoothstep(0.79,0.85,lid));
  metal = mix(metal, lip, 1.0-smoothstep(0.97,1.0,lid));
  return vec4(inked(metal,edge), fillw(edge,0.18));
}`,
});

export const spunSurface = defineShape({
  name: 'spun-surface',
  about: 'Liquid climbing the inside wall in a pair of curled highlights.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.0001) - p_phase + 3.7*r;
  float ripple = cos(2.0*a + 0.3*sin(3.0*a));
  float d = r - 0.86 - 0.045*ripple;
  vec3 body = mix(c1*0.42,c0,smoothstep(0.05,0.76,r+0.09*ripple));
  body = mix(body,c2,smoothstep(0.76,0.95,ripple)*smoothstep(0.18,0.66,r));
  return vec4(inked(body,d),fillw(d,0.22));
}`,
});
