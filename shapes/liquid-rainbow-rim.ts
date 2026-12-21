import { defineShape } from '../core/define.ts';

/** All three passes sample the same shoreline, including the scallops travelling around it. */
export const meniscus = defineShape({
  name: 'liquid-rainbow-rim',
  about: 'A shallow pool, interference fringes on its meniscus and broken sky reflections.',
  params: { pass: 0, phase: 0, drift: 0, width: 0.14, waviness: 1, bands: 1.2, gleam: 1, prism: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float t = p_drift;
  float lobe = sin(3.0*a + p_phase + 0.48*sin(t)) + 0.56*cos(5.0*a - p_phase - t);
  float ripple = cos(8.0*a + 2.0*t + p_phase) + 0.42*sin(13.0*a - t);
  float shore = 0.776 + p_waviness*(0.073*lobe + 0.018*ripple);
  float depth = shore - length(uv);
  float swell = 0.78 + 0.19*sin(4.0*a + t) + 0.12*cos(7.0*a - t + p_phase);
  float w = p_width*swell;
  float f = depth / w;
  if (p_pass < 0.5) {
    float sky = smoothstep(-0.45, 0.72, uv.y + 0.12*sin(5.0*uv.x+t));
    float shelf = smoothstep(0.13, 0.42, depth);
    vec3 water = mix(c0, c1, 0.06 + 0.28*sky) * (0.46 + 0.35*sky);
    water = mix(water, c2, (0.16 + 0.26*(1.0-shelf))*smoothstep(0.0, 0.15, depth));
    return vec4(inked(water, -depth), fillw(-depth, 0.16)*(EDGE > 0.2 ? 0.76 : 1.0));
  }
  if (p_pass < 1.5) {
    // Rotate the incident tint about the neutral axis. For a supplied palette,
    // follow its ordered stops instead, including single-colour part overrides.
    float cycle = a + 0.38*lobe + t + 6.2831853*p_bands*(f + 0.08*sin(5.0*a-t));
    float h = fract(cycle/6.2831853)*3.0;
    vec3 pigment = mix(mix(c0,c1,min(1.0,h)), c2, clamp(h-1.0,0.0,1.0));
    pigment = mix(pigment,c0,max(0.0,h-2.0));
    vec3 axis = normalize(vec3(1.0));
    vec3 grey = axis*dot(axis,c0);
    vec3 chroma = c0-grey;
    vec3 film = grey + (chroma*cos(cycle) + cross(axis,chroma)*sin(cycle))*1.32;
    vec3 colour = mix(pigment, clamp(film,0.0,1.0),p_prism);
    float d = max(-depth + 0.012, depth - w);
    float light = 1.0 - 0.5*smoothstep(0.55,1.0,f);
    return vec4(colour*light,fillw(d,0.085));
  }
  float catchLight = sin(5.0*a + 0.57*sin(t) + p_phase) + 0.5*cos(9.0*a-t);
  float glint = max(abs(depth - 0.033) - 0.013*p_gleam, 0.065*(0.36-catchLight));
  float inner = max(abs(depth - w - 0.046) - 0.012*p_gleam, 0.08*(1.01+catchLight));
  float y = uv.y - 0.27 + 0.05*sin(5.0*uv.x + t);
  float skyLine = abs(y) + 0.51*pow(abs(uv.x+0.24),2.0) - 0.056*p_gleam;
  float echo = abs(y+0.117) + 0.88*pow(abs(uv.x+0.34),2.0) - 0.021*p_gleam;
  float d = min(glint,min(inner,max(min(skyLine,echo),w+0.04-depth)));
  return vec4(mix(c0,c1,0.32+0.28*sin(3.0*a+t)),fillw(d,0.055));
}`,
});
