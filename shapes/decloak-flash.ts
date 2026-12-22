import { defineShape } from '../core/define.ts';

// Both surfaces use the same distance from the clasp, so the bright edge of the
// departing fabric is also the leading edge of the light on the person below.
export const brokenCloak = defineShape({
  name: 'broken-cloak',
  about: 'Hood and pleated mantle split by a wave of light, revealing a masked scout.',
  params: { cloth: 0, hem: 0.61, reach: 0, rim: 0.035, stance: 0.22, phase: 0, exit: 0, drift: 0, side: 0 },
  glsl: `float seam(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v * t) - mix(ra, rb, t);
}
vec4 shape(vec2 uv) {
  float y = uv.y;
  float side = sign(uv.x);
  float sideMask = p_side < -0.5 ? step(uv.x, 0.004) : p_side > 0.5 ? step(-0.004, uv.x) : 1.0;
  vec2 q = vec2(abs(uv.x), y);
  float wave = length((uv - vec2(0.0, 0.34)) * vec2(1.48, 1.0));
  float front = wave - p_reach;
  if (p_cloth > 0.5) {
    // The last scraps trail farther at the hem than at the shoulder.
    float drop = clamp((0.41-y)*0.83, 0.0, 1.0);
    float fold = 0.5 + 0.5 * cos(uv.x * 24.0 / (0.64 + drop) + 0.7 * sin(y * 5.0 + p_phase));
    float edge = 0.255 + (p_hem - 0.255) * pow(drop, 1.36) + 0.025 * sin(7.0*y + p_phase*side);
    float peel = 1.0 - smoothstep(0.0, 0.38, front);
    float x = q.x - p_drift * peel * (0.46 + drop + 0.18 * sin(18.0*y + p_phase));
    float hem = -0.81 + 0.11 * fold + 0.08 * drop * sin(uv.x * 8.0 + p_phase);
    float mantle = max(max(x - edge, hem-y), y - 0.56 + 0.46 * x);
    float hood = length(vec2(x, (y-0.623)*0.88)) - (0.237 - 0.09*(y-0.62));
    float tear = front + 0.078 * sin(18.0*uv.x + y*5.0) + 0.048*sin(y*31.0+p_phase);
    float split = -x - 0.12 * (1.0 - peel);
    float d = max(min(hood, mantle), max(-tear, split));
    float mask = length(vec2(x, (y-0.612)*1.07)) - 0.163 + 0.32*(y-0.612);
    float band = abs(y - 0.32 + x*0.63) - 0.027;
    vec3 rgb = mix(c0*0.17, c0*0.62, smoothstep(0.24, 0.83, fold));
    rgb = mix(rgb, c1*0.58, fillw(hood, 0.2));
    rgb = mix(rgb, c0*0.08, fillw(mask, 0.14));
    rgb = mix(rgb, c1, max(fillw(band, 0.04), fillw(-d-p_rim, 0.04)));
    rgb = mix(rgb, c2, max(fillw(tear-p_rim*1.8, 0.06), fillw(x+abs(y-0.32)-0.07, 0.07)));
    return vec4(inked(rgb, d*2.5), fillw(d, 0.25) * sideMask);
  }
  float foot = p_stance + side*0.035;
  float shoulder = seam(q, vec2(0.0,0.342), vec2(0.204,0.332), 0.139,0.104);
  float arm = seam(q, vec2(0.212,0.325), vec2(0.31,0.063+side*0.04), 0.091,0.062);
  float wrist = seam(q, vec2(0.31,0.063+side*0.04), vec2(0.34-side*0.04,-0.164+side*0.04), 0.063,0.049);
  float fist = length(q-vec2(0.34-side*0.04,-0.185+side*0.04))-0.061;
  float trunk = max(q.x - 0.144 - 0.068 * smoothstep(0.0,0.3,y), abs(y-0.115)-0.242);
  float neck = max(q.x-0.076, abs(y-0.46)-0.104);
  float head = length(vec2(q.x, (y-0.633)*0.83)) - min(0.144, 0.15 + (y-0.61)*0.23);
  vec2 knee = vec2(foot*0.83, -0.403+0.042*side);
  float leg = seam(q,vec2(0.092,-0.105),knee,0.109,0.078);
  float boot = seam(q,knee,vec2(foot,-0.76),0.083,0.052);
  float toe = seam(q,vec2(foot,-0.765),vec2(foot+0.098,-0.809),0.064,0.044);
  float d = min(min(min(shoulder,trunk),min(head,neck)),min(min(arm,wrist),min(fist,min(leg,min(boot,toe)))));
  float rim = fillw(-d-p_rim,0.05);
  float visor = max(abs(y-0.637-q.x*0.22)-0.024, q.x-0.115);
  float collar = abs(y-0.21-q.x*0.63)-0.035;
  float sash = min(abs(y+0.018+0.2*uv.x)-0.033, max(collar, q.x-0.215));
  float facets = smoothstep(-0.05,0.045,uv.x+0.32*y-0.02) * 0.35 + 0.25*fillw(min(boot, wrist),0.1);
  vec3 rgb = mix(c0*0.29, c1, facets);
  rgb = mix(rgb,c1,max(rim,fillw(sash,0.04)));
  rgb = mix(rgb,c2,max(fillw(visor,0.03),fillw(abs(front)-0.13,0.06)));
  float slat = abs(fract(y*8.0 + 0.18*sin(uv.x*7.0 + p_phase))-0.5) * 0.125;
  float cut = slat - 0.11 + p_exit*0.14;
  float body = max(d + 0.042*p_exit, front);
  return vec4(inked(rgb,body*3.0),fillw(max(body,cut),0.13));
}`,
});
