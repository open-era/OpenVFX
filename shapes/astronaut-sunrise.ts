import { defineShape } from '../core/define.ts';

export const solarWindow = defineShape({
  name: 'astronaut-solar-window',
  about: 'A low sun opening in a fan of grazing rays, with a horizontal diffraction spike.',
  params: { phase: 0, rays: 11, beam: 0.6, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float ray = 0.5 + 0.5 * cos(p_rays * a + p_phase + 0.7 * sin(3.0*a + p_open));
  float fan = pow(ray, 5.0) * (0.6 + 0.4*cos(5.0*a - p_phase));
  float heart = (0.21 + 0.105 * p_open);
  float body = r - heart;
  float fringe = body - 0.085 - (0.06 + 0.36*fan)*p_beam;
  float beam = abs(uv.y) - 0.023 * p_beam * (1.0 - abs(uv.x));
  float spike = max(beam, abs(uv.x) - 0.94);
  float d = min(fringe, spike);
  float lit = fillw(body, 0.35);
  vec3 sun = mix(c0, c1, 0.25 + 0.7*smoothstep(-heart, heart, uv.y));
  vec3 edge = mix(c2, c0, 0.50 + 0.45*fan);
  vec3 rgb = mix(edge, sun, lit);
  rgb = mix(rgb, c1, 0.56*fillw(spike, 0.05));
  float haze = halo(max(0.0, body), 0.33 + 0.15*p_beam);
  float soft = max(lit, max(0.72*haze, max(0.65*fillw(fringe, 0.3), fillw(spike, 0.05))));
  float alpha = EDGE > 0.2 ? soft : fillw(d, 0.24);
  return vec4(inked(rgb, d*3.0), alpha*(1.0-smoothstep(0.94, 1.0, r)));
}`,
});

export const threshold = defineShape({
  name: 'astronaut-threshold',
  about: 'Sunlight on the deck, broken into bands by slats and interrupted by the moving boots.',
  params: { foot: 0, shadow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv*vec2(1.0, 1.12)) - 0.89;
  float lines = abs(fract(uv.y*3.6+0.5) - 0.5) - 0.33;
  float track = abs(uv.x - p_foot + 0.23*uv.y);
  float shade = p_shadow*(1.0 - smoothstep(0.12,0.21,track))*(1.0-smoothstep(-0.04,0.05,uv.y));
  vec3 rgb = mix(c2, c0, clamp(1.0 - length(uv), 0.0, 1.0));
  rgb = mix(rgb, c1, 0.48*fillw(abs(uv.y)-0.06,0.06));
  float edge = max(d,lines*0.28);
  return vec4(inked(rgb*(1.0-0.91*shade), edge*4.0), fillw(edge,0.18));
}`,
});

export const pressureSuit = defineShape({
  name: 'astronaut-pressure-suit',
  about: 'Jointed pressure suit, boot treads, neck seal and mirrored visor catching the ascending sun.',
  params: { step: 0, lift: 0, rim: 0.034, light: 1, visor: 1 },
  glsl: `float suitBox(vec2 q, vec2 b, float k) {
  vec2 e = abs(q) - b + k;
  return min(max(e.x,e.y),0.0) + length(max(e,0.0)) - k;
}
float suitLink(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v),0.0,1.0))-r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 head = q-vec2(0.045,0.575);
  float shell = length(head)-0.302;
  float seal = suitBox(q-vec2(0.0,0.30), vec2(0.248,0.056), 0.036);
  float chest = suitBox(q-vec2(0.0,0.014),vec2(0.246,0.315),0.115);
  float belt = suitBox(q+vec2(0.0,0.197),vec2(0.26,0.062),0.032);
  float torso = min(min(chest,seal),belt);
  float limbs = 2.0;
  float bands = 2.0;
  for (int i = 0; i < 2; ++i) {
    float side = float(i)*2.0-1.0;
    float f = side*p_step;
    float up = max(0.0,side*p_lift);
    vec2 hip = vec2(side*0.12,-0.23);
    vec2 knee = vec2(side*0.157+0.079*f+0.065*up,-0.52+0.092*up);
    vec2 boot = vec2(side*0.195+0.117*f,-0.862+0.14*up);
    float leg = min(suitLink(q,hip,knee,0.119),suitLink(q,knee,boot,0.101));
    float sole = suitBox(q-boot-vec2(0.027,0.0),vec2(0.141,0.086),0.045);
    float gaiter = suitBox(q-mix(boot,knee,0.38),vec2(0.115,0.048),0.023);
    vec2 shoulder = vec2(0.245*side,0.175);
    vec2 elbow = vec2(side*0.35-0.042*f,-0.048);
    vec2 glove = vec2(side*0.383-0.084*f,-0.261+0.064*side*p_lift);
    float arm = min(suitLink(q,shoulder,elbow,0.111),suitLink(q,elbow,glove,0.084));
    arm = min(arm,length(q-glove)-0.094);
    float cuff = suitBox(q-mix(elbow,glove,0.56),vec2(0.098,0.036),0.02);
    limbs = min(limbs,min(min(leg,sole),min(arm,min(gaiter,cuff))));
    bands = min(bands,min(cuff,gaiter));
  }
  float d = min(min(limbs,torso),shell);
  float light = 0.25 + 0.75*p_light;
  vec3 shade = c0*(0.105 + 0.10*light);
  vec3 rgb = mix(shade, c0*0.52, fillw(bands,0.05));
  rgb = mix(rgb,c0*0.34,fillw(torso,0.3));
  rgb = mix(rgb,shade,fillw(min(belt,seal),0.08));
  float chestPlate = suitBox(q-vec2(0.043,0.058),vec2(0.148,0.107),0.025);
  rgb = mix(rgb,c0*0.15,fillw(chestPlate,0.1));
  float lamp = suitBox(q-vec2(0.067,0.087),vec2(0.082,0.018),0.007);
  rgb = mix(rgb,c1,fillw(lamp,0.04)*light);
  rgb = mix(rgb,shade,fillw(shell,0.35));
  float border = min(d, min(shell,torso));
  float rim = fillw(abs(border+0.5*p_rim)-p_rim,0.06);
  float facing = smoothstep(-0.33,0.29,q.x+0.32*q.y);
  rgb = mix(rgb, mix(c1,c2,0.26*facing), rim*light*(0.18+0.82*facing));
  vec2 glass = (head-vec2(0.056,0.003))/p_visor;
  float lens = suitBox(glass,vec2(0.219,0.176),0.129);
  float horizon = glass.y+0.026+0.93*glass.x*glass.x-0.078*light;
  vec3 mirror = mix(c0*0.055,c0*0.45,smoothstep(0.0,0.19,horizon));
  mirror = mix(mirror,c1,light*(0.3+0.7*smoothstep(-0.15,0.2,glass.x))*fillw(abs(horizon)-0.016,0.04));
  float gleam = suitLink(glass,vec2(0.094,0.117),vec2(0.142,0.094),0.018);
  mirror = mix(mirror,c2,light*fillw(gleam,0.04));
  rgb = mix(rgb,c1*light,fillw(lens+0.002,0.17));
  rgb = mix(rgb,mirror,fillw(lens+0.023,0.17));
  return vec4(inked(rgb,d*5.0),fillw(d,0.15));
}`,
});
