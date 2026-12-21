import { defineShape } from '../core/define.ts';

export const parachuteShade = defineShape({
  name: 'parachute-shade',
  about: 'An elliptical cast shadow that takes the irregular outline of the bundled cloth.',
  params: { fold: 0, phase: 0, tone: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float ripple = sin(13.0*uv.x+p_phase) + 0.55*cos(19.0*uv.x-3.0*uv.y);
  float d = length(uv)-0.87 + 0.065*p_fold*ripple;
  vec3 shade = mix(c0,c1,0.22+0.64*smoothstep(-0.68,0.0,d));
  return vec4(inked(shade*p_tone,d),fillw(d,0.65));
}`,
});

// At full pressure the gores converge towards the vent. As the crown caves in,
// the same seams buckle sideways and end up as ridges in the folded silk.
export const parachuteShadowFold = defineShape({
  name: 'parachute-shadow-fold',
  about: 'Scalloped canopy with radial gores which fold down into a shaded pile.',
  params: { panels: 7, fold: 0, slack: 0, phase: 0, shade: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.94;
  float y = 0.5 + 0.5 * uv.y;
  float f = p_fold;
  float wave = sin(8.0*x + p_phase);
  float wrinkle = sin(16.0*x + 1.5*wave + p_phase);
  float arc = sqrt(max(0.0, 1.0 - x*x));
  float dent = p_slack * exp(-9.0*(x-0.19*wave)*(x-0.19*wave));
  float crest = 0.08 + arc * (0.85 - 0.43*dent + f*(0.13*wave + 0.09*wrinkle - 0.18));
  float foot = 0.08 + 0.10*arc*abs(sin(1.57079633*(x+1.0)*p_panels))*(1.0-f)
             + f*(0.04 + 0.025*wrinkle);
  float v = clamp((y-0.08)/0.85, 0.0, 1.0);
  float radial = x / sqrt(max(0.045, 1.0-0.93*v*v));
  float pleat = x + 0.11*sin(6.0*y + 4.0*x + p_phase) + 0.05*wave;
  float panel = (mix(radial,pleat,f) + 1.0)*0.5*p_panels;
  float bulge = sin(3.14159265*fract(panel));
  float seam = 1.0 - smoothstep(0.015,0.14,bulge);
  float d = max(abs(x)-1.0,max(2.0*(foot-y), (y-crest)*(0.25+1.65*arc)));
  vec3 silk = mix(c0,c2,mod(floor(panel),2.0));
  silk = mix(c1,silk,0.42+0.58*bulge);
  silk = mix(silk,c1,0.73*seam);
  float trim = 1.0-smoothstep(0.036,0.052,y-foot);
  silk = mix(silk,c1,trim);
  float ridge = smoothstep(0.72,0.96,bulge) * smoothstep(0.15,0.6,y);
  silk = mix(silk,c2,0.27*ridge);
  float shadow = mix(p_shade,0.85,0.65*ridge + 0.35*smoothstep(0.0,0.07,y-crest+0.07));
  silk = mix(silk, mix(c1,silk,0.48)*shadow, f);
  return vec4(inked(silk,d),fillw(d,0.23));
}`,
});
