import { defineShape } from '../core/define.ts';

export const tippingFlask = defineShape({
  name: 'tipping-flask',
  about: 'Round potion glass with a rolled lip, a moving meniscus and curved reflections.',
  params: { turn: 0, level: 0.1, ripple: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    // Inverse rotation keeps the free surface in world space as the neck swings over.
    float sn = sin(p_turn), cs = cos(p_turn);
    vec2 q = vec2(cs*uv.x - sn*uv.y, sn*uv.x + cs*uv.y);
    float bowl = length(uv) - 0.5;
    vec2 neck = abs(q - vec2(0.,0.61)) - vec2(0.147,0.214);
    vec2 lip = abs(q - vec2(0.,0.835)) - vec2(0.196,0.036);
    float rim = length(max(lip,vec2(0.))) + min(max(lip.x,lip.y),0.) - 0.03;
    float wall = min(min(bowl,max(neck.x,neck.y)),rim);
    float edge = 1. - smoothstep(0.0,0.11,-wall);
    float z = sqrt(max(0.,0.25-dot(uv,uv)));
    float surface = uv.y - p_level - p_ripple*sin(9.*uv.x + p_phase) + 0.07*z;
    float chamber = min(bowl+0.052,max(neck.x+0.048,neck.y));
    float liquid = fillw(max(chamber,surface),0.13);
    vec3 glass = mix(c1,c0,0.12+0.7*edge);
    glass *= 0.56 + 0.44*edge + 0.15*clamp(0.5-uv.x,0.,1.);
    vec3 fluid = mix(c1,c0,smoothstep(-0.5,0.02,surface)*0.94);
    fluid = mix(fluid,c2,0.84*fillw(abs(surface+0.019)-0.024,0.05));
    vec3 col = mix(glass,fluid,liquid);
    float band = max(abs(q.y-0.618)-0.043,abs(q.x)-0.16);
    col = mix(col,c0,fillw(min(band,rim),0.08));
    float stripe = max(abs(q.x+0.088)-0.018,abs(q.y-0.633)-0.17);
    float arc = max(abs(bowl+0.105)-0.025,abs(uv.y-0.16)-0.135);
    float shine = min(stripe,max(arc,uv.x));
    shine = min(shine,length(uv-vec2(-0.245,0.31))-0.044);
    shine = min(shine,max(abs(q.y-0.853)-0.016,abs(q.x+0.055)-0.105));
    col = mix(col,c2,fillw(shine,0.045));
    return vec4(inked(col,wall),fillw(wall,0.16));
  }`,
});
