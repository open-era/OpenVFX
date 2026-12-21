import { defineShape } from '../core/define.ts';

export const flyingArrow = defineShape({
  name: 'drone-arrows-arrow',
  about: 'A bright dart-shaped light arrow pointing along +x with a notched tail, hot central stripe and swept head.',
  params: { width: 0.22, head: 0.56, sweep: 0.42, notch: 0.10, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, PIXEL * 0.52);
  float tipX = 0.78;
  float baseX = tipX - p_head;
  float ay = abs(uv.y);
  float rearX = -0.74 + p_notch * (1.0 - clamp(ay / w, 0.0, 1.0));
  float dShaft = max(ay - w, max((rearX - uv.x) * 0.94, uv.x - baseX));
  float norm = sqrt(p_head * p_head + p_sweep * p_sweep);
  float dEdge = (ay - p_sweep * (tipX - uv.x) / p_head) * (p_head / norm);
  float dHead = max(dEdge, baseX - uv.x);
  float d = min(dShaft, dHead);
  vec3 body = mix(c0, c1, smoothstep(-0.62, 0.42, uv.x));
  float coreW = max(w * 0.38, PIXEL * 0.24);
  float coreShaft = max(ay - coreW, max(-0.66 - uv.x, uv.x - (baseX + p_head * 0.52)));
  float coreHead = max((ay - p_sweep * 0.34 * (tipX - uv.x) / p_head) * (p_head / norm), baseX - uv.x);
  float core = fillw(min(coreShaft, coreHead), 0.16);
  vec3 col = mix(body, c2, core);
  float edgeFade = 1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), ay));
  float glow = EDGE * 0.58 * p_bloom * halo(max(d, 0.0), 0.14 + 0.10 * w) * edgeFade;
  return vec4(inked(col, d), max(fill(d), glow) * edgeFade);
}`,
});

export const droneFrame = defineShape({
  name: 'drone-arrows-frame',
  about: 'A compact four-rotor drone seen from above: guarded rotors, swept arms and a faceted central hull.',
  params: { span: 0.56, depth: 0.41, rotor: 0.22, ring: 0.052, blade: 0.026, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  vec2 mount = vec2(p_span, p_depth);
  vec2 m = q - mount;
  float r = length(m);
  float guard = abs(r - p_rotor) - max(p_ring, PIXEL * 0.55);
  vec2 root = vec2(0.11, 0.08);
  vec2 arm = mount - root;
  float f = clamp(dot(q - root, arm) / dot(arm, arm), 0.0, 1.0);
  float armW = max(mix(0.074, 0.042, f), PIXEL * 0.55);
  float strut = length(q - root - arm * f) - armW;
  vec2 pr = rot2(0.68) * m;
  float bladeW = max(p_blade, PIXEL * 0.45);
  float prop = max(min(abs(pr.x), abs(pr.y)) - bladeW, r - p_rotor + 0.035);
  float hullD = max(max(q.x - 0.24, q.y - 0.34), q.x + 0.62 * q.y - 0.37);
  float panelD = max(max(q.x - 0.16, q.y - 0.24), q.x + 0.62 * q.y - 0.26);
  vec3 hull = mix(c0, c1, fillw(panelD, 0.20));
  hull = mix(hull, c2, fillw(length(uv) - 0.11, 0.14));
  vec3 hullCol = inked(hull, hullD);
  float hullA = fillw(hullD, 0.18);
  float strutA = fillw(strut, 0.16);
  float guardA = fillw(guard, 0.14);
  float propA = fillw(prop, 0.12);
  vec3 col = mix(c0, hullCol, hullA);
  col = mix(col, c1, strutA);
  col = mix(col, c1, guardA);
  col = mix(col, c2, propA);
  float silhouette = min(min(hullD, strut), min(guard, prop));
  float edgeFade = 1.0 - smoothstep(0.78, 0.95, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * 0.42 * p_bloom * halo(max(silhouette, 0.0), 0.18) * edgeFade;
  float a = max(max(max(hullA, strutA), max(guardA, propA)), glow);
  col = mix(col, c1, clamp(glow / max(a, 0.0001), 0.0, 1.0) * 0.5);
  return vec4(col, a * edgeFade);
}`,
});

export const droneLamp = defineShape({
  name: 'drone-arrows-lamp',
  about: 'A bright beacon lens with four tapered diffraction rays; level sets how far the flare opens.',
  params: { level: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  float lensR = 0.19 + 0.11 * p_level;
  float lens = r - lensR;
  float sx = 0.46 + 0.34 * p_level;
  float sy = 0.34 + 0.24 * p_level;
  float rays = sqrt(q.x / sx) + sqrt(q.y / sy) - (0.66 + 0.34 * p_level);
  float d = min(lens, rays);
  vec3 outer = mix(c1, c2, smoothstep(0.18, 0.55, r));
  vec3 col = mix(outer, c0, fillw(lens, 0.20));
  float edgeFade = 1.0 - smoothstep(0.78, 0.95, max(q.x, q.y));
  float glow = EDGE * 0.72 * p_bloom * halo(max(d, 0.0), 0.34 + 0.18 * p_level) * edgeFade;
  return vec4(col, max(fillw(d, 0.16), glow) * edgeFade);
}`,
});
