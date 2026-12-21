import { defineShape } from '../core/define.ts';

// A fluted cup seen obliquely. Both coats use the same lip, centre fold and rolled shoulders.
export const petalRime = defineShape({
  name: 'petal-rime',
  about: 'A notched flower petal and the fern ice that grows from its heel into the scalloped lip.',
  params: { breadth: 1, notch: 0.13, curl: 0.1, front: 0.5, rows: 6, needle: 1, coat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (uv.y + 0.88) / 1.76;
  float x = (uv.x - p_curl * sin(t * 3.141593)) / p_breadth;
  float ax = abs(x);
  float lip = p_notch * exp(-x*x*47.0) + 0.014*cos(29.0*x+1.0) + 0.01*sin(45.0*x);
  float y = uv.y + lip * smoothstep(0.26, 0.78, uv.y);
  float bulge = 0.24 + 0.50 * smoothstep(-0.85, 0.60, y);
  float d = (length(vec2(x / bulge, y / 0.88)) - 1.0) * bulge;
  float fold = x / (0.36 + 0.78*clamp(t,0.0,1.0));
  float flute = sin(33.0*fold + 0.55*sin(14.0*t+PLAY*6.28));
  float rim = smoothstep(-0.11, -0.025, d);
  float cup = clamp(0.24 + 0.5*t - 0.32*x + 0.09*flute + 0.26*rim,0.0,1.0);
  if (p_coat < 0.5) {
    vec3 petal = mix(c0, c1, cup);
    float veins = smoothstep(0.86,1.0,cos(49.0*fold + 0.6*sin(7.0*t))) * (1.0-t);
    petal = mix(petal,c2,0.32*veins + 0.42*rim + 0.24*exp(-ax*70.0));
    return vec4(inked(petal,d),fillw(d,0.24));
  }
  // A lead spear branches to either side. Smaller teeth bud from each rib at a second angle.
  float side = step(0.0,x);
  float row = (t - (0.30 + 0.12*sin(t*14.0 + side*2.0))*ax) * p_rows + 0.28*side;
  float local = fract(row + 0.5) - 0.5;
  float rib = abs(local) / p_rows;
  float tooth = abs(fract(13.0*ax - 1.7*abs(local) + side*0.42)-0.5);
  float barb = abs(fract(ax*29.0 + abs(local)*2.3)-0.5);
  float speck = vnoise(uv * 62.0 + PLAY*11.0);
  float grain = vnoise(uv * 16.0 + PLAY*5.0);
  float lace = min(ax*0.48, min(rib, min(0.07*tooth + 0.15*rib,0.049*barb + 0.025*tooth + 0.12*rib)));
  float growth = t + 0.28*ax + 0.10*(grain-0.5) + 0.06*(speck-0.5) + 0.085*min(1.0,lace*62.0);
  float depth = p_front - growth;
  float fern = 1.0-smoothstep(0.004*p_needle,0.014*p_needle,lace);
  float hoar = clamp(0.28 + 0.32*speck + 0.22*grain + 0.29*rim + 0.11*flute,0.0,1.0);
  vec3 ice = mix(c2,c1,hoar);
  ice = mix(ice,c0,clamp(0.16 + 0.25*speck + 0.72*fern + 0.42*rim + 0.45*(1.0-smoothstep(0.0,0.10,depth)),0.0,1.0));
  float border = max(d+0.028,-depth);
  return vec4(ice,fillw(border,0.09));
}`,
});
