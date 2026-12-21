import { defineShape } from '../core/index.ts';

// All three passes use the same wall coordinates. The leading edge grows faster
// in damp vertical channels, then follows the horizontal joints out to the sides.
export const clayWallMoss = defineShape({
  name: 'clay-wall-moss',
  about: 'Hand-pressed adobe courses, a climbing cushion of moss and its spore stalks.',
  params: { pass: 0, phase: 1, courses: 5, front: 0, spread: 0.4, grain: 8, sprouts: 8, stem: 0.12 },
  glsl: `
float mossLevel(vec2 q) {
  float wave = q.x + 0.087*sin(5.1*q.y + p_phase) + 0.045*sin(12.0*q.y);
  float ridge = 0.5 + 0.5*cos(9.0*wave + p_phase);
  float fin = 0.5 + 0.5*cos(18.0*wave - 1.7*p_phase);
  float dry = 0.5+0.5*sin(4.4*q.x - 1.7*p_phase);
  return q.y + p_spread * (0.95 - 0.83*ridge - 0.33*fin + 0.48*abs(q.x) + 0.8*dry);
}
vec4 shape(vec2 uv) {
  vec2 seed = vec2(p_phase, 2.1*p_phase);
  vec2 q = uv + 0.018*vec2(vnoise(11.0*uv + seed), vnoise(15.0*uv - seed)) - 0.009;
  float h = (q.y + 0.85)*p_courses/1.70;
  float row = floor(h);
  float col = 1.52*q.x + 0.5*mod(row,2.0) + 0.13*hash21(vec2(row,p_phase));
  vec2 cell = vec2(floor(col),row);
  vec2 f = fract(vec2(col,h)) - 0.5;
  float clay = hash21(cell + seed);
  float grit = vnoise(q * 49.0 + seed);
  float pits = vnoise(q * 26.0 - seed);
  float edge = 0.879 + 0.028*hash21(vec2(row+1.0,p_phase)) - 0.052*pow(abs(2.0*f.y),6.0);
  float frame = max(abs(q.x)-edge, abs(q.y)-0.85);
  if (p_pass < 0.5) {
    vec2 corner = abs(f) - vec2(0.373,0.36);
    float joint = min(max(corner.x,corner.y),0.0) + length(max(corner,0.0)) - 0.11;
    float bevel = smoothstep(-0.13,0.0,joint);
    float crack = abs(f.x - 0.24*sign(clay-0.5) - 0.18*f.y - 0.19*(pits-0.5));
    float split = (1.0-smoothstep(0.004,0.017,crack))*smoothstep(-0.22,0.27,f.y)*step(0.52,clay);
    float tone = 0.49 + 0.32*clay + 0.21*(pits-0.5) + 0.17*(grit-0.5) + 0.17*f.y;
    tone += bevel * (0.78*f.y - 0.2*f.x) - 0.5*split;
    tone *= 1.0 - 0.82*smoothstep(-0.005,0.022,joint);
    vec3 earth = mix(c1*0.39,c0*0.84,clamp(tone,0.0,1.0));
    earth = mix(earth,c2,0.42*smoothstep(0.84,1.18,tone));
    return vec4(inked(earth,frame),fillw(frame,0.15));
  }
  if (p_pass < 1.5) {
    vec2 tiles = q * vec2(p_grain,1.14*p_grain) + seed;
    tiles += 0.32*vec2(sin(10.0*q.y+p_phase),sin(11.0*q.x-3.0*q.y));
    vec2 base = floor(tiles);
    vec2 local = fract(tiles);
    float d = 2.0;
    float gleam = 0.0;
    float shade = 0.0;
    for (int i=0; i<4; i++) {
      vec2 key = vec2(float(i%2),float(i/2));
      float r = hash21(base+key);
      vec2 offset = 0.46*(vec2(r,hash21(base+key+7.13))-0.5);
      vec2 v = local-key-offset;
      vec2 root = q-v/vec2(p_grain,1.14*p_grain);
      float wet = mossLevel(root)-0.075*pow(abs(2.0*f.y),3.0);
      float grow = smoothstep(0.0,0.29,p_front-wet);
      float pad = length(v) - grow*(0.62+0.29*r) + 0.12*(1.0-grow);
      if (pad < d) {
        d = pad;
        gleam = dot(v,vec2(-0.38,0.84));
        shade = r;
      }
    }
    float border = max(abs(q.x)-edge-0.024,abs(q.y)-0.873);
    float rim = max(border,(d + 0.22*(grit-0.5))/p_grain);
    float lightness = 0.39+0.32*shade + 0.69*gleam + 0.36*(grit-0.5) + 0.23*(pits-0.5);
    vec3 coat = mix(mix(c1,c0,0.45)*0.32,c0*0.82,smoothstep(0.08,0.77,lightness));
    coat = mix(coat,c2,smoothstep(0.61,1.04,lightness)*0.88);
    return vec4(inked(coat,rim*2.6),fillw(rim,0.085));
  }
  vec2 stalkGrid = vec2(uv.x*p_sprouts, uv.y*3.1) + seed;
  stalkGrid.y += hash21(vec2(floor(stalkGrid.x),p_phase));
  vec2 id = floor(stalkGrid);
  float n = hash21(id);
  vec2 at = vec2(0.37+0.27*n,0.14+0.22*hash21(id+1.6));
  vec2 v = (fract(stalkGrid)-at)/vec2(p_sprouts,3.1);
  vec2 root = uv-v;
  float grown = smoothstep(0.14,0.42,p_front-mossLevel(root));
  float len = p_stem*grown*(0.54+0.46*n);
  if (abs(root.x)>0.83 || root.y < -0.84 || root.y > 0.76 || len<0.004) return vec4(0.0);
  float t = clamp(v.y/len,0.0,1.0);
  float bend = (n-0.5)*0.52/p_sprouts;
  float stem = length(v-vec2(bend*t*t*grown,t*len))-0.009*grown;
  vec2 cap = v-vec2(bend*grown,len);
  float head = length(vec2(cap.x,0.72*cap.y))-0.025*grown;
  float dist = min(stem,head);
  vec3 tip = mix(c0,c1,smoothstep(-0.01,0.0,stem-head));
  tip = mix(tip,c2,smoothstep(0.0,0.016,cap.y));
  return vec4(inked(tip,dist*9.0),fillw(dist,0.024));
}`,
});
