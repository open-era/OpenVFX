import { defineShape } from '../core/define.ts';

/** The scan is measured in palette space, not restarted at each card edge. */
export const swatchSweep = defineShape({
  name: 'swatch-sweep',
  about: 'Spaced paint samples with registration tabs, crossed by one slanting ribbon of colour.',
  params: { count: 5, height: 0.32, gap: 0.1, tilt: 0.42, breadth: 0.2, scan: 0, lift: 0.07, glint: 0.1, phase: 0, pass: 0,
    group: 0, groups: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 1.84 / p_count;
  float i = clamp(floor((uv.x + 0.92) / pitch), 0.0, p_count - 1.0);
  float centre = (i + 0.5) * pitch - 0.92;
  float halfW = pitch * (0.5 - 0.5 * p_gap);
  float h = p_height;
  float angle = p_tilt * (1.0 + 0.09 * sin(p_phase));
  float arrival = (centre - p_scan) / (p_breadth + 0.55 * pitch);
  float crest = 1.0 - smoothstep(0.0, 1.0, abs(arrival));
  vec2 q = uv - vec2(centre, p_lift * crest);
  float corner = min(halfW, h) * 0.18;
  vec2 box = abs(q) - vec2(halfW, h) + corner;
  float card = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - corner;
  float dx = uv.x - angle * uv.y - p_scan;
  float t = i / (p_count - 1.0);
  vec4 outv;
  if (p_pass < 0.5) {
    // Behind the sweep the palette runs in the opposite direction.
    float tone = mix(t, 1.0 - t, 1.0 - smoothstep(-p_breadth, p_breadth, dx));
    float accentWeight = max(2.0 * tone - 1.0, 0.0);
    accentWeight += 0.8 * accentWeight * (1.0 - accentWeight);
    vec3 pigment = mix(mix(c1 * c1, c0 * c0, min(2.0 * tone, 1.0)), c2 * c2, accentWeight);
    vec3 paint = sqrt(max(pigment, vec3(0.0)));
    float tab = fillw(q.y + h * 0.57, 0.08);
    float punch = fillw(length(q - vec2(-halfW * 0.57, -h * 0.78)) - min(halfW * 0.17, h * 0.105), 0.05);
    vec2 rule = abs(q - vec2(halfW * 0.22, -h * 0.78)) - vec2(halfW * 0.44, h * 0.048);
    float label = fillw(max(rule.x, rule.y), 0.04);
    vec3 face = paint * (0.74 + 0.16 * q.y / h + 0.1 * crest);
    face = mix(face, mix(c1 * 0.36, paint, 0.18), tab);
    face = mix(face, c0, max(punch, label));
    outv = vec4(inked(face, card * 2.6), fillw(card, 0.16));
  } else if (p_pass < 1.5) {
    float z = dx / p_breadth;
    float stripe = abs(dx) - p_breadth;
    vec3 colour = mix(c1, c0, smoothstep(-1.0, 0.15, z));
    colour = mix(colour, c2, smoothstep(0.14, 0.82, z));
    float cut = max(max(card + 0.008, -q.y - 0.57 * h), stripe);
    outv = vec4(colour, fillw(cut, 0.11));
  } else {
    // A small four-point flare rides each freshly selected top edge.
    float peak = 1.0 - smoothstep(0.0, 0.92, abs(arrival - angle * h / (p_breadth + 0.55 * pitch)));
    float r = min(0.43 * pitch, p_glint) * peak * (0.88 + 0.12 * cos(p_phase + i * 4.1));
    vec2 s = abs(q - vec2(0.0, h));
    float star = (s.x + s.y) + 2.8 * s.x * s.y / max(r, 0.001) - r;
    float line = abs(dx - 0.65 * p_breadth) - max(0.115 * p_breadth, 0.6 * PIXEL);
    float shine = max(max(card + 0.013, -q.y - 0.57 * h), line);
    float a = fillw(star, 0.065) * smoothstep(0.0, 0.015, r);
    outv = vec4(mix(c1, c0, max(a, 0.7)), max(a, fillw(shine, 0.045)));
  }
  if (p_groups > 1.5 && abs(min(floor(i * p_groups / p_count), p_groups - 1.0) - p_group) > 0.5) return vec4(0.0);
  return outv;
}`,
});
