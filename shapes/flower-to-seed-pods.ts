import { defineShape } from '../core/define.ts';

export const seedHeart = defineShape({
  name: 'seed-heart',
  about: 'A cushion of pollen with eight raised anthers around its rim.',
  params: { shed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.00001);
  float sector = mod(a+0.392699,0.785398)-0.392699;
  float bead = length(vec2(r*cos(sector)-0.55,r*sin(sector)));
  float d = r-0.8;
  vec3 paint = mix(c0,c1,smoothstep(0.18,0.78,r));
  paint = mix(paint,c2,fillw(bead-0.14*(1.0-p_shed),0.18)*(1.0-p_shed));
  return vec4(inked(paint,d),fillw(d,0.52));
}`,
});

export const seedPetal = defineShape({
  name: 'seed-petal',
  about: 'A fluted petal with a narrow throat, a split lip and two fine veins.',
  params: { fold: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= vec2(1.52,1.4);
  float t = 0.5 + 0.5 * uv.y;
  float x = uv.x + p_fold * sin(t * 3.14159);
  float y = uv.y + 0.095 * smoothstep(0.35, 0.9, uv.y) * exp(-28.0*x*x);
  float d = length(vec2(x / (0.45 + 0.72*t), y)) - 0.94;
  float vein = abs(abs(x) - t * (0.16 + 0.21*t));
  float stripe = (1.0-smoothstep(0.012,0.055,vein)) * (1.0-smoothstep(0.25,0.8,t));
  float shade = 0.68 * (1.0-smoothstep(0.06,0.58,t)) + 0.24*stripe + 0.19*(1.0-smoothstep(-0.8,-0.32,x));
  vec3 paint = mix(c0, c1, clamp(shade,0.0,1.0));
  paint = mix(paint,c2,0.48*smoothstep(-0.14,-0.01,d));
  return vec4(inked(paint,d),fillw(d,0.45));
}`,
});

export const seedCapsule = defineShape({
  name: 'seed-capsule',
  about: 'A swelling ribbed seed case with a forked tip and a row of seeds along the seam.',
  params: { ripeness: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= vec2(1.21,1.12);
  float y = uv.y;
  float x = uv.x - 0.09*(1.0-y*y);
  float rib = cos((y+0.06)*20.944);
  float w = 0.83 + 0.078*rib*p_ripeness - 0.19*y;
  float d = length(vec2(x/w,(y+0.08)/0.89))-0.95;
  float tip = max(abs(abs(x)-0.72*(y-0.67))-0.063,abs(y-0.79)-0.17);
  d = min(d,tip);
  float seam = x + 0.09 + 0.10*cos(3.7*y);
  float side = smoothstep(-0.68,0.42,x) * 0.83 + 0.15*(1.0-rib);
  vec3 paint = mix(c0,c1,clamp(side,0.0,1.0));
  paint = mix(paint,c2,0.7*(1.0-smoothstep(0.018,0.055,abs(seam))));
  float bead = length(vec2(seam*0.42,mod(y+0.21,0.3)-0.15));
  float seeds = (1.0-smoothstep(0.086,0.113,bead)) * (1.0-smoothstep(0.48,0.57,abs(y+0.055)));
  paint = mix(paint,c1,(1.0-smoothstep(0.106,0.142,bead))*p_ripeness);
  paint = mix(paint,c2,seeds*p_ripeness);
  return vec4(inked(paint,d),fillw(d,0.38));
}`,
});
