import { defineShape } from '../core/define.ts';

export const slingLoad = defineShape({
  name: 'sling-load',
  about: 'A riveted I-section and two basket slings, swinging as one about a pinned eye.',
  params: { reach: 2.5, angle: 0, lengthX: 1.9, halfDepth: 0.3, drop: 2.35, anchorX: 1.25, band: 0.15, bays: 5, part: 0, inner: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pivot = uv * p_reach - vec2(0.0, 1.05);
  float ca = cos(p_angle);
  float sa = sin(p_angle);
  vec2 local = vec2(ca * pivot.x + sa * pivot.y, ca * pivot.y - sa * pivot.x);
  float x = abs(local.x);
  float y = local.y + p_drop;
  float h = p_halfDepth;
  float len = p_lengthX;
  float d = 0.0;
  vec3 paint = c0;
  float edge = max(PIXEL * p_reach * 0.48, 0.009);
  if (p_part < 0.5) {
    // A recessed web with paired bolt heads on each vertical stiffener.
    d = max(x - len + h * 0.31, abs(y) - h * 0.76);
    float pitchX = (2.0 * len - h * 0.94) / p_bays;
    float rib = mod(local.x + len - 0.47 * h + 0.5 * pitchX, pitchX) - 0.5 * pitchX;
    float panel = 0.24 + 0.53 * smoothstep(-h * 0.62, h * 0.46, y);
    paint = mix(c1, c0, panel);
    paint = mix(paint, c1 * 0.48, smoothstep(h * 0.12, h * 0.48, y));
    paint = mix(paint, c1, 1.0 - smoothstep(0.10 * h, 0.1 * h + edge, abs(rib - 0.03 * h)));
    paint = mix(paint, c0, 1.0 - smoothstep(0.053 * h, 0.053 * h + edge, abs(rib + 0.045 * h)));
    float bolt = length(vec2(rib, abs(y) - h * 0.36));
    paint = mix(paint, c2, 1.0 - smoothstep(0.062 * h, 0.062 * h + edge, bolt));
  } else if (p_part < 1.5) {
    float lip = abs(y) - 0.82 * h;
    d = max(x - len, abs(lip) - 0.18 * h);
    float face = (y < 0.0 ? -lip : lip) / h;
    paint = mix(c0, c1, smoothstep(-0.11, 0.1, face));
    float glint = 1.0 - smoothstep(0.04, 0.32, abs(local.x / len - 2.2 * p_angle + 0.13));
    float rim = mix(0.49 + glint * 0.51, 0.14 + glint * 0.18, p_inner);
    paint = mix(paint, c2, rim * smoothstep(0.03, 0.11, face));
  } else if (p_part < 2.5) {
    // Mirror about the load centreline. A taut leg turns into a vertical wrap at the top flange.
    vec2 endPt = vec2(p_anchorX, h);
    vec2 leg = vec2(0.055, p_drop - 0.115) - endPt;
    vec2 rel = vec2(x, y) - endPt;
    float travel = clamp(dot(rel, leg) / dot(leg, leg), 0.0, 1.0);
    float sling = length(rel - leg * travel);
    float w = p_band * 0.5;
    vec2 corner = vec2(abs(rel.x) - 0.55 * w, -y - h + 0.17 * w);
    float fold = length(max(corner, vec2(0.0))) + min(max(corner.x, corner.y), 0.0) + 0.55 * w;
    float wrap = max(fold, y - h + w);
    float across = min(sling, wrap);
    d = across - w;
    paint = mix(c0, c1, 0.74 * smoothstep(0.62 * w, 0.92 * w, across));
    float stitch = abs(fract((travel * length(leg) + min(0.0, rel.y)) / (p_band * 0.62)) - 0.5);
    paint = mix(paint, c2, 0.6 * (1.0 - smoothstep(0.07, 0.19, abs(across / w - 0.46))) * step(0.21, stitch));
    float cuff = abs(abs(y) - h * 0.86) - 0.105 * h;
    paint = mix(paint, c1, 0.76 * (1.0 - smoothstep(0.0, edge, cuff)));
  } else {
    float r = 0.12 + 0.36 * p_band;
    float eye = abs(length(pivot) - r) - r * 0.33;
    float pin = max(abs(pivot.x) - r * 0.96, abs(pivot.y + 0.79 * r) - 0.26 * r);
    d = min(eye, pin);
    paint = mix(c1, c0, smoothstep(-r, 0.6 * r, pivot.y - pivot.x));
    paint = mix(paint, c2, 0.82 * smoothstep(0.82 * r, 1.3 * r, pivot.y - pivot.x));
    if (pin < 0.0) paint = mix(c0, c2, smoothstep(-r, r, pivot.x));
  }
  return vec4(inked(paint, d * 2.8), fillw(d / p_reach, 0.045));
}`,
});
