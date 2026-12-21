import { defineShape } from '../core/define.ts';

/** Each span has its own string of coals. The end coals are shared at the bends. */
export const emberCrown = defineShape({
  name: 'ember-crown',
  about: 'Broken arcs of hot coals tracing the tips and bowed rim of a hovering crown.',
  params: { grain: 0.053, phase: 0, time: 0, flicker: 1, rim: 0, flare: 1 },
  glsl: `vec2 coalSpan(vec2 q, vec2 a, vec2 b, float tag, float grain, float clock) {
  vec2 span = b - a;
  float len = length(span);
  vec2 dir = span / len;
  vec2 local = vec2(dot(q-a,dir), dot(q-a,vec2(-dir.y,dir.x)));
  float count = max(2.0, floor(len / (grain * 1.67) + 0.5));
  float stepLen = len / count;
  float id = clamp(floor(local.x / stepLen + 0.5), 0.0, count);
  float seed = hash21(vec2(id + (id == 0.0 && a.x == 0.0 ? 0.0 : tag), p_phase));
  float pulse = sin(clock + 6.2831853 * seed - id * 0.85);
  float heat = 0.5 + 0.29 * pulse * p_flicker + 0.41 * (seed - 0.5);
  float size = grain * (0.75 + 0.47 * heat);
  float y = local.y - (seed - 0.5) * grain * 0.65;
  float x = local.x - id * stepLen;
  float d = max(abs(x) * 0.98 + abs(y) * 0.64, abs(y) + 0.32 * abs(x)) - size;
  return vec2(d, heat);
}
vec2 hotter(vec2 a, vec2 b) {
  return a.x < b.x ? a : b;
}
vec4 shape(vec2 uv) {
  float clock = p_time * 6.2831853;
  vec2 q = vec2(abs(uv.x), uv.y);
  float tag = uv.x < 0.0 ? 35.0 : 0.0;
  float r = max(0.65 * PIXEL, p_grain);
  vec2 foot = vec2(0.65,-0.36);
  vec2 coal;
  if (p_rim > 0.5) {
    q.y -= 0.20 * q.x * q.x;
    coal = coalSpan(q, vec2(0.0,-0.445), vec2(0.65,-0.445), tag, r*1.16, clock);
    coal = hotter(coal, coalSpan(q, vec2(0.0,-0.60), vec2(0.625,-0.60), tag+13.0, r*0.71, clock));
  } else {
    vec2 king = vec2(0.0,0.555);
    vec2 first = vec2(0.218,-0.12);
    vec2 prince = vec2(0.423,0.37);
    vec2 second = vec2(0.585,-0.095);
    vec2 wing = vec2(0.82,0.255);
    coal = coalSpan(q, king, first, tag, r, clock);
    coal = hotter(coal, coalSpan(q, first, prince, tag+5.0, r, clock));
    coal = hotter(coal, coalSpan(q, prince, second, tag+10.0, r, clock));
    coal = hotter(coal, coalSpan(q, second, wing, tag+15.0, r, clock));
    coal = hotter(coal, coalSpan(q, wing, foot, tag+20.0, r, clock));
    // A separate lick of flame hovers over each apex, lifted off the line of coals.
    vec2 top = q.x < 0.21 ? king : (q.x < 0.62 ? prince : wing);
    float wave = p_flicker * sin(clock + top.x * 17.0 + p_phase);
    vec2 tip = q - top - vec2(0.018 * wave, 0.146 + 0.018 * wave);
    float lift = clamp(tip.y / (0.17*p_flare), 0.0, 1.0);
    tip.x += tip.y * (0.29 * wave - 0.18 * top.x) + 0.042 * sin(lift * 4.8 + tag) * lift;
    float d = length(vec2(tip.x, min(0.0,tip.y))) - 0.055 * p_flare * (1.0 + 0.12 * wave) * (1.0 - lift);
    d = max(d, tip.y - 0.17 * p_flare);
    coal = hotter(coal, vec2(d, 0.86 + 0.11 * wave));
  }
  float hot = clamp(coal.y - coal.x / r * 0.29, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.08,0.56,hot));
  rgb = mix(rgb, c2, smoothstep(0.62,1.0,hot));
  float bloom = EDGE * 0.48 * halo(max(0.0,coal.x), 1.9*r);
  bloom *= 1.0 - smoothstep(0.87, 0.997, max(q.x, abs(uv.y)));
  return vec4(inked(rgb, coal.x * 4.5), max(fillw(coal.x, r), bloom));
}`,
});
