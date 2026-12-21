import { defineShape } from '../core/define.ts';

// The wings hinge at the thorax. Their tips sweep back on the return stroke.
export const silkwing = defineShape({
  name: 'scatter-silkwing',
  about: 'A pair of swept forewings, round hindwings, crescent eyespots and fine antennae.',
  params: { open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y) * 1.32;
  vec2 w = vec2(q.x / p_open, q.y - (1.0-p_open)*q.x*0.52);
  float x = w.x;
  float top = w.y - (0.21 + 0.55*x - 0.21*x*x);
  float bottom = -w.y - 0.12 + 0.07*x;
  float edge = x - 0.78 - 0.29*w.y;
  float fore = max(max(top,bottom),edge) + 0.045*exp(-14.0*abs(top-edge));
  vec2 hind = vec2(w.x-0.32, w.y+0.245+0.34*(w.x-0.32));
  float rear = length(hind*vec2(0.93,1.13))-0.32;
  float wing = min(fore,rear) * p_open;
  float body = (length((q-vec2(0.0,-0.07))*vec2(1.0,0.235))-0.115)*1.8;
  vec2 feeler = q-vec2(0.0,0.29);
  vec2 twig = vec2(0.22,0.35);
  float horn = length(feeler-twig*clamp(dot(feeler,twig)/dot(twig,twig),0.0,1.0))-0.032;
  float d = min(wing,min(body,horn));
  float band = smoothstep(0.48,0.55,x+0.13*sin(7.0*w.y));
  vec3 silk = mix(c0,c1, max(band,1.0-smoothstep(-0.13,-0.06,w.y)));
  float eye = length((w-vec2(0.57,0.195))*vec2(1.0,1.32));
  float fleck = max(fillw(eye-0.102,0.12),fillw(length(w-vec2(0.34,-0.33))-0.067,0.08));
  float spine = fillw(min(body,horn),0.16);
  vec3 paint = mix(silk,c2,max(spine,fleck));
  float aura = EDGE*0.57*halo(max(0.0,d),0.17);
  return vec4(inked(paint,d),max(fillw(d,0.45),aura));
}`,
});

export const wickLantern = defineShape({
  name: 'silkwing-lantern',
  about: 'A loop handle and peaked cap shelter a pane of light that sinks to the wick.',
  params: { flame: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x),uv.y);
  float loopD = abs(length(q-vec2(0.0,0.65))-0.205)-0.055;
  float cap = max(abs(q.y-0.46)-0.15,q.x+1.35*(q.y-0.46)-0.35);
  float foot = max(q.x-0.47,abs(q.y+0.59)-0.085);
  float box = max(q.x-0.425-0.075*q.y,abs(q.y+0.1)-0.44);
  float d = min(min(loopD,cap),min(foot,box));
  float pane = max(q.x-0.33-0.075*q.y,abs(q.y+0.1)-0.375);
  float hot = p_flame * (1.0-smoothstep(0.05,0.46,length(q-vec2(0.0,-0.31+0.21*p_flame))));
  vec3 glass = mix(mix(c0,c1,p_flame),c2,hot);
  vec3 metal = mix(c0,c1,0.45*fillw(abs(q.y+0.56)-0.03,0.1));
  float glassAlpha = 1.0 - (1.0-p_flame)*fillw(pane,0.36);
  return vec4(inked(mix(metal,glass,fillw(pane,0.36)),d),fillw(d,0.45)*glassAlpha);
}`,
});
