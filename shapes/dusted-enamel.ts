import { defineShape } from '../core/define.ts';

/** The same perspective projection masks the enamel and the deposit above it. */
export const dustedEnamel = defineShape({
  name: 'dusted-enamel',
  about: 'A bevelled black finish with a reflected skylight, or the dry powder collecting on its face.',
  params: { coat: 0, load: 0, salt: 0, grain: 1, gloss: 1, neutral: 1, slip: 0, aperture: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 plane = uv / max(0.001, p_aperture);
  float y = plane.y / 0.71;
  vec2 q = vec2((plane.x - 0.085*y)/max(0.4, 0.81 - 0.085*y), y);
  vec2 box = abs(q) - vec2(0.88, 0.84);
  float d = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.116;
  float shine = q.x - 0.31*q.y + p_slip;
  if (p_coat < 0.5) {
    float side = max(d - 0.115, max(-q.y - 1.075, abs(q.x) - 0.985));
    float edge = min(d, max(side, q.y + 0.83));
    float rim = stroke(d + 0.036, 0.024);
    float bevel = smoothstep(-0.10, -0.018, d);
    float line = abs(shine + 0.34);
    float pane = 1.0 - smoothstep(0.125*p_gloss, 0.145*p_gloss, line);
    float bar = 1.0 - smoothstep(0.025*p_gloss, 0.04*p_gloss, abs(shine + 0.34 - 0.22*p_gloss));
    float soft = exp(-6.0*line) + 0.46*exp(-7.0*abs(shine - 0.69));
    float wet = (pane + bar*0.86) * (0.26 + 0.74*smoothstep(-0.85, 0.86, q.y));
    float tone = (c0.r + c0.g + c0.b) / 3.0;
    vec3 base = mix(c0, vec3(tone), p_neutral*0.88);
    vec3 reflection = mix(c2, c1, 0.48);
    float peak = max(max(c2.r, max(c2.g,c2.b)), max(c1.r, max(c1.g,c1.b)));
    vec3 light = mix(reflection, vec3(peak), p_neutral*0.96);
    vec3 trim = mix(c1, vec3(max(c1.r, max(c1.g,c1.b))), p_neutral*0.83);
    vec3 enamel = base*(0.08 + 0.10*smoothstep(-1.0,1.0,q.y) + 0.31*(1.0-p_neutral)) + trim*0.21*soft;
    enamel = mix(enamel, light, wet*(1.0 - bevel));
    enamel = mix(enamel, trim*(0.16 + 0.19*q.y*q.y), bevel);
    enamel += light*rim*(0.17 + 0.57*smoothstep(-0.5,0.9,-q.x + q.y));
    if (d > 0.0) enamel = base*0.10 + trim*0.10*soft;
    return vec4(inked(enamel, edge*2.6), fillw(edge, 0.15));
  }
  vec2 pos = q*vec2(1.0,0.61) + vec2(p_salt, -p_salt);
  float clouds = vnoise(pos*4.1)*0.65 + vnoise(pos*10.3)*0.35;
  vec2 cell = pos*(69.0/p_grain);
  float grit = hash21(floor(cell));
  float speck = hash21(floor(cell*1.93));
  float level = p_load - 0.22 + (clouds-0.5)*0.56 + 0.12*q.y;
  float cover = smoothstep(-0.22,0.61,level + 0.55*(grit-0.5));
  if (EDGE < 0.2) cover = step(1.0 - cover, speck);
  vec3 dust = mix(c0, c1, 0.09 + 0.34*clouds);
  dust = mix(dust, c2, 0.18 + 0.45*smoothstep(0.62,0.94,grit));
  dust = mix(dust, vec3(max(dust.r, max(dust.g,dust.b))), p_neutral*0.97);
  dust *= (0.19 + 0.25*clouds + 0.18*grit + 0.12*speck) * mix(1.62, 1.0, p_neutral);
  return vec4(dust, fillw(d + 0.052, 0.095)*cover*smoothstep(0.0,0.12,p_load));
}`,
});
