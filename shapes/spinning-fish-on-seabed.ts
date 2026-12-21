import { defineShape } from '../core/define.ts';

// Both passes use the same fixed sand coordinates. Only the caustics drift.
export const fishBank = defineShape({
  name: 'fish-bank',
  about: 'A scalloped bank of ripple marks under crossing threads of refracted light.',
  params: { pass: 0, phase: 0, tide: 0, bars: 6, light: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_phase, 0.0);
  float rim = length(uv) - 0.847 + 0.047 * sin(7.0*q.x + 3.0*uv.y)
    + 0.028 * cos(16.0*uv.y - 4.0*q.x) + 0.023 * (vnoise(11.0*q) - 0.5);
  float bank = fillw(rim, 0.38);
  float ridge = (uv.y + 0.095*sin(3.6*q.x + uv.y*2.0) + 0.045*sin(6.0*q.x-uv.y*4.0)) * 3.14*p_bars;
  float crest = 0.5 + 0.5 * sin(ridge + 0.42*sin(ridge));
  float grain = hash21(floor(q*91.0));
  if (p_pass < 0.5) {
    vec3 sand = mix(c1, c0, 0.29 + 0.54*crest);
    sand = mix(sand, c2, 0.12 + 0.21*crest*crest);
    sand *= (0.83 + 0.10*grain + 0.06*step(0.94,grain)) * p_light;
    return vec4(inked(sand, rim*2.7), bank);
  }
  vec2 w = 10.0*q + vec2(sin(5.0*uv.y+p_tide), cos(4.0*q.x-p_tide));
  float a = sin(w.x + 1.45*cos(w.y*0.65+p_tide));
  float b = sin(w.y + 1.25*sin(w.x*0.69-p_tide));
  float seam = abs(a + 0.76*b + 0.29*sin(w.x+w.y));
  float ray = fillw((seam - 0.096 - 0.068*crest)*0.075, 0.085);
  float speck = fillw(length(fract(q*16.0)-0.5)*0.06-0.006, 0.04) * step(0.73,hash21(floor(q*16.0)));
  vec3 tint = mix(c0, c2, 0.54 + 0.38*crest);
  return vec4(tint*p_light, bank*max(speck, ray*fillw(rim+0.085,0.25)));
}`,
});

export const turningFish = defineShape({
  name: 'turning-fish-cast',
  about: 'A fish cast onto the floor, with trailing fin tips, a narrow wrist and a beating split tail.',
  params: { beat: 0, bend: 0.15, girth: 1, fork: 0.3, shade: 0.18, blur: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  // Leave room for the penumbra even when the closing quad is only a few pixels wide.
  vec2 local = uv * 1.4;
  float x = local.x - 0.096;
  float aft = smoothstep(-0.28,0.95,-x);
  float flex = p_bend * aft * sin(p_beat + 3.1*x);
  vec2 q = vec2(x, abs(local.y - flex)/p_girth);
  // A rounded snout tapering back to a slim peduncle.
  float body = (length(vec2((q.x-0.115)/0.686, q.y/(0.24+0.14*q.x))) - 1.0)*0.29;
  float wrist = length(vec2(q.x-clamp(q.x,-0.59,-0.34),q.y))-0.056;
  float fin = max(max(q.y - 0.415, -0.105-q.x+0.32*(0.415-q.y)),
    q.x-0.30+1.39*(q.y-0.16));
  float tip = q.y / p_fork;
  float tail = max(max(q.x+0.48+0.38*tip*tip, -q.x-0.705-0.205*tip), q.y-p_fork);
  float d = min(min(body, wrist), min(fin,tail));
  float pen = max(0.0,d);
  float cover = fillw(d,0.28);
  float blur = halo(pen,p_blur);
  vec3 dye = mix(c1, c0, 0.38+0.2*q.x);
  dye = mix(dye,c2,0.14+0.26*smoothstep(-0.09,0.02,d));
  return vec4(inked(dye*p_shade,d*2.5), mix(cover,blur,0.46*EDGE));
}`,
});
