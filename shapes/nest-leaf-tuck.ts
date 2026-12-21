import { defineShape } from '../core/define.ts';

export const liningLeaf = defineShape({
  name: 'nest-lining-leaf',
  about: 'A folded leaf with a trailing stalk, midrib and paired side veins.',
  params: { curl: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.12;
  float y = uv.y * 1.3 - p_curl * (1.0 - x*x);
  float t = clamp((x + 0.61) / 1.52, 0.0, 1.0);
  float wide = pow(max(0.0, sin(3.14159*t)), 0.84) * (0.9 - 0.31*t);
  float blade = max(abs(y) - wide, max(-0.61-x, x-0.91));
  float stalk = max(abs(y) - 0.044, max(-0.95-x, x+0.51));
  float d = min(blade, stalk);
  float ribs = abs(fract((x - abs(y)*0.52 + 0.07)*2.72) - 0.5);
  float veins = fillw(max(ribs-0.089, max(abs(y)-wide*0.86, abs(x-0.05)-0.54)), 0.065);
  vec3 skin = mix(c1, c0, 0.12 + 0.88*smoothstep(-0.03,0.03,y));
  skin = mix(skin, c2, 0.68*veins);
  float spine = max(abs(y)-0.085*(1.0-t*0.68), x-0.78);
  skin = mix(skin, c2, fillw(spine,0.05));
  return vec4(inked(skin, 1.55*d), fillw(d,0.26));
}`,
});

export const twigCup = defineShape({
  name: 'nest-twig-cup',
  about: 'A hollow oval nest with a raised back lip and a rounded underside.',
  params: { rough: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y + p_rough * (sin(17.0*x + PLAY*6.28) + 0.5*sin(31.0*x));
  float bowl = length(vec2(x/0.91, y/(y > 0.0 ? 0.42 : 0.78))) - 1.0;
  float hollow = length(vec2(x/0.77, (y-0.018)/0.284));
  vec3 lining = mix(c0*0.32, c0*0.75, smoothstep(0.32,1.0,hollow));
  vec3 shell = mix(c0*0.64, c1, smoothstep(-0.74,0.43,y));
  shell = mix(shell, c2, 0.56*fillw(abs(hollow-1.13)-0.052,0.07));
  vec3 rgb = mix(lining, shell, smoothstep(0.95,1.03,hollow));
  return vec4(inked(rgb,bowl), fillw(bowl,0.29));
}`,
});
