import { defineShape } from '../core/define.ts';

// The ground, pigment and pen passes of the painted portrait, in one coordinate system so the wash can cross the
// whole face without a seam between the separate colour passes. The brightness helper is named paintLuma because
// three.js injects its own `luminance` into every fragment shader, so the portrait renders in 3D hosts too.
export const facePaintDepth = defineShape({
  name: 'face-paint-depth',
  about: 'A tapered portrait with brush-painted wings and a tide line that bleaches the pigment.',
  params: { pass: 0, front: 1.5, tilt: 0.3, width: 1, band: 1, rough: 0.1, eyes: 1, grief: 0, grain: 0, back: 0 },
  glsl: `float paintLuma(vec3 pigment) {
  return 0.299*pigment.r + 0.587*pigment.g + 0.114*pigment.b;
}
float oval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float dash(vec2 q, vec2 a, vec2 b, float w) {
  vec2 v = b - a;
  float h = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v*h) - w * (1.0 - 0.72*h);
}
vec4 shape(vec2 uv) {
  vec2 pos = vec2(uv.x / p_width, uv.y);
  vec2 q = vec2(abs(pos.x), pos.y);
  float jaw = 0.69 - 0.21 * smoothstep(0.0, 0.89, -q.y);
  float face = oval(q, vec2(jaw, 0.895));
  float tooth = vnoise(pos * vec2(13.0, 6.0) + PLAY * 8.0 + p_grain) - 0.5;
  float grain = vnoise(pos * vec2(72.0, 29.0) + PLAY * 6.0) - 0.5;
  float tide = pos.y + pos.x*p_tilt + p_rough*(tooth*1.8 + 0.5*grain + 0.5*sin(13.0*pos.x)) - p_front;
  float dry = smoothstep(-0.095, 0.095, tide);
  float rim = 1.0 - smoothstep(0.0, 0.038, abs(tide));
  vec2 eye = q - vec2(0.286, 0.092);
  eye.y -= 0.15 * eye.x;
  float lid = 1.0 - pow(clamp(abs(eye.x) / 0.187, 0.0, 1.0), 1.65);
  float openEye = p_eyes * (1.0 - p_grief * 0.94);
  float paintY = eye.y;
  eye.y += p_grief * 0.046 * lid;
  float almond = max(abs(eye.x) - 0.187, abs(eye.y) - 0.087*lid*openEye);
  float mouthY = -0.465 + (0.06 - 0.11*p_grief) * pow(abs(min(q.x/0.19,1.0)), 2.0);
  float lip = abs(q.y - mouthY) - (0.047 + 0.022*sin(q.x*33.0)) * (1.0 - smoothstep(0.06, 0.2, q.x));
  float lips = max(lip, q.x - 0.193);
  float d = face;
  vec3 col = c0;
  if (p_pass < 0.5) {
    float shadow = smoothstep(0.29, 0.73, length(q * vec2(1.0,0.68)) + pos.x*0.14);
    float plane = smoothstep(-0.06, 0.04, pos.x - 0.025) * smoothstep(-0.34, -0.16, q.y) * (1.0-smoothstep(0.01,0.22,q.y));
    col = mix(c0,c1,0.52 + 0.24*shadow + 0.18*plane);
    float contour = smoothstep(-0.27, -0.075, face + 0.04*tooth);
    col = mix(col,c2,0.76*contour);
    float ground = paintLuma(col);
    col *= 1.0 + 1.12*(1.0-smoothstep(0.16,0.57,ground));
    col *= 1.0 - 0.36*shadow + 0.06*grain;
    if (p_back < 0.001) col *= 0.42 + 0.58*smoothstep(-0.04,-0.018, -0.06-face);
    else col *= 0.92 - 0.16*p_back;
  } else if (p_pass < 1.5) {
    // Loaded brush at the nose, split into dry bristles towards the temples.
    float bristle = 0.028*grain + 0.019*tooth;
    float wing = abs(paintY - 0.69*eye.x*eye.x - 0.027) - p_band*(0.205 - 0.30*eye.x);
    wing = max(wing, 0.092 - q.x - 0.18*paintY);
    float streak = dash(q,vec2(0.21,-0.124),vec2(0.65,0.002),0.064*p_band);
    float stripe = dash(q,vec2(0.225,-0.302),vec2(0.62,-0.138),0.074*p_band);
    float crest = q.x + abs(q.y-0.575)*0.92 - 0.229*p_band;
    float arc = abs(q.y - 0.54 - 0.25*q.x) - 0.073*p_band;
    arc = max(arc,0.1-q.x);
    float gilt = min(min(stripe,streak),min(arc,crest));
    float paint = min(wing,gilt) + bristle;
    d = max(face+0.034, min(paint,lips));
    col = mix(c0,c1,smoothstep(0.27,0.61,q.x) * 0.62);
    col = mix(col,c2,fillw(min(gilt,lips) + bristle*0.32,0.13));
    float cut = min(abs(q.x + abs(q.y-0.57)*0.54 - 0.074),abs(paintY - 0.36*eye.x - 0.1));
    col = mix(col,c2,0.86*fillw(cut-0.019,0.05));
    col *= 0.94 + grain*0.16 + 0.22*rim;
  } else {
    float brow = dash(q,vec2(0.146,0.299 + p_grief*0.083),vec2(0.364,0.379),0.034);
    brow = min(brow,dash(q,vec2(0.354,0.372),vec2(0.536,0.309),0.023));
    float lash = dash(q,vec2(0.435,0.132),vec2(0.577,0.241),0.027);
    float nostril = dash(q,vec2(0.054,-0.267),vec2(0.115,-0.245),0.019);
    float nose = dash(q,vec2(0.109,-0.219),vec2(0.067,0.045),0.015);
    float line = max(abs(q.y-mouthY)-0.014,q.x-0.19);
    d = min(min(almond-0.024,lash),min(brow,min(line,min(nostril,nose))));
    col = c0 * 0.14;
    float iris = length(eye) - 0.069;
    vec3 gaze = mix(c1,c2,fillw(iris,0.09));
    gaze = mix(gaze,c0*0.09,fillw(iris+0.023,0.065));
    gaze = mix(gaze,c1,fillw(length(eye-vec2(-0.021,0.023))-0.017,0.04));
    col = mix(col,gaze,fillw(almond,0.13)*smoothstep(0.12,0.46,openEye));
  }
  float value = paintLuma(col);
  float chalk = p_pass < 0.5 ? 1.03 : 0.72;
  col = mix(col,vec3(value*chalk),dry);
  if (p_back > 0.0) return vec4(col * (1.0 - 0.38*p_back), fillw(d,0.26));
  if (p_pass < 0.5) return vec4(inked(col,d),fillw(d,0.26));
  return vec4(col,fillw(d,0.09));
}`,
});

// The floor contact mark under the portrait: a pool of spilled pigment and the mask's soft cast shadow, lying flat on
// the ground (space: 'ground'). The same ragged bleaching tide sweeps across it from front to back, turning the wet
// pigment to chalk in step with the face, while the foot of the mask keeps a darker pool of shadow. Soft styles get
// feathered pigment and penumbra; flat styles get a crisp two-tone floor disc with an ink rim and a solid shadow
// block, so a flat theme shows no see-through ghost.
export const facePaintFloor = defineShape({
  name: 'face-paint-floor',
  about: 'A floor pool of spilled pigment and the mask cast shadow, with the bleaching tide sweeping across it.',
  params: { front: 1.5, tilt: 0.3, rough: 0.1, band: 1 },
  glsl: `float paintLuma(vec3 pigment) {
  return 0.299*pigment.r + 0.587*pigment.g + 0.114*pigment.b;
}
vec4 shape(vec2 uv) {
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float r = length(uv);
  float tooth = vnoise(uv * vec2(8.0, 4.5) + PLAY * 6.0) - 0.5;
  float grain = vnoise(uv * vec2(42.0, 25.0) + PLAY * 5.0) - 0.5;
  // The tide sweeps along the ground from the far side to the near side of the pool: the same ragged front that
  // crosses the face, with the same slant, roughness and brush band.
  float tide = uv.y * 0.78 + uv.x * p_tilt * 0.5 + p_rough * (tooth * 1.7 + 0.5 * grain + 0.4 * sin(9.0 * uv.x)) * 1.6 - p_front * 0.66;
  float dry = smoothstep(-0.1, 0.1, tide);
  float rimLine = 1.0 - smoothstep(0.0, max(0.03, 0.055 * p_band), abs(tide));
  // Wet pigment: deep shade to primary with brighter accent swirls; past the tide it bleaches to chalk.
  vec3 wet = mix(c0, c1, clamp(0.45 + 0.4 * (0.5 - uv.y) + 0.5 * tooth, 0.0, 1.0));
  wet = mix(wet, c2, clamp(0.3 + 0.5 * rimLine + 0.25 * grain, 0.0, 1.0) * (1.0 - 0.35 * r));
  vec3 faded = mix(wet, vec3(paintLuma(wet) * 0.94), dry);
  // The mask's cast shadow pooled under its foot, an ellipse in the middle of the spilled pigment.
  float foot = length(uv * vec2(1.05, 1.55));
  float shade = 1.0 - smoothstep(0.14, 0.7, foot + 0.04 * tooth);
  vec3 tint = mix(c0, c1, 0.35);
  float grey = paintLuma(tint);
  vec3 dark = mix(tint, vec3(grey), 0.58) * 0.15;

  // Soft styles: feathered spill, a bright line along the tide and the soft dark shadow under the foot.
  float edge = 1.0 - smoothstep(0.8, 0.995, r + 0.03 * tooth);
  float pool = 1.0 - smoothstep(0.5, 0.9, r + 0.07 * tooth + 0.03 * grain);
  vec3 softCol = mix(faded, dark, clamp(shade * 0.85, 0.0, 1.0));
  softCol = mix(softCol, mix(wet, c2, 0.5) * 1.1, 0.42 * rimLine * (1.0 - 0.7 * shade));
  float aSoft = clamp(max(pool * 0.6, shade * 0.86) + 0.24 * rimLine * pool, 0.0, 0.94) * edge;

  // Flat styles: a crisp disc of spilled pigment that turns chalk grey with the tide, a bright accent band along
  // the moving tide line, a solid shadow under the foot and an ink rim; no partial alpha anywhere.
  float outer = 0.88;
  float disc = fillw(r - outer, 0.45);
  float wetBand = 1.0 - smoothstep(0.1, 0.32, abs(tide));
  vec3 flatWet = mix(c1, c0, clamp(0.36 + 0.38 * (0.5 - uv.y) + 0.26 * tooth, 0.0, 1.0));
  flatWet = mix(flatWet, c2, 0.8 * wetBand);
  vec3 flatDry = vec3(paintLuma(flatWet) * 0.84);
  flatWet = mix(flatWet, flatDry, step(0.5, dry));
  flatWet = mix(flatWet, mix(tint, vec3(grey), 0.5) * 0.36, fillw(foot - 0.52, 0.35));
  flatWet = inked(flatWet, r - outer);
  float aFlat = disc;

  vec3 col = mix(flatWet, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);
  return vec4(col, a);
}`,
});
