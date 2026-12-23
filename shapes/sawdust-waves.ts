import { defineShape } from '../core/define.ts';

export const joinersBench = defineShape({
  name: 'joiners-bench',
  about: 'A foreshortened plank top with a pegged apron, mortised legs and a front vise.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x;
  float ax = abs(x);
  float t = clamp((y + 0.19) / 0.46, 0.0, 1.0);
  float end = 0.94 - 0.12 * t;
  float top = max(ax - end, abs(y - 0.04) - 0.23);
  float lip = max(ax - 0.94, abs(y + 0.28) - 0.09);
  float leg = max(abs(ax - 0.72) - 0.082, abs(y + 0.59) - 0.34);
  float rail = max(ax - 0.72, abs(y + 0.72) - 0.048);
  float vice = max(abs(x + 0.43) - 0.16, abs(y + 0.35) - 0.155);
  float handle = max(abs(x + 0.43 + 0.29 * (y + 0.39)) - 0.021, abs(y + 0.44) - 0.225);
  float d = min(min(top, lip), min(min(leg, rail), min(vice, handle)));
  vec3 wood = c0 * (ax < 0.64 ? 0.48 : 0.72);
  if (leg < 0.0 && ax < 0.68) wood = mix(c0, c1, 0.36);
  if (lip < 0.0) {
    wood = mix(c0, c1, 0.14 + 0.1 * sin(58.0*y + 0.6*sin(6.0*x)));
    if (abs(ax - 0.72) < 0.038 && abs(y + 0.28) < 0.042) wood = c2;
    if (y > -0.212) wood = c1;
  }
  if (top < 0.0) {
    float grain = sin(88.0*y + 2.0*sin(x*4.0 + p_grain) + 0.7*sin(x*14.0 + 18.0*y));
    float seam = abs(fract(3.0*t + 0.5) - 0.5);
    wood = mix(c0, c1, 0.24 + 0.08*grain + 0.1*t) * 0.76;
    if (seam < 0.038 || abs(ax - end + 0.09) < 0.007) wood *= 0.53;
    if (abs(y + 0.12) < 0.024 && abs(fract(4.4*x) - 0.5) < 0.085) wood = 0.42*c0;
  }
  if (vice < 0.0) wood = y > -0.25 ? c1 : mix(c0, c2, 0.36);
  if (handle < 0.0 || length(vec2((x+0.43)*1.65,y+0.39)) < 0.062) wood = c2;
  return vec4(inked(wood, d*2.8), fillw(d, 0.07));
}`,
});

export const sawdustDrift = defineShape({
  name: 'sawdust-drift',
  about: 'A travelling bank of broken wood fibres with a dense heel and a loose scalloped crest.',
  params: { phase: 0, height: 0.4, pitch: 2.4, grain: 1, bed: 0, depth: 1, travel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float edge = 1.0 - smoothstep(0.68, 0.91, abs(x));
  float a = 6.2831853 * (0.5*x*p_pitch - p_travel) + p_phase + 0.36*sin(5.0*x + p_phase);
  float crest = pow(0.5 + 0.5*sin(a - 0.38*sin(a)), 1.45);
  float h = (0.044 + p_height * crest * (0.68 + 0.16*cos(7.0*x + p_phase))) * edge;
  float y = uv.y - p_bed;
  float steps = floor(72.0/(p_grain*p_pitch) + 0.5);
  vec2 q = vec2((0.5*x*p_pitch - p_travel)*steps, (y - 0.65*h)*27.0/p_grain);
  vec2 cell = floor(q);
  vec2 id = vec2(mod(cell.x, steps), cell.y) + p_phase;
  float r = hash21(id);
  float f = hash21(id + 13.0);
  vec2 local = fract(q) - vec2(0.31 + 0.38*f, 0.31 + 0.38*r);
  local.y += (r - 0.5)*local.x;
  float chip = max(abs(local.x) - 0.22 - 0.23*r, abs(local.y) - 0.13 - 0.22*f);
  float ridge = max(y - h, -y - 0.036*edge);
  float loose = max(chip/28.0, ridge - (r*r*0.19 + 0.018)*edge*p_depth);
  float packedAmt = ridge + (0.018 + 0.05*f)*p_depth;
  float d = max(abs(x) - 0.9, min(loose, packedAmt));
  float light = clamp(0.34 + 0.44*r + 0.28*cos(a) + 0.34*y/(0.08+h), 0.0, 1.0);
  vec3 dust = mix(c0, c1, light);
  if (f > 0.73 || (ridge > -0.026 && r > 0.53)) dust = c2;
  return vec4(dust, fillw(d, 0.018));
}`,
});
