import { defineShape } from '../core/define.ts';

// Top-down drawing of an envelope lying on a table, its triangular flap folding from open (fold 0, lying
// beyond the hinge) to sealed (fold 1, lying on the body). The quad is 2.5 q-units wide: p = uv * 1.25.
export const envelopeFlap = defineShape({
  name: 'envelope-flap',
  about: 'A paper envelope seen from above: bottom pocket seam, printed border and a flap swinging shut.',
  params: { fold: 0, curl: 0.55, tall: 1, sheen: 0.05, press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.25;
  float bw = 0.86;
  float bh = 0.55 * p_tall;
  float len0 = bh;
  float psi = 3.14159265 * p_fold;
  // The free edge lags behind the hinge while the flap swings: a bent sheet, straightening as it lands.
  float delta = p_curl * 0.9 * sin(psi);
  float dy;
  float dz;
  if (delta > 0.002) {
    dy = len0 * (sin(psi) - sin(psi - delta)) / delta;
    dz = len0 * (cos(psi - delta) - cos(psi)) / delta;
  } else {
    dy = len0 * cos(psi);
    dz = len0 * sin(psi);
  }
  float span = dy;
  float len = abs(span);
  float sgn = span >= 0.0 ? 1.0 : -1.0;
  // Body: rounded rectangle.
  vec2 hb = vec2(bw, bh);
  vec2 bx = abs(p) - hb + 0.03;
  float dBody = length(max(bx, vec2(0.0))) + min(max(bx.x, bx.y), 0.0) - 0.03;
  // Flap tongue, from the hinge line y = bh out to the apex at y = bh + span.
  float along = (p.y - bh) * sgn;
  float t = clamp(along / max(len, 0.0005), 0.0, 1.0);
  float hw = bw * (1.0 - pow(t, 1.38));
  float dSide = (abs(p.x) - hw) * 0.82;
  float dEnd = along - len;
  float dFlap = max(max(dSide, dEnd), -along);
  if (len < 0.012) dFlap = 1.0;
  float inBody = fillw(dBody * 0.8, 0.34);
  float inFlap = fillw(dFlap * 0.8, 0.26);
  float closed = step(span, 0.0);
  // Paper fibre and a soft light from the upper left.
  float grain = vnoise(p * 13.0) - 0.5;
  float lightTop = smoothstep(-0.95, 0.95, dot(p, vec2(-0.35, 0.75)));
  float tone = 0.88 + 0.12 * lightTop + 0.055 * grain;
  vec3 sheet = c0 * tone;
  // Bottom pocket folded up from the two lower corners.
  float py = -bh + (bh + 0.06) * (1.0 - abs(p.x) / bw);
  float dPocket = max(p.y - py, abs(p.x) - bw);
  vec3 body = mix(sheet, mix(c0, c1, 0.68) * tone, fillw(dPocket * 0.8, 0.25));
  body = mix(body, c1 * 0.56, stroke(dPocket * 0.82, 0.022) * inBody);
  // Printed border trim inside the paper edge.
  float dTrim = abs(dBody + 0.095) - 0.024;
  body = mix(body, c2 * (0.84 + 0.16 * lightTop), fillw(dTrim * 0.8, 0.16) * inBody);
  // Soft shadow of the raised flap on the body while it is still in the air.
  float raised = clamp(dz / max(len0, 0.001), 0.0, 1.0);
  float below = fillw((p.y - bh) * 0.8, 0.2);
  float flapShadow = raised * below * exp(-max(0.0, bh - p.y) * 5.0) * (1.0 - smoothstep(bw * 0.55, bw * 1.02, abs(p.x)));
  body *= 1.0 - 0.42 * flapShadow * inBody;
  // Contact shadow around the flap once it lies on the paper, tightening as the crease settles.
  float land = closed * (1.0 - inFlap) * halo(max(dFlap, 0.0) * 0.8, 0.085 + 0.11 * p_press) * inBody;
  body *= 1.0 - 0.32 * land;
  // Flap: accent lining underneath while open, paper face with an accent edge trim once on the body.
  vec3 lining = c2 * (0.80 + 0.20 * t) * (1.0 + 0.06 * grain);
  lining = mix(lining, mix(c2, c0, 0.46), fillw(-(dFlap + 0.06) * 0.8, 0.18));
  lining = mix(lining, c2 * 0.66, stroke((dFlap + 0.014) * 0.8, 0.013));
  vec3 face = sheet;
  face = mix(face, c2 * (0.86 + 0.14 * lightTop), fillw(-(dFlap + 0.072) * 0.8, 0.2));
  face = mix(face, c1 * 0.58, stroke((dFlap + 0.014) * 0.8, 0.013));
  // Sheen streak running down the flap to its tip as it folds and lands.
  float streak = exp(-pow(abs((t - p_sheen) / 0.26), 2.0));
  float sweep = smoothstep(0.04, 0.6, p_sheen);
  face += mix(c0, c2, 0.5) * 0.34 * streak * sweep;
  lining += c0 * 0.24 * streak * sweep;
  vec3 flap = mix(lining, face, closed);
  vec3 rgb = mix(body, flap, inFlap);
  // Hinge crease along the top edge; it glows with the press when the flap lands and cools as it settles.
  float crease = max(abs(p.y - bh) - 0.024, abs(p.x) - bw + 0.01);
  rgb = mix(rgb, mix(c1, c2, 0.62), stroke(crease * 0.8, 0.017) * (0.5 + 0.5 * p_press) * 0.9);
  float dOut = min(dBody, dFlap) * 0.8;
  return vec4(inked(rgb, dOut), fillw(dOut, 0.34));
}`,
});

// A wax seal stamped on the flap tip: a wavy rim, an embossed ring and a four-point star.
export const waxSeal = defineShape({
  name: 'envelope-wax-seal',
  about: 'A pressed wax seal with a wavy rim, raised ring and an embossed star.',
  params: { press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float edge = 0.80 + 0.045 * sin(a * 5.0 + 0.7) + 0.028 * sin(a * 3.0 - 1.1);
  float d = r - edge;
  float ring = abs(r - 0.60) - 0.055;
  vec2 s = abs(uv);
  float star = (s.x + s.y) * 0.58 + max(s.x, s.y) * 0.42 - 0.34 - 0.04 * p_press;
  vec3 rgb = mix(c0, c2, 0.42 + 0.34 * smoothstep(-0.5, 0.5, uv.y));
  rgb = mix(rgb, c0 * 0.70, stroke((r - edge + 0.05), 0.022));
  rgb = mix(rgb, c0 * 0.74, stroke(ring, 0.036));
  rgb = mix(rgb, c1, fillw(star * 0.82, 0.3) * (1.0 - stroke(ring, 0.045)));
  return vec4(inked(rgb, d), fill(d));
}`,
});

// A soft rounded-rectangle shadow under the envelope, drawn in the quad's own uv so it scales with the layer.
export const sheetShadow = defineShape({
  name: 'envelope-sheet-shadow',
  about: 'A rounded rectangular contact shadow for a lying sheet.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = vec2(0.82, 0.70);
  vec2 q = abs(uv) - b + 0.16;
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.16;
  return vec4(c0, fill(d));
}`,
});
