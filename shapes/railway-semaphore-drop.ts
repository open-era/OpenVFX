import { defineShape } from '../core/define.ts';

export const semaphorePost = defineShape({
  name: 'semaphore-post',
  about: 'A fluted post with a ladder, cast shoe, collars and finial.',
  params: { rungs: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float shaft = max(abs(x) - .205, abs(y + .02) - .88);
  float ladder = max(abs(x + .71) - max(.084, PIXEL*.55), abs(y + .109) - .756);
  float crossbar = max(abs(x + .44) - .31, abs(fract((y + .8)*p_rungs/1.34 + .5) - .5)*1.34/p_rungs - max(.024, PIXEL*.17));
  crossbar = max(crossbar, abs(y + .13) - .70);
  float foot = max(abs(x) - .46 + .65*(y + .94), abs(y + .83) - .12);
  float band = max(abs(x) - .32, min(abs(y - .44), abs(y + .69)) - .036);
  float crown = length(vec2(x*.32, y - .858)) - .092;
  float d = min(min(shaft, min(ladder, crossbar)), min(foot, min(crown, band)));
  vec3 metal = mix(c1, c0, .18 + .82*(1.-smoothstep(.0, .2, abs(x + .08))));
  if (x < -.23) metal = mix(c1, c0, .55);
  if (foot < .001) metal = mix(c1, c0, .65 - .55*x);
  if (band < .001 || crown < .001) metal = mix(c2, c1, smoothstep(.0,.30,x));
  return vec4(inked(metal, d*3.), fillw(d, .15));
}`,
});

export const semaphoreBlade = defineShape({
  name: 'semaphore-blade',
  about: 'A bevelled enamel semaphore paddle with a reflective band and two fasteners.',
  params: { stripe: .47 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float d = max(abs(x)-.966, (abs(y)-.83)*.19);
  d = max(d, abs(x)+abs(y)*.19-1.068);
  float stripe = abs(x - p_stripe) - .142;
  vec3 enamel = mix(c0, c1, fillw(stripe,.15));
  enamel = mix(enamel, c2, .72*smoothstep(.55,.67,-y));
  enamel = mix(enamel, c1, .65*smoothstep(.56,.68,y));
  float bolt = length(vec2(x+.48,(abs(y)-.39)*.19))-.036;
  enamel = mix(enamel, c2, fillw(bolt, .09));
  return vec4(inked(enamel, d*3.6), fillw(d,.24));
}`,
});

export const semaphoreGlass = defineShape({
  name: 'semaphore-glass',
  about: 'A curved ribbed signal lens in a stepped metal bezel.',
  params: { shine: .2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - .93;
  float flare = max(0., 1.-length(uv+vec2(.08,.12))*1.46);
  vec3 glass = mix(c0*.58, c0, .36+.64*flare+.12*cos(r*43.));
  glass = mix(glass, c2, .38*flare*flare);
  float glint = length((uv-vec2(-p_shine,.31))*vec2(.78,1.45))-.122;
  glass = mix(glass,c2,fillw(glint,.16));
  vec3 metal = mix(c1,c2,.24+.24*uv.y);
  metal = mix(metal,c1*.34,fillw(r-.831,.15));
  vec3 face = mix(metal,glass,fillw(r-.677,.18));
  return vec4(inked(face,d),fillw(d,.36));
}`,
});
