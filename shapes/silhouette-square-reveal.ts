import { defineShape } from '../core/define.ts';

export const squareShutter = defineShape({
  name: 'square-shutter',
  about: 'A square portrait well with a closed diamond latch and a travelling edge of light.',
  params: { scan: 0, trim: 0, rim: 0.075, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float box = max(q.x, q.y);
  float edge = box - 0.88;
  float front = 1.08 - 2.16 * p_scan + p_tilt * uv.x;
  float cut = front - uv.y;
  float lit = fillw(cut, 0.18);
  if (p_trim > 0.5) {
    float corners = max(abs(box - 0.838) - (0.036 + p_rim * 0.52), 0.39 - min(q.x, q.y));
    float bar = max(abs(cut) - p_rim * 0.68, box - 0.82);
    float beam = fillw(bar, p_rim);
    vec3 frame = mix(c0, c1, lit);
    return vec4(mix(frame, c2, beam), max(beam, fillw(corners, p_rim)));
  }
  float latch = abs(q.x + q.y - 0.225) - 0.076;
  float seam = max(q.y - 0.026, 0.36 - q.x);
  vec3 shut = mix(c1 * 0.32, c1 * 0.64, 0.5 + uv.y * 0.55);
  shut = mix(shut, c0, fillw(min(latch, seam), 0.12));
  float backlight = clamp(1.16 - length(uv - vec2(0.0, 0.24)), 0.0, 1.0);
  vec3 openFace = mix(c0, c2, backlight * 0.72);
  vec3 paint = mix(shut, openFace, lit);
  paint = mix(paint, mix(c1, c0, lit), fillw(-edge - p_rim, p_rim));
  return vec4(inked(paint, edge), fillw(edge, 0.28));
}`,
});

export const shadowPortrait = defineShape({
  name: 'shadow-portrait',
  about: 'A cut-paper bust with a distinct headdress, cropped by the opening shutter.',
  params: { scan: 0, style: 0, breadth: 1, tilt: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x - p_lean * (uv.y + 0.52), uv.y);
  float face = length((p - vec2(0.0, 0.11)) * vec2(1.19, 0.92)) - 0.32;
  float neck = max(abs(p.x) - 0.144, abs(p.y + 0.26) - 0.22);
  float shoulders = length(vec2(p.x / p_breadth, (p.y + 0.81) * 1.45)) - 0.67;
  float d = min(face, min(neck, shoulders));
  if (p_style < 0.5) {
    float bun = length(p - vec2(-0.19, 0.494)) - 0.166;
    float hair = length((p - vec2(-0.035, 0.24)) * vec2(1.0, 1.26)) - 0.31;
    d = min(d, min(bun, hair));
  } else if (p_style < 1.5) {
    vec2 h = vec2(p.x, p.y - 0.29 + p.x * 0.115);
    float brim = length(vec2(h.x, h.y * 6.6)) - 0.54;
    float cap = max(abs(h.x) + 0.22 * h.y - 0.31, abs(h.y - 0.125) - 0.18) - 0.02;
    d = min(d, min(brim, cap));
  } else if (p_style < 2.5) {
    float tip = min(abs(p.x), abs(abs(p.x) - 0.38) + 0.045);
    float crown = max(max(0.24 - p.y, abs(p.x) - 0.27 - 0.25 * p.y), p.y - 0.71 + 1.27 * tip);
    d = min(d, crown);
  } else {
    float hair = length((p - vec2(0.045, 0.255)) * vec2(0.96, 1.2)) - 0.32;
    float tie = length(p - vec2(0.35, 0.34)) - 0.116;
    vec2 t = p - vec2(0.48, 0.19);
    float tail = length(vec2(1.85 * (t.x + 0.24 * t.y), t.y)) - 0.31;
    d = min(d, min(hair, min(tie, tail)));
  }
  float cut = 1.08 - 2.16 * p_scan + p_tilt * uv.x - uv.y;
  float crop = max(max(abs(uv.x), abs(uv.y)) - 0.774, cut);
  vec3 paper = mix(c0 * 0.2, c1, 0.46 * fillw(-d - 0.029, 0.06));
  return vec4(inked(paper, d), fillw(max(d, crop), 0.21));
}`,
});
