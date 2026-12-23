// Shapes for the socket short: an upright wall outlet faceplate and the small charred scorch blotches it leaves behind.
import { defineShape } from '../core/define.ts';

/** A rounded wall outlet faceplate with a recessed socket well, two upright slots, a round ground hole and two screws. */
export const outletPlate = defineShape({
  name: 'socket-outlet-plate',
  about: 'A rounded wall outlet faceplate with a recessed well, two upright slots, a round ground hole and two screws: c0 face, c1 shade, c2 lit lip.',
  params: { rim: 0.5 },
  glsl: `
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float dPlate = sdRound(uv, vec2(0.80, 0.98), 0.17);
  float dFace = sdRound(uv, vec2(0.725, 0.905), 0.11);
  float dWell = sdRound(uv - vec2(0.0, 0.12), vec2(0.44, 0.52), 0.19);
  float slot = min(sdRound(uv - vec2(-0.18, 0.22), vec2(0.070, 0.215), 0.070),
                   sdRound(uv - vec2( 0.18, 0.22), vec2(0.070, 0.215), 0.070));
  float ground = length(uv - vec2(0.0, -0.20)) - 0.098;
  float hole = min(slot, ground);
  vec2 sTop = uv - vec2(0.0, 0.84);
  vec2 sBot = uv - vec2(0.0, -0.84);
  float screw = min(length(sTop), length(sBot)) - 0.056;
  float sSlot = min(abs(dot(sTop, vec2(0.72, 0.69))), abs(dot(sBot, vec2(0.72, 0.69)))) - 0.011;
  sSlot = max(sSlot, screw);

  // A proud outer rim lit from above and a slightly darker plate face.
  float top = clamp(0.5 + 0.62 * uv.y, 0.0, 1.0);
  vec3 faceCol = mix(c1 * 0.88, c0, 0.30 + 0.52 * top);
  vec3 rimCol = mix(c1 * 0.50, c2, clamp((0.55 + 0.42 * top) * p_rim, 0.0, 1.0));
  vec3 body = mix(faceCol, rimCol, smoothstep(-0.012, 0.012, dFace));
  float lip = fillw(abs(dFace) - 0.010, 0.08);
  body = mix(body, c2 * 0.9, lip * 0.5);

  // Recessed socket well, darker toward its upper wall, with a thin lit lip.
  float well = (1.0 - smoothstep(-0.012, 0.012, dWell));
  vec3 wellCol = mix(c1 * 0.46, c2 * 0.66, clamp(0.42 + 0.36 * top, 0.0, 1.0));
  wellCol *= 1.0 - 0.32 * halo(abs(dWell), 0.075);
  wellCol *= 0.80 + 0.28 * smoothstep(-0.04, 0.10, -dWell);
  body = mix(body, wellCol, well);
  float wellLip = fillw(abs(dWell) - 0.008, 0.07) * smoothstep(-0.35, 0.45, uv.y);
  body = mix(body, c2 * 0.82, wellLip * 0.5);

  // Shadow pooled around the cut-outs, screw heads, then the dark recessed holes.
  body *= 1.0 - 0.38 * halo(max(hole, 0.0), 0.10) * top;
  vec3 screwCol = mix(c0, c2, 0.55);
  screwCol *= 1.0 - 0.35 * (1.0 - smoothstep(-0.042, 0.01, screw));
  body = mix(body, screwCol, fillw(screw, 0.08));
  body = mix(body, c1 * 0.22, fillw(sSlot, 0.08));
  vec3 holeCol = c1 * 0.13 + c0 * 0.02;
  holeCol *= 0.70 + 0.58 * (1.0 - smoothstep(-0.08, 0.07, hole));
  body = mix(body, holeCol, fillw(hole, 0.14));
  float glint = fillw(abs(slot - 0.016) - 0.007, 0.06) * smoothstep(-0.1, 0.5, uv.y);
  body = mix(body, c2, glint * 0.6);
  return vec4(inked(body, dPlate), fill(dPlate));
}`,
});

/** Small charred soot blotches blooming around the socket on the plate face. */
export const plateScorch = defineShape({
  name: 'socket-plate-scorch',
  about: 'Small charred soot blotches blooming around the socket well: c2 deep char, c0 smudged soot, c1 cooling ember rim.',
  params: { reveal: 1, heat: 0, spread: 1, fade: 1 },
  thin: 'fade',
  glsl: `
vec4 shape(vec2 uv) {
  if (p_fade <= 0.01 || p_reveal <= 0.0) return vec4(0.0);
  float cover = 0.0;
  float ember = 0.0;
  float glow = 0.0;
  float grain = fbm(uv * 22.0 + vec2(SEED * 17.0, 2.3));
  vec3 ch = mix(c2, c0 * 0.36, clamp(0.10 + grain * 0.58, 0.0, 1.0));
  float sf = 0.88 + 0.12 * p_spread;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a = (fi + 0.5) * 1.2566371 + (hash21(vec2(fi + 1.3, SEED * 7.0)) - 0.5) * 0.5;
    float rx = mix(0.42, 0.55, hash21(vec2(fi + 2.1, SEED * 4.0 + 1.0))) * sf;
    float ry = mix(0.50, 0.66, hash21(vec2(fi + 5.7, SEED * 3.0 + 2.0))) * sf;
    vec2 c = vec2(cos(a) * rx, 0.10 + sin(a) * ry);
    float t0 = fi / 5.0 * 0.82;
    float show = clamp((p_reveal - t0) / 0.18, 0.0, 1.0);
    if (show > 0.0) {
      vec2 q = uv - c;
      q = rot2(hash21(vec2(fi + 9.1, 4.0)) * 6.2831853) * q;
      float n = fbm(q * 16.0 + fi * 5.7 + SEED * 5.0);
      float rr = length(q) + (n - 0.47) * 0.085;
      float br = mix(0.050, 0.095, hash21(vec2(fi + 3.3, SEED * 9.0))) * show * p_fade;
      float d = rr - br;
      cover = max(cover, fillw(d, 0.12));
      ember = max(ember, fillw(abs(d + 0.012) - 0.020, 0.14) * show * p_heat * p_fade);
      glow = max(glow, halo(max(d, 0.0), 0.10) * show * p_heat * p_fade * EDGE);
    }
  }
  vec3 hot = mix(c1, c2, 0.12);
  vec3 rgb = mix(ch, hot, clamp(ember, 0.0, 1.0));
  float a = max(cover, clamp(ember + glow * 0.55, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/** Small charred scorch blotches scattered on the floor around the outlet base. */
export const floorScorch = defineShape({
  name: 'socket-floor-scorch',
  about: 'Small charred scorch blotches scattered on the floor around the outlet base: c2 deep char, c0 soot, c1 cooling ember rim.',
  params: { reveal: 1, heat: 0, spread: 1, fade: 1 },
  thin: 'fade',
  glsl: `
vec4 shape(vec2 uv) {
  if (p_fade <= 0.01 || p_reveal <= 0.0) return vec4(0.0);
  float cover = 0.0;
  float ember = 0.0;
  float glow = 0.0;
  float grain = fbm(uv * 11.0 + vec2(SEED * 9.0, 3.7));
  vec3 ch = mix(c2, c0 * 0.34, clamp(0.10 + grain * 0.55, 0.0, 1.0));
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float t = (fi + 0.5) / 7.0;
    float a = 2.76 + 3.9 * t + (hash21(vec2(fi + 1.7, SEED * 13.0)) - 0.5) * 0.55;
    float rad = mix(0.30, 0.56, hash21(vec2(fi + 4.2, SEED * 5.0))) * p_spread;
    vec2 c = vec2(cos(a), sin(a)) * rad;
    float t0 = fi / 7.0 * 0.84;
    float show = clamp((p_reveal - t0) / 0.17, 0.0, 1.0);
    if (show > 0.0) {
      vec2 q = uv - c;
      q = rot2(hash21(vec2(fi + 6.1, 2.0)) * 6.2831853) * q;
      float n = fbm(q * 17.0 + fi * 4.1 + SEED * 3.0);
      float rr = length(q) + (n - 0.47) * 0.085;
      float br = mix(0.062, 0.112, hash21(vec2(fi + 8.3, SEED * 7.0))) * show * p_fade;
      float d = rr - br;
      cover = max(cover, fillw(d, 0.12));
      ember = max(ember, fillw(abs(d + 0.012) - 0.020, 0.14) * show * p_heat * p_fade);
      glow = max(glow, halo(max(d, 0.0), 0.14) * show * p_heat * p_fade * EDGE);
    }
  }
  vec3 hot = mix(c1, c2, 0.12);
  vec3 rgb = mix(ch, hot, clamp(ember, 0.0, 1.0));
  float a = max(cover, clamp(ember + glow * 0.6, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
