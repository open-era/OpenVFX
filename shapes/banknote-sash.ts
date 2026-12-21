import { defineShape } from '../core/define.ts';

// A single engraved banknote drawn in isotropic bill units (q.x across, q.y up).
// Bold print: rounded paper bill, inset frame, dark portrait medallion with a light bust,
// ruled panel, corner diamonds and a travelling paper shine. At art-pixel scale it
// keeps only the frame, the medallion and a solid panel so the bill reads as a note.
export const banknote = defineShape({
  name: 'banknote-sash-note',
  about: 'A printed banknote with a portrait medallion, engraved frame and a travelling paper shine.',
  params: { flip: 0, curl: 0, shine: -1.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 0.5);
  float turn = 1.0 - 0.56 * p_flip;
  q.x /= max(turn, 0.25);
  q.y -= p_curl * 0.07 * (q.x * q.x - 0.30);
  vec2 b = abs(q) - vec2(0.84, 0.33);
  float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.085;
  float pixel = PIXEL > 0.035 ? 1.0 : 0.0;
  vec3 print = c1 * 0.68;
  vec3 paper = mix(c0, c2, 0.08 + 0.14 * (q.y / 0.86 + 0.5));
  float ink = 0.0;
  // Inset frame lines.
  ink = max(ink, stroke(d + 0.078, mix(0.036, 0.062, pixel)));
  if (pixel < 0.5) ink = max(ink, stroke(d + 0.13, 0.017));
  // Left portrait medallion: a dark oval with a light bust silhouette.
  vec2 oc = q - vec2(-0.38, 0.0);
  float orad = length(oc / vec2(0.235, 0.285));
  float ovalD = (orad - 1.0) * 0.26;
  float insideOval = fillw(ovalD + 0.034, 0.3);
  ink = max(ink, stroke(ovalD, mix(0.034, 0.058, pixel)));
  float head = length(oc - vec2(0.0, 0.075)) - 0.095;
  float body = (length(vec2(oc.x / 0.165, (oc.y + 0.215) / 0.135)) - 1.0) * 0.135;
  float bust = fillw(max(min(head, body), ovalD + 0.055), 0.2);
  // Right ruled panel.
  float panel = max(abs(q.x - 0.34) - 0.24, abs(q.y) - 0.245);
  ink = max(ink, stroke(panel, mix(0.028, 0.048, pixel)));
  float bars = min(abs(q.y + 0.12), min(abs(q.y), abs(q.y - 0.12))) - 0.030;
  float barsFill = fillw(max(bars, max(abs(q.x - 0.34) - 0.175, abs(q.y) - 0.17)), 0.12);
  // Corner diamonds.
  if (pixel < 0.5) {
    vec2 cd = abs(q) - vec2(0.68, 0.245);
    float dia = (abs(cd.x) + abs(cd.y)) * 0.72 - 0.048;
    ink = max(ink, fillw(dia, 0.10));
  }
  // Art-pixel scale: bold oval and one solid panel, no fine bust.
  if (pixel > 0.5) {
    insideOval = fillw(ovalD + 0.04, 0.3);
    bust = 0.0;
    barsFill = fillw(max(abs(q.y) - 0.045, abs(q.x - 0.34) - 0.16), 0.2);
    ink = 0.0;
  }
  // Compose: dark medallion, light bust, print lines.
  paper = mix(paper, print, max(insideOval * 0.9, max(ink, barsFill)));
  paper = mix(paper, mix(c0, c2, 0.45), bust * 0.95);
  // Travelling shine across the face.
  float sweep = abs(q.x * 0.85 + q.y * 0.45 - p_shine);
  float glint = 1.0 - smoothstep(0.0, 0.34, sweep);
  paper = mix(paper, mix(c2, c0, 0.25), glint * 0.62);
  // Turning shading and curl shadow.
  paper *= 1.0 - 0.24 * p_flip * smoothstep(0.15, 0.95, abs(q.x));
  paper *= 1.0 - 0.12 * p_curl * q.x;
  return vec4(inked(paper, d * 0.5), fillw(d, 0.10));
}`,
});
