import { defineShape } from '../core/define.ts';

/** A turned jar viewed slightly from above. The band follows the round belly. */
export const glazedJar = defineShape({
  name: 'glazed-jar',
  about: 'Two loop handles, an open rolled lip and a slip-painted diamond frieze on a round pot.',
  params: { phase: 0, band: 0.18, split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float shoulder = smoothstep(0.19, 0.56, y);
  float belly = 0.71 * sqrt(max(0.015, 1.0 - pow(abs((y + 0.06) / 0.90), 2.0)));
  float radius = mix(belly, 0.34 + 0.08 * smoothstep(0.52, 0.73, y), shoulder);
  float body = max(x - radius, max(-0.78 - y, y - 0.73));
  float foot = length(max(abs(vec2(uv.x,y+0.78))-vec2(0.33,0.028),vec2(0.0))) - 0.05;
  float ear = abs(length((vec2(x,y)-vec2(0.63,0.27))*vec2(1.19,0.87))-0.216)-0.068;
  float lip = (length(vec2(uv.x, (y-0.727)*3.35))-0.506)*0.49;
  float edge = min(min(foot, body), min(ear, lip));
  float nx = clamp(uv.x / max(radius,0.12),-1.0,1.0);
  float nz = sqrt(max(0.0,1.0-nx*nx));
  float h = y + 0.105 * nz;
  float light = clamp(0.29 + 0.58*nz - 0.35*nx + 0.28*y,0.0,1.0);
  vec3 clay = mix(c1, c0, light);
  float stripe = abs(h+0.04);
  float tooth = abs(fract(asin(nx)*1.55+p_phase)-0.5);
  float diamond = tooth*2.1 + stripe / p_band;
  float paint = max(fillw(abs(stripe-p_band)-0.023,0.06),fillw(diamond-0.78,0.12));
  clay = mix(clay,c2*(0.6+0.4*light),paint);
  clay = mix(clay,c1,0.7*fillw(abs(h+0.56)-0.032,0.08));
  clay = mix(clay,c2,0.62*fillw(abs(nx+0.55)-0.085,0.06)*smoothstep(0.18,0.35,h)*(1.0-smoothstep(0.44,0.55,h)));
  float seam = abs(uv.x - 0.15 + 0.115*abs(fract(y*2.85 + p_phase)-0.5)*2.0 + y*0.14);
  clay = mix(clay,c1*0.32,fillw(seam-0.025,0.05)*smoothstep(0.0,0.055,p_split*1.47-y-0.81));
  if (ear < body) { clay = mix(c1,c0,0.46+0.31*sin(9.0*y)); }
  if (foot < body) { clay = mix(c1,c2,0.42*light); }
  if (lip < 0.0) {
    float hollow = length(vec2(uv.x, (y-0.754)*4.95))-0.389;
    clay = mix(mix(c0,c2,0.70),c1*0.36,fillw(hollow,0.13));
  }
  return vec4(inked(clay,edge),fillw(edge,0.32));
}`,
});
