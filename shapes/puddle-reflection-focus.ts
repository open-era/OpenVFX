import { defineShape } from '../core/define.ts';

/** Organic outline of the puddle in the layer's -1..1 space, seeded for the play. */
const RIM = `float puddleRim(float a) {
  float s = PLAY * 6.2831853;
  return 0.74 + 0.035 * sin(3.0 * a + s) + 0.025 * cos(5.0 * a - 2.0 * s) + 0.016 * sin(9.0 * a + 3.0 * s);
}`;

export const puddlePool = defineShape({
  name: 'puddle-pool',
  about: 'A wet puddle lying on the ground with a damp fringe, its surface calming as the reflection focuses.',
  params: { focus: 0, waves: 7, wobble: 0.12 },
  glsl: `${RIM}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float rim = puddleRim(a);
  float d = length(uv) - rim;
  float win = (1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y))));
  float body = fillw(d, 0.16);
  float damp = fillw(d - 0.032, 0.15);
  float calm = mix(1.0, 0.10, p_focus);
  float seed = PLAY * 6.2831853;
  float amp = clamp(p_wobble * 7.0, 0.15, 2.2);
  float band = sin(uv.y * p_waves * 3.6 + 1.9 * uv.x + seed - T * 3.2) * 0.5 + 0.5;
  float lit = smoothstep(-0.85, 0.80, uv.y + (band - 0.5) * 0.22 * calm * amp);
  vec3 water = mix(c0, c1, 0.05 + 0.30 * lit);
  float glint = fillw(abs(fract(uv.y * p_waves * 0.58 + uv.x * 0.22 + seed * 0.16) - 0.5) - 0.035, 0.09) * calm * band;
  water = mix(water, c1, 0.30 * glint);
  water = mix(water, c0, 0.55 * fillw(-d - 0.06, 0.12));
  water = mix(water, c2, 0.85 * fillw(abs(d + 0.095) - 0.018, 0.06));
  vec3 col = mix(mix(c0, c2, 0.28), water, body);
  return vec4(inked(col, d), damp * win);
}`,
});

export const puddleMirror = defineShape({
  name: 'puddle-mirror',
  about: 'The inverted lamp and its glow in the puddle, smeared and wavy while out of focus and sharp once it resolves.',
  params: { focus: 0, blur: 0.55, wobble: 0.12, waves: 7, len: 0.5, lampX: -0.45, streak: 0.55 },
  glsl: `${RIM}
vec4 lampImage(vec2 w, float glow) {
  float L = p_len;
  float dx = w.x - p_lampX;
  float dy = -w.y;
  float adx = abs(dx);
  // glowing glass housing: widest at its middle
  float hy = clamp((dy - 0.855 * L) / (0.135 * L), -1.0, 1.0);
  float hw = 0.315 * L * (0.78 + 0.28 * sqrt(max(0.0, 1.0 - hy * hy)));
  float house = max(adx - hw, abs(dy - 0.855 * L) - 0.135 * L);
  // roof tapering to a point at the far end of the mirror
  float ry = clamp((dy - 0.99 * L) / (0.085 * L), 0.0, 1.0);
  float roof = max(adx - 0.30 * L * (1.0 - 0.94 * ry), dy - 1.075 * L);
  // stout post with a collar just under the lamp
  float pw = mix(0.075, 0.055, clamp(dy / (0.72 * L), 0.0, 1.0)) * L;
  float collar = max(adx - 0.115 * L, abs(dy - 0.70 * L) - 0.024 * L);
  float post = max(adx - pw, max(-dy, dy - 0.78 * L));
  // plinth foot at the lantern base
  float foot = max(adx - 0.19 * L, max(-dy, dy - 0.065 * L));
  float solidD = min(min(post, foot), min(min(house, roof), collar));
  float solidM = fillw(solidD, 0.05);
  // panes and a bright flame inside the glass
  float pane = max(adx - hw * 0.58, abs(dy - 0.855 * L) - 0.088 * L);
  float paneM = fillw(pane, 0.06);
  // lantern cage bars across the glowing glass
  float bars = min(abs(adx - hw * 0.36) - 0.014 * L, abs(dy - 0.855 * L) - 0.014 * L);
  vec2 fp = vec2(dx / (0.080 * L), (dy - 0.840 * L) / (0.090 * L));
  float flame = fillw(length(fp) - 1.0, 0.30);
  // halo around the head
  vec2 hc = vec2(dx, dy - 0.855 * L);
  float hd = length(hc) / L;
  float halo = (exp(-hd * 6.5) * 0.80 + exp(-hd * 2.4) * 0.26) * glow;
  // long streak of light running down the water from the lamp
  float sy = dy - 0.86 * L;
  float streak = 0.0;
  if (sy > 0.0) {
    float wid = (0.14 + 0.42 * sy / (0.6 * L)) * L;
    streak = exp(-(dx * dx) / (wid * wid)) * exp(-sy / (0.55 * L * p_streak)) * 0.85;
  }
  vec3 postCol = mix(c2, c0, 0.22);
  vec3 glassCol = mix(c2, c0, 0.88);
  vec3 bodyCol = mix(postCol, glassCol, fillw(house, 0.06));
  bodyCol = mix(bodyCol, c2, 0.90 * fillw(bars, 0.04) * fillw(house, 0.05));
  bodyCol = mix(bodyCol, c1, paneM * 0.45);
  bodyCol = mix(bodyCol, c0, flame);
  bodyCol = mix(bodyCol, c2, 0.85 * fillw(roof, 0.05));
  bodyCol = inked(bodyCol, solidD);
  vec3 haloCol = mix(c1, c0, 0.35 + 0.55 * clamp(halo, 0.0, 1.0));
  float ha = clamp(halo + streak, 0.0, 1.0);
  vec4 prem = vec4(haloCol * ha, ha);
  prem.rgb = bodyCol * solidM + prem.rgb * (1.0 - solidM);
  prem.a = solidM + prem.a * (1.0 - solidM);
  return prem;
}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float rim = puddleRim(a);
  float d = length(uv) - rim;
  float win = (1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y))));
  float mask = fillw(d + 0.02, 0.14) * win;
  vec2 w = vec2(uv.x, uv.y / ASPECT);
  float f = p_focus;
  float blurW = p_blur * (1.0 - f) * 0.42;
  float glow = mix(0.55, 1.0, f);
  float wob = p_wobble * (1.0 - f) * 1.5;
  float ph = T * 3.4 + PLAY * 6.2831853;
  float bend = wob * (sin(w.y * p_waves * 6.4 + ph) * 0.65 + sin(w.y * p_waves * 13.0 - ph * 1.6) * 0.35);
  vec4 s0 = lampImage(vec2(w.x - blurW + bend, w.y), glow);
  vec4 s1 = lampImage(vec2(w.x - blurW * 0.5 + bend, w.y), glow);
  vec4 s2 = lampImage(vec2(w.x + bend, w.y), glow);
  vec4 s3 = lampImage(vec2(w.x + blurW * 0.5 + bend, w.y), glow);
  vec4 s4 = lampImage(vec2(w.x + blurW + bend, w.y), glow);
  vec4 acc = s0 + s1 * 2.0 + s2 * 3.0 + s3 * 2.0 + s4;
  float ca = acc.a / 9.0;
  vec3 crgb = acc.rgb / max(acc.a, 0.0001);
  float gap = 1.0 - (1.0 - f) * 0.22 * (0.5 + 0.5 * sin(w.y * p_waves * 9.0 - ph * 0.8 + bend * 4.0));
  float cov = clamp(ca * mix(0.82, 1.06, f) * gap, 0.0, 1.0);
  return vec4(crgb, cov * mask);
}`,
});

export const puddleRings = defineShape({
  name: 'puddle-rings',
  about: 'Rings spreading over the puddle from the foot of the lamp and damping out as the reflection settles.',
  params: { radius: 0.34, width: 0.06, focus: 0, cx: -0.45, cy: 0 },
  thin: 'width',
  glsl: `${RIM}
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float rim = puddleRim(a);
  float inside = fillw(length(uv) - rim + 0.05, 0.12) * (1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y))));
  vec2 c = vec2(uv.x - p_cx, (uv.y - p_cy) / ASPECT);
  float dd = length(c);
  float ring = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = 1.0 - 0.36 * float(i);
    float w = p_width * (1.0 - 0.22 * float(i));
    float line = abs(dd - p_radius * k) - w;
    ring = max(ring, fillw(line, 0.07) * (1.0 - 0.28 * float(i)));
  }
  float amp = pow(max(0.0, 1.0 - p_focus), 1.6);
  vec3 col = mix(mix(c2, c1, 0.5), c0, clamp(ring, 0.0, 1.0));
  return vec4(col, clamp(ring * inside * amp * 0.85, 0.0, 1.0));
}`,
});
