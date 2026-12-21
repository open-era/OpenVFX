import { defineShape } from '../core/define.ts';

// Both passes share the same bed coordinates, including the individual grains.
export const powderCut = defineShape({
  name: 'powder-cut',
  about: 'Swept powder with a pair of crumbling crests and fine rake marks.',
  params: { age: 0, gap: 0.31, bend: 0.15, phase: 0, settle: 0.7, grit: 1, ridge: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y - 0.13*x - p_bend*sin(3.7*x + p_phase);
  vec2 grainUV = uv*vec2(64.0, 40.0)*p_grit + PLAY*12.0;
  float dust = hash21(floor(grainUV));
  float clump = vnoise(grainUV*0.23);
  float swell = vnoise(uv*vec2(5.0, 4.0) + PLAY*6.0);
  float bed = length(vec2(x*1.04, (y+0.1*x)*1.29)) - 0.87;
  bed += (swell-0.5)*0.17 + (clump-0.5)*0.11 + (dust-0.5)*0.12;
  bed = max(bed, abs(uv.y)-0.96 + (clump-0.5)*0.06);
  float pass = 0.085 + 0.076*x;
  float cleared = smoothstep(pass-0.028, pass+0.028, p_age);
  float delay = 0.05*x + 0.095*(swell-0.5) + 0.085*(clump-0.5);
  float settle = smoothstep(0.15+delay, p_settle+delay, p_age);
  float openCut = cleared*(1.0-settle);
  float gap = (p_gap + 0.055*(clump-0.5) + 0.09*(dust-0.5))*openCut;
  float edge = abs(y)-gap;
  float seam = edge + (1.0-openCut)*0.055;
  float retreat = smoothstep(0.80, 0.975, p_age);
  bed += retreat*(0.53 + dust*0.67 + clump*0.48);
  float d = max(bed, -seam);
  float fleck = smoothstep(0.70, 0.99, dust);
  float shade = clamp(0.24 + swell*0.39 + (clump-0.5)*0.54 + (dust-0.5)*0.46, 0.0, 1.0);
  vec3 col = mix(mix(c1, c0, shade), c2, 0.56*fleck);
  if (p_ridge > 0.5) {
    float width = openCut*(0.115 + 0.08*swell + 0.05*clump);
    float comb = abs(fract(y*19.0 + 0.18*swell)-0.5);
    float rake = max((comb-0.13)*0.05, max(0.42+0.64*settle-dust, abs(y)-gap));
    float bank = max(-edge, edge-width);
    d = max(bed, max(0.055-openCut, min(bank, rake)));
    float crest = 1.0-smoothstep(0.0, 0.63, abs(edge/max(0.001,width)-0.38));
    col = mix(c1, c0, 0.22 + 0.78*crest);
    col = mix(col, c2, (0.25+0.7*fleck)*crest);
  }
  return vec4(inked(col, d*3.0), fillw(d, 0.09));
}`,
});
