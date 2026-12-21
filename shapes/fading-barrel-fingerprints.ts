import { defineShape } from '../core/define.ts';

// A slightly elevated view: each hoop follows the same front arc as the lip.
export const printCask = defineShape({
  name: 'print-cask',
  about: 'Bowed staves, an inset lid and two riveted hoops behind a surface clue.',
  params: { band: 0.06, show: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float w = 0.84 - 0.155*y*y;
  float x = uv.x / w;
  float arch = sqrt(max(0.0, 1.0 - x*x));
  float h = y + 0.115*arch;
  float side = abs(uv.x) - w;
  float lid = length(vec2(uv.x/0.746, (y-0.77)/0.137));
  float body = max(side, max(h-0.77, -0.77-h));
  float d = min(body, (lid-1.0)*0.137);
  float angle = asin(clamp(x, -1.0, 1.0));
  float plank = 3.55*angle + 0.5;
  float seam = abs(fract(plank)-0.5);
  float grain = sin(35.0*plank + 3.0*sin(4.0*y + floor(plank)) + 1.4*sin(12.0*y+plank));
  float light = 0.51 + 0.41*arch - 0.09*x;
  vec3 timber = mix(c0,c1,0.37+0.16*sin(floor(plank)*6.9));
  vec3 col = timber * light * (0.72+0.045*grain + 0.065*sin(13.0*plank+y));
  col *= 0.37+0.63*smoothstep(0.02,0.06,seam);
  float hoop = abs(abs(h)-0.469);
  float line = abs(h)-0.737;
  float metal = min(hoop-p_band,abs(line)-0.028);
  float glint = pow(max(0.0,1.0-abs(x+0.38)),7.0);
  vec3 steel = mix(c0,c2,0.53+0.31*glint) * (0.36+0.36*light+0.35*glint);
  steel += c2*0.26*fillw(abs(metal+0.009)-0.005,0.012);
  float bolt = length(vec2((fract(plank+0.5)-0.5)*0.22,hoop));
  steel *= 1.0-0.64*fillw(bolt-0.019,0.02);
  steel += c2*0.7*fillw(bolt-0.012,0.013);
  col *= 1.0-0.48*fillw(metal-0.014,0.025);
  col = mix(col,steel,fillw(metal,0.025));
  vec3 cap = mix(c0,c1,0.3) * (0.49+0.07*sin(30.0*uv.x));
  cap *= 1.0-0.56*fillw(abs(fract(uv.x*4.0+0.5)-0.5)-0.027,0.05);
  cap = mix(cap,c0*0.19,step(0.79,lid));
  cap = mix(cap,steel,step(0.9,lid));
  col = mix(col,cap,fillw((lid-1.0)*0.137,0.025));
  float veil = abs(h-0.03) + 0.055*vnoise(uv*6.0+PLAY);
  d = max(d,veil-1.06*p_show);
  return vec4(inked(col,d),fillw(d,0.075));
}`,
});

export const latentPrint = defineShape({
  name: 'latent-print',
  about: 'Offset recurving fingertip ridges broken by dry patches as the impression cools.',
  params: { ridges: 6, lean: 0.2, pressure: 1, phase: 0, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*1.36,uv.y);
  q.x *= 1.0 + 0.12*q.y;
  float rim = length(q);
  float dry = vnoise(uv*5.0+p_phase);
  float mask = 0.91-rim + 0.12*(dry-0.5);
  float fade = p_pressure - 0.52*rim - 0.37*dry;
  float area = min(mask,fade);
  if (p_heat > 0.5) {
    float under = fillw(-area,0.1);
    return vec4(mix(c0,c1,rim*0.5),under*halo(rim,1.05));
  }
  // The loop leans into one side of the pad, then opens at the heel.
  vec2 a = q - vec2(0.09,0.14);
  a.x += p_lean*a.y + 0.1*sin(4.5*a.y+p_phase);
  a.y *= 0.83;
  a.y += 0.34*max(0.0,-a.y) * smoothstep(-0.4,0.28,a.x);
  float loopD = length(a);
  float heel = 0.13 - q.y + 0.4*q.x*q.x + 0.065*sin(4.6*q.x + p_phase);
  float dist = mix(loopD,heel,smoothstep(0.39,0.65,-q.y-0.18*q.x));
  float stepSize = max(1.0/p_ridges,PIXEL*3.4);
  float r = dist/stepSize + 0.15*sin(5.0*q.x+3.0*q.y+p_phase);
  float ridge = abs(fract(r)-0.5)*stepSize;
  float thick = stepSize*(0.245+0.085*dry)*smoothstep(0.0,0.16,fade);
  float cut = vnoise(vec2(q.x*8.0+p_phase,q.y*7.0));
  float d = max(ridge-thick,max(-area,(0.13-cut)*0.21));
  float light = (1.0-smoothstep(0.0,0.44,abs(q.y-0.21))) * (1.0-rim*0.6);
  vec3 col = mix(c0,c1,0.35*light);
  col = mix(col,c2,0.24*smoothstep(0.45,0.91,rim));
  return vec4(col,fillw(d,0.036));
}`,
});
