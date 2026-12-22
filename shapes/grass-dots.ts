import { defineShape } from '../core/define.ts';

export const grassFan = defineShape({
  name: 'grass-fan',
  about: 'A row of tufts with five curved blades sharing each root.',
  params: { bend: 0, shade: 1, seed: 0, rows: 8, height: 1.65, half: 2.2, base: -0.61, slot: -1, slots: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_half + 0.68, 1.32 + p_height*0.5);
  float slot = (q.x/p_half+1.0)*0.5*p_rows;
  float dist = 2.0;
  vec3 leaf = c0;
  for (int j = -1; j <= 1; j++) {
    float k = floor(slot) + float(j);
    float rem = k - p_slots * floor((k + 0.25) / p_slots);
    float inSlot = p_slot < 0.0 ? 1.0 : step(abs(rem - p_slot), 0.25);
    float valid = step(0.0,k)*(1.0-step(p_rows,k))*inSlot;
    float f = (k+0.5)*2.0/p_rows-1.0;
    float seed = hash21(vec2(k, p_seed*20.0));
    float h = (q.y - p_base - 0.21*f*f - 0.1*(seed-0.5)) / (p_height*(0.77+0.27*seed));
    float local = (slot-k-0.5)/1.52;
    float bend = p_bend * sin(6.2831853*U - 2.0*f + seed*0.8);
    for (int i = 0; i < 5; i++) {
      float n = float(i)-2.0;
      float r = hash21(vec2(n, seed*23.0));
      float t = h / (0.86 + 0.14*r - 0.15*abs(n));
      float x = local - n*(0.14 + t*t*0.15) - bend*t*t;
      float w = (0.12 + 0.055*r)*(1.0 - t*t);
      float root = -h - 0.03 + local*local*0.72 + 0.052*r;
      float d = mix(2.0, max(abs(x)-w, max(root, t-1.0)), valid);
      if (d < dist) {
        dist = d;
        vec3 side = mix(c0, c1, smoothstep(0.0, 0.85, t));
        leaf = mix(side, c2, 0.25*t*t) * p_shade * (0.54 + 0.38*t + 0.15*step(0.0,x));
      }
    }
  }
  return vec4(inked(leaf, dist*2.2), fillw(dist, 0.2));
}`,
});

export const grassLight = defineShape({
  name: 'grass-light',
  about: 'Staggered dots with independent pulses and a wave of closing circles.',
  params: { half: 2.2, count: 10, pulse: 0.6, radius: 0.14, beats: 2, seed: 0, intro: 0, calm: 0, slot: -1, slots: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_half + 0.68, 1.36);
  float slot = (q.x/p_half+1.0)*0.5*p_count;
  float best = 0.0;
  vec3 tint = c0;
  for (int j = -3; j <= 3; j++) {
    float k = floor(slot)+float(j);
    float rem = k - p_slots * floor((k + 0.25) / p_slots);
    float inSlot = p_slot < 0.0 ? 1.0 : step(abs(rem - p_slot), 0.25);
    float valid = step(0.0,k)*(1.0-step(p_count,k))*inSlot;
    float r = hash21(vec2(k, p_seed*20.0));
    float s = hash21(vec2(k+2.0, 11.0+p_seed*15.0));
    float f = (k+0.3+0.4*r)*2.0/p_count-1.0;
    float y = 0.39 - mod(k, 2.0)*0.45 + 0.34*(s-0.5) + 0.09*cos(4.0*f);
    float pulse = 1.0 + 0.46*p_pulse*sin(6.2831853*(U*p_beats+r));
    float age = U*1.1 - (f+1.0)*0.16;
    float radius = p_radius*(0.85+0.3*s);
    vec2 local = (q-vec2(p_half*f,y))/radius;
    float scale = mix(pulse, 1.07*(1.0-smoothstep(0.18,0.49,age)), p_intro);
    float d = length(local) - scale;
    float body = fillw(d, 0.55) * smoothstep(0.0,0.14,scale);
    float glow = EDGE*0.52*halo(max(d,0.0),0.65)*smoothstep(0.0,0.5,scale);
    float circle = abs(length(local) - mix(2.13-age,1.34,p_calm));
    float wave = p_intro*stroke(circle,0.19)*smoothstep(0.0,0.12,age)*(1.0-smoothstep(0.37,0.67,age));
    float a = valid * max(wave,max(body,glow));
    if (a > best) {
      best = a;
      float shine = fillw(length(local - vec2(-0.28,0.34)*scale) - 0.3*scale, 0.22);
      tint = mix(c2,inked(mix(c0,c1,0.54*shine),d),body);
    }
  }
  return vec4(tint,best);
}`,
});
