import { defineShape } from '../core/define.ts';

export const hoodTurn = defineShape({
  name: 'ambient-hood-edge-roll',
  about: 'A draped cowl and a travelling cloth fold around the brow, pinned at the drawstring holes.',
  params: { opening: 0.35, travel: 0.16, fullness: 0.105, stitches: 24, lean: 0, phase: 0, turn: 0, calm: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x - p_lean * smoothstep(-0.45, 0.85, y);
  float a = abs(x);
  float side = sign(x);
  float flare = smoothstep(0.2, 0.79, -y);
  float lip = 0.035 * sin(5.0 * x + p_phase) * flare;
  // Allow extra cloth at the temples for the widest opening and heaviest binding.
  float padding = max(0.0, p_opening + p_travel + p_fullness - 0.59);
  float span = p_opening * (1.0 + 0.22 * y);
  vec2 face = vec2(x / span, (y + 0.045) / 0.51);
  float phi = atan(abs(face.x), face.y + 0.0001);
  float rim = (length(face) - 1.0) * mix(0.51, span, abs(sin(phi)));
  float arc = min(1.0, phi / 2.51);
  float pin = 1.0 - smoothstep(0.54, 1.0, arc);
  float t = clamp(p_turn - 0.38 * arc + 0.065 * x, 0.0, 1.0);
  float roll = mix(smoothstep(0.0, 1.0, t), 0.46 + 0.39 * t, p_calm);
  float lift = sin(3.14159 * roll);
  float shift = p_travel * pin * (roll + 0.14 * lift);
  float thick = p_fullness * (0.52 + 0.48 * pin) * (0.36 + 0.64 * roll + 0.24 * lift);
  float endCut = (phi - 2.51) * 0.37;
  float fold = rim - shift;
  float edge = max(abs(fold) - thick, endCut);
  if (p_layer < 0.5) {
    // The peaked crown and shoulder pleats stay fixed as the opening widens.
    float crown = length(vec2(x / (0.68 + padding + 0.34 * flare), (y + 0.045 + 0.18 * a) / (0.91 + 0.32 * padding))) - 1.0;
    float hem = -y - 0.81 + 0.24 * a + lip;
    float outline = max(0.7 * crown, hem);
    float pleat = a - 0.22 + 0.78 * (y + 0.45) + lip;
    float crease = smoothstep(0.0, 0.075, abs(pleat)) * smoothstep(0.0, 0.048, abs(pleat - 0.21));
    float light = clamp(0.82 - 0.36 * x + 0.11 * y - 0.4 * flare - 0.38 * (1.0 - crease) * flare, 0.0, 1.0);
    vec3 wool = mix(c1, c0, light);
    wool = mix(wool, c2, 0.23 * smoothstep(0.55, 0.82, y) + 0.3 * stroke(hem + 0.055, 0.024));
    float shadow = (1.0 - smoothstep(0.0, 0.078, fold - thick)) * (1.0 - smoothstep(-0.08, 0.0, endCut));
    wool *= 1.0 - 0.44 * shadow;
    vec3 inside = c1 * (0.18 + 0.26 * smoothstep(-0.36, 0.46, -y));
    float mouth = max(rim - shift, -y - 0.48 + a * 0.1);
    vec3 cloth = mix(inside, wool, smoothstep(-0.012, 0.012, mouth));
    return vec4(inked(cloth, outline * 1.8), fillw(outline, 0.28));
  }
  if (p_layer < 1.5) {
    float across = clamp(0.5 + 0.5 * fold / thick, 0.0, 1.0);
    float crest = 0.26 + 0.47 * lift + 0.10 * roll;
    float roundness = 1.0 - smoothstep(0.0, 0.58, abs(across - crest));
    vec3 lining = mix(0.35 * c1, c0, 0.13 + 0.87 * roundness);
    lining = mix(lining, c2, 0.43 * (1.0 - roll));
    lining *= 1.0 + 0.19 * (1.0 - smoothstep(0.02, 0.15, abs(across - crest)));
    return vec4(inked(lining, edge * 3.0), fillw(edge, 0.12));
  }
  if (p_layer < 2.5) {
    // A seam rotates across the convex face and disappears over the outer edge.
    float seam = fold - thick * (1.44 * roll - 0.76);
    float piping = abs(seam) - 0.018;
    float stitches = abs(fract(phi * p_stitches / 5.02 + 0.5 + 0.08 * sin(p_phase)) - 0.5);
    float thread = max(abs(fold + 0.49 * thick) - 0.009, (stitches - 0.28) * 0.15);
    float band = max(min(piping, thread), endCut);
    vec3 edgeColor = mix(c0, c1, 0.33 + 0.27 * sin(phi * 3.0 + p_phase));
    return vec4(mix(edgeColor, c2, step(thread, piping)), fillw(band, 0.04));
  }
  float eye = p_opening * 0.54;
  float drop = clamp((-y - 0.458) / 0.265, 0.0, 1.0);
  float lengthY = 0.215 + side * 0.023 * sin(p_phase);
  float line = a - eye + drop * (0.085 + 0.027 * sin(p_phase + side)) + 0.021 * sin(drop * 4.4);
  float cord = max(abs(line) - 0.023, max(y + 0.458, -y - 0.458 - lengthY));
  float cap = max(abs(line) - 0.034, abs(y + 0.458 + lengthY) - 0.037);
  float hole = length(vec2(a - eye, y + 0.458)) - 0.048;
  float ties = min(min(cord, cap), hole);
  vec3 braid = mix(c0, c2, 0.48 * step(cap, cord));
  braid = mix(braid, c1, 0.85 * stroke(hole + 0.012, 0.023));
  return vec4(inked(braid, ties * 4.5), fillw(ties, 0.055));
}`,
});
