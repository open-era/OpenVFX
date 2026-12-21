import { defineShape } from '../core/define.ts';

/** A stave cask seen just far enough from above to show its open mouth. */
export const saltCask = defineShape({
  name: 'salt-cask',
  about: 'An open, double-hooped barrel with a shallow bed of crystals inside the lip.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float r = 0.69 - 0.17*y*y;
  float across = clamp(x/r, -1.0, 1.0);
  float crown = sqrt(max(0.0, 1.0 - across*across));
  float h = y + 0.145*crown;
  float wall = max(abs(x)-r, max(-0.71-h, y-0.7));
  vec2 lid = vec2(x, (y-0.70)*4.0);
  float lip = length(lid)-0.61;
  float d = min(wall, lip*0.3);
  float wood = across*3.85 + 0.5;
  float seam = abs(fract(wood)-0.5);
  float streak = vnoise(vec2(wood*3.5 + p_grain, y*1.6));
  float key = 0.36 + 0.64*crown - 0.19*across;
  vec3 col = mix(c1,c0,0.33+0.22*streak+0.10*sin(floor(wood)*5.0));
  col *= key * (0.70 + 0.19*streak + 0.10*smoothstep(0.25,0.46,seam));
  col *= 1.0 - 0.55*smoothstep(0.43,0.49,seam);
  float band = abs(h-0.026)-0.446;
  float hoop = abs(band)-0.066;
  vec3 iron = mix(c1,c2,0.15+0.24*crown+0.30*smoothstep(0.025,0.05,band*sign(h-0.026)));
  iron *= 0.38 + 0.43*key;
  float rivet = length(vec2(abs(x)-0.38,band))-0.024;
  iron = mix(iron,c2,fillw(rivet,0.03));
  col = mix(col,col*0.35,fillw(hoop-0.024,0.08));
  col = mix(col,iron,fillw(hoop,0.09));
  vec3 brim = mix(c0,c2,0.35-0.26*x);
  brim = mix(brim,c1*0.27,fillw(lip+0.08,0.12));
  float bed = length(lid + vec2(0.0,0.19)) - 0.44 + 0.05*vnoise(lid*21.0);
  brim = mix(brim,c2,fillw(max(lip+0.11,bed),0.12));
  col = mix(col,brim,fillw(lip,0.18));
  return vec4(inked(col,d),fillw(d,0.24));
}`,
});
