import { defineShape } from '../core/define.ts';

/**
 * A square photographic print with a wide paper border and a simple original landscape on the front, and a plain
 * paper back with a small stamped emblem. `turn` is the number of half turns (1 shows the back); `back` selects
 * which face this layer draws; `bend` bows the paper a little; `gloss` sweeps a soft sheen across it.
 */
export const photoPrint = defineShape({
  name: 'loose-photo-print',
  about: 'A loose photographic print with a white border and a small landscape, turning over to show its plain stamped back.',
  params: { turn: 0, back: 0, bend: 0.45, gloss: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_turn * 3.14159265;
  float c = cos(a);
  float s = sin(a);
  float front = step(0.0, c);
  float show = p_back < 0.5 ? front : 1.0 - front;
  if (show < 0.5) return vec4(0.0);
  float span = max(abs(c), 0.026) * 0.88;
  float edgeW = 0.07 * abs(s);
  // The paper edge sliver at the side of the card while it is turning.
  if (abs(uv.x) > span) {
    float de = max(abs(uv.x) - span - edgeW, abs(uv.y) - 0.81);
    vec3 edgeCol = mix(c0, c1, 0.34) * 0.82;
    return vec4(inked(edgeCol, de), fillw(de, 0.04));
  }
  // Card coordinates: x narrows with the turn, y is the print height.
  vec2 q = vec2(uv.x / max(span, 0.001), uv.y / 0.9);
  // The paper bows slightly as it floats free.
  q.x += p_bend * 0.2 * (q.y * q.y - 0.45);
  q.y += p_bend * 0.13 * (q.x * q.x - 0.45);
  // Shallow perspective: the nearer edge is a little taller.
  q.y *= 1.0 + 0.07 * q.x * s * (c >= 0.0 ? 1.0 : -1.0);
  // Rounded print card.
  vec2 hp = abs(q) - vec2(0.80, 0.78);
  float d = length(max(hp, 0.0)) + min(max(hp.x, hp.y), 0.0) - 0.12;
  float ds = d * min(span, 0.9);
  float paper = fillw(ds, 0.05);
  // Card-normalised coordinates: -1..1 at the card edges.
  vec2 v = q / vec2(0.92, 0.90);
  float sheen = halo(abs(v.x * 0.62 + v.y * 0.5 - p_gloss), 0.42);

  // Front: white paper border around a simple original landscape.
  vec3 paperCol = mix(c0, c1, 0.055 + 0.045 * (0.35 - 0.5 * v.y));
  paperCol = mix(paperCol, c0, 0.55 * sheen * sheen);
  vec2 imc = v - vec2(0.0, 0.11);
  vec2 imh = vec2(0.76, 0.67);
  vec2 ib = abs(imc) - imh;
  float dImg = length(max(ib, 0.0)) + min(max(ib.x, ib.y), 0.0) - 0.02;
  float imgMask = fillw(dImg * 0.9, 0.03);
  vec2 im = imc / imh;
  vec3 art = mix(c1, mix(c1, c0, 0.58), smoothstep(-0.35, 0.85, im.y));
  // Sun and its soft glow.
  float sun = length((im - vec2(0.34, 0.36)) * vec2(1.0, 1.08)) - 0.18;
  art = mix(art, mix(c1, c0, 0.72), 0.6 * halo(max(sun, 0.0), 0.46));
  art = mix(art, c0, fillw(sun * 0.9, 0.1));
  // Two simple ridges: a hazy far ridge and a bold near hill.
  float farY = -0.12 + 0.14 * sin(im.x * 2.35 + 0.55) + 0.05 * sin(im.x * 5.1 - 0.7);
  float nearY = -0.42 + 0.15 * sin(im.x * 1.75 - 1.15) + 0.07 * cos(im.x * 3.4 + 0.3);
  art = mix(art, mix(c2, c1, 0.36), fillw((im.y - farY) * 0.5, 0.05));
  art = mix(art, c2, fillw((im.y - nearY) * 0.5, 0.05));
  art = mix(art, c2 * 0.72, 0.55 * fillw((im.y + 0.86) * 0.5, 0.12));
  // Soft gloss across the print.
  art = mix(art, c0, 0.2 * sheen * sheen);
  vec3 frontCol = mix(paperCol, art, imgMask);

  // Back: the same paper border around a darker proof panel, with a faint mirrored show-through of the
  // landscape and a small stamped mark and lines in the wide bottom margin.
  vec3 backPaper = mix(c0, c1, 0.095 + 0.045 * (0.35 - 0.5 * v.y));
  backPaper = mix(backPaper, c0, 0.45 * sheen * sheen);
  vec3 panel = mix(c1, c0, 0.12 + 0.09 * v.y);
  vec2 rim = vec2(-im.x, im.y);
  float farBack = -0.12 + 0.14 * sin(rim.x * 2.35 + 0.55) + 0.05 * sin(rim.x * 5.1 - 0.7);
  float nearBack = -0.42 + 0.15 * sin(rim.x * 1.75 - 1.15) + 0.07 * cos(rim.x * 3.4 + 0.3);
  float backSun = length((rim - vec2(0.34, 0.36)) * vec2(1.0, 1.08)) - 0.18;
  panel = mix(panel, mix(c1, c2, 0.35), 0.55 * fillw(backSun * 0.9, 0.1));
  panel = mix(panel, mix(c1, c2, 0.35), 0.7 * fillw((rim.y - farBack) * 0.5, 0.05));
  panel = mix(panel, mix(c1, c2, 0.58), 0.82 * fillw((rim.y - nearBack) * 0.5, 0.05));
  panel = mix(panel, c0, 0.16 * sheen * sheen);
  vec3 backCol = mix(backPaper, panel, imgMask);
  // Bottom-margin stamp: a little oval mark above two short ruled lines.
  vec2 sv = v - vec2(0.0, -0.7);
  float oval = abs(length(sv * vec2(1.0, 2.1)) - 0.13) - 0.02;
  float lineA = max(abs(v.x) - 0.3, abs(v.y + 0.81) - 0.02);
  float lineB = max(abs(v.x) - 0.19, abs(v.y + 0.88) - 0.018);
  float stamp = max(max(fillw(oval * 0.9, 0.03), fillw(lineA, 0.03)), fillw(lineB, 0.03));
  backCol = mix(backCol, mix(c1, c2, 0.35) * 0.78, 0.85 * stamp);
  // A faint mark in the top-left corner.
  float tick = fillw(max(abs(v.x + 0.72) - 0.09, abs(v.y - 0.84) - 0.022), 0.03);
  backCol = mix(backCol, mix(c1, c2, 0.45) * 0.82, 0.6 * tick);

  vec3 paint = mix(frontCol, backCol, step(0.5, p_back));
  // A soft shading along the side that turns away from the light.
  paint = mix(paint, mix(paint, c1, 0.35) * 0.86, 0.35 * abs(uv.x) / max(span, 0.001) * abs(s));
  return vec4(inked(paint, ds), paper);
}`,
});
