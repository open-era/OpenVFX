import { defineShape } from '../core/define.ts';

// The cloth, char and incandescent fibres share a cut, even when styled separately.
export const smolderingSeam = defineShape({
  name: 'smoldering-seam',
  about: 'A frayed plain weave with a splitting, slowly widening ember line.',
  params: { pass: 0, phase: 1, bend: 0.2, width: 0.13, front: 0.5, heat: 1, grain: 36, still: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float k = p_phase;
  float s = x * p_grain;
  float thread = hash21(vec2(floor(s), k));
  float grain = vnoise(vec2(s * 0.68, k));
  float y = uv.y - p_bend * (sin(6.2*x+k) + 0.35*sin(15.0*x-k)) - 0.075*(grain-0.5);
  float run = abs(x) * (1.0 + 0.085*sign(x));
  float age = p_front - run + 0.042*(grain-0.5);
  float cool = smoothstep(0.70,0.96,U);
  float fray = vnoise(vec2(s*0.48, floor(uv.y*10.0)+k));
  float erosion = abs(x) - 1.0 + smoothstep(0.76,0.98,U)*(1.53 - 0.26*thread - 0.25*fray + 0.34*abs(y));
  float split = smoothstep(-0.012, 0.27, age);
  float tooth = hash21(vec2(floor(s), sign(y)+k));
  float edge = p_width * (0.36 + 0.85*grain + 0.52*tooth) * split;
  float tip = -age * 3.0;
  float gap = max(abs(y)-edge, tip);
  float fleck = vnoise(vec2(2.7*s, y*13.0+k));
  if (p_pass < 0.5) {
    // Alternate the over and under strand; uneven warp ends leave a selvage.
    float t = uv.y * 10.0 + 0.42*sin(4.0*x+k);
    float across = hash21(vec2(floor(t), k));
    float rim = abs(uv.y+0.055*sin(5.0*x+k)) - 0.68 - 0.13*thread - 0.038*sin(11.0*x);
    float d = max(rim, abs(x)-0.85-0.105*across);
    d = max(erosion, max(d, -gap - 0.035));
    vec2 warp = abs(fract(vec2(s,t))-0.5);
    float stripe = mix(warp.x, warp.y, mod(floor(s)+floor(t),2.0));
    float yarn = 0.34 + 0.21*thread + 0.17*across - 0.42*stripe;
    float fold = 0.57 + 0.13*sin(9.0*x + 1.8*uv.y + k);
    vec3 cloth = mix(c0, c1, yarn) * fold;
    float hem = abs(uv.y+0.055*sin(5.0*x+k));
    float binding = smoothstep(0.47,0.51,hem) * (1.0-smoothstep(0.62,0.66,hem));
    float stitches = step(0.42,thread)*smoothstep(0.67,0.71,hem);
    cloth = mix(cloth, c2*fold, max(binding, stitches)*(0.96-0.38*stripe));
    cloth *= 0.78 + 0.22*smoothstep(0.03,0.28,dot(warp, warp));
    return vec4(inked(cloth,d), fillw(d,0.09));
  }
  float along = abs(y)-edge;
  float d = max(along, tip);
  if (p_pass < 1.5) {
    float charD = max(erosion, d - p_width*(0.76+0.57*fleck+0.5*tooth));
    vec3 ash = mix(c0, c1, 0.26*fleck + 0.15*thread);
    ash *= 0.23 + 0.42*smoothstep(0.0,0.21,d);
    return vec4(inked(ash,charD),fillw(charD,0.08));
  }
  float pulse = 0.5+0.5*sin(k+13.0*thread+T*5.5*(1.0-p_still));
  float fire = p_heat*(0.44 + 0.24*pulse + 0.48*fleck + 0.37*(1.0-smoothstep(0.0,0.31,age)));
  fire *= 0.68 + 0.42*tooth + 0.24*grain + cool*(1.6*thread-0.75);
  float band = max(erosion, abs(d) - p_width*(0.57*fire+0.23*tooth-0.3*cool));
  float light = smoothstep(0.28,1.32,fire-abs(d)*2.4);
  vec3 ember = mix(c2,c1,smoothstep(0.0,0.62,light));
  ember = mix(ember,c0,smoothstep(0.58,1.0,light));
  float a = fillw(band,0.06);
  if (EDGE > 0.2) a = max(a,0.54*fire*halo(max(band,0.0),0.19));
  return vec4(ember,a);
}`,
});
