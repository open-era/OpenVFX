import { defineShape } from '../core/define.ts';

/** Two passes share the exact same ridgelines: dry sand, then the advancing wet front. */
export const rainDunes = defineShape({
  name: 'rain-dunes',
  about: 'Two overlapping slip faces with wind ripples and a broken front of soaking sand.',
  params: { relief: 1, phase: 1, wet: 0, delay: 0.38, soakTime: 1.65, channels: 10, stain: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float foot = -0.87 + 0.84*x*x + 0.062*sin(7.0*x) + 0.032*sin(12.0*x+1.0);
  float farTop = -0.20 + p_relief*(0.84 - 1.47*pow(abs(x+0.34), 1.34));
  float nearTop = -0.30 + p_relief*(0.68 - 1.33*pow(abs(x-0.37), 1.42));
  float edge = max(max(y-max(farTop,nearTop),foot-y),abs(x)-0.97);
  float nearFace = smoothstep(-0.008,0.008,nearTop-y);
  float depth = max(0.0, mix(farTop,nearTop,nearFace)-y);
  float crest = mix(-0.34,0.37,nearFace);
  float ridge = x-crest + 0.48*depth - 0.105*sin(5.1*depth);
  float lee = smoothstep(-0.015,0.015,ridge);
  float slope = x + depth*mix(0.48,-0.26,lee) + 0.058*sin(6.0*depth+3.0*x);
  float ripple = sin(47.0*(y+0.16*sin(4.4*x+nearFace)+0.18*x*x)+p_phase);
  float sand = hash21(floor(uv*vec2(143.0,82.0))+p_phase);
  vec3 sun = mix(c0,c2,0.17+0.11*nearFace);
  vec3 shade = mix(c0,c1,0.49)*0.73;
  vec3 paint = mix(sun,shade,lee)*(0.85+0.15*nearFace);
  paint *= 1.0-0.12*smoothstep(0.48,0.98,ripple)*(1.0-0.65*lee)-0.09*sand;
  paint = mix(paint,c2,0.55*fillw(depth-0.021,0.04));
  if (p_wet > 0.5) {
    float drift = vnoise(vec2(slope*4.5+p_phase,y*3.2));
    float lane = slope*p_channels + 0.11*sin(8.0*y+p_phase) + 5.0*nearFace + 1.45*drift;
    float cell = floor(lane);
    float seed = hash21(vec2(cell,p_phase));
    float span = abs(fract(lane)-0.5-0.32*(seed-0.5));
    float soak = smoothstep(0.01+seed*0.23,0.63+seed*0.35,(T-p_delay)/p_soakTime);
    float tip = soak*(0.42+1.28*seed)-depth;
    float spread = soak*(0.17+0.38*seed+0.57*drift) - span - 0.17*depth;
    // On a coarse grid leave slivers of dry sand between adjoining runs.
    float gap = min(0.19, PIXEL*p_channels*0.67);
    float damp = max(-tip, (gap-spread)/p_channels) + 0.014*(sand-0.5);
    edge = max(edge,max(damp,0.025-soak));
    paint = mix(paint,c1,0.19)*(1.0-p_stain*(0.8+0.2*seed));
  }
  return vec4(inked(paint,edge*3.0),fillw(edge,0.09));
}`,
});
