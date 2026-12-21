import { defineShape } from '../core/define.ts';

// The upright and its image share local joinery coordinates. The image runs
// towards the viewer on the ground; only its depth is foreshortened.
export const bracketMirror = defineShape({
  name: 'bracket-mirror', about: 'A chamfered pair of knee braces, their mirrored faces and a raking floor light.',
  params: { layer: 0, spacing: 0.64, height: 0.77, beam: 0.072, depth: 0.82, polish: 0.72, sweep: 0, grain: 0, streaks: 8 },
  glsl: `float timberBox(vec2 q, vec2 b) {
    vec2 a = abs(q) - b;
    return max(max(a.x, a.y), (a.x + a.y + 0.015) * 0.7071);
  }
  vec4 shape(vec2 uv) {
    float h = p_height;
    float w = p_beam;
    float imageLength = (h + w) * p_depth;
    float along = -uv.y / imageLength;
    float shine = uv.x - p_sweep - uv.y * 0.24;
    float lightBand = 1.0 - smoothstep(0.025, 0.32, abs(shine));
    if (p_layer > 1.5) {
      float lane = floor(along * p_streaks);
      float pick = hash21(vec2(lane, p_grain));
      float mid = (lane + 0.2 + 0.6 * pick) / p_streaks;
      float x = uv.x - 0.66 * p_sweep - (uv.y + 0.5 * imageLength) * 0.38 - (pick - 0.5) * 0.12;
      float dash = max(abs(x) - (0.11 + 0.16 * pick), abs(uv.y + mid * imageLength) - 0.011);
      float pane = abs(x + (pick - 0.5) * 0.12);
      float glint = (1.0 - smoothstep(0.05, 0.27, pane)) * smoothstep(0.01, 0.04, pane);
      float edge = max(abs(uv.x) - 0.93, abs(uv.y) - 0.013);
      float foot = max(abs(abs(uv.x) - p_spacing) - 2.7*w, abs(uv.y + 0.025) - 0.011);
      float mask = (1.0 - smoothstep(0.81, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.75, 1.0, along)) * step(0.0, along);
      float streak = fillw(dash, 0.03) * mask;
      float line = fillw(min(edge, foot), 0.05);
      vec3 gloss = mix(c0, c1, 0.6 * smoothstep(0.0, 0.5, abs(shine)));
      float paneLight = EDGE > 0.2 ? 0.21 * glint * mask * p_polish : 0.0;
      return vec4(mix(gloss, c2, lightBand * max(line, streak)), max(max(line, streak), paneLight));
    }
    bool mirror = p_layer > 0.5;
    float y = mirror ? -uv.y / p_depth : uv.y;
    float x = p_spacing - abs(uv.x);
    float reach = p_spacing * 0.75;
    float post = timberBox(vec2(x, y - h * 0.5), vec2(w, h * 0.5));
    float arm = timberBox(vec2(x - 0.5 * (reach - 1.35*w), y - h), vec2(0.5 * (reach + 1.35*w), w));
    float plinth = timberBox(vec2(x, y - 0.55*w), vec2(w * 1.52, 0.55*w));
    vec2 axis = vec2(reach * 0.83, h * 0.69);
    vec2 tangent = normalize(axis);
    vec2 knee = vec2(x, y - h * 0.31);
    vec2 rail = vec2(dot(knee, tangent), dot(knee, vec2(-tangent.y, tangent.x)));
    float brace = timberBox(rail - vec2(0.5 * length(axis), 0.0), vec2(0.5 * length(axis), 0.74*w));
    float d = min(min(post, arm), min(brace, plinth));
    vec2 wood = rail;
    float face = brace;
    if (post < 0.0) { wood = vec2(y, x); face = post; }
    if (arm < 0.0 || plinth < 0.0) { wood = vec2(x, y); face = min(arm, plinth); }
    float seed = p_grain + sign(uv.x) * 2.1;
    float fibre = sin(wood.y * 156.0 + sin(wood.x * 13.0 + seed) + 0.6 * sin(wood.x * 26.0 - seed) + seed);
    float grain = 0.16 + 0.26 * smoothstep(0.22, 0.98, fibre);
    vec3 timber = mix(c0, c1, grain);
    if (face == brace) { timber = mix(timber, c1, 0.42); }
    timber = mix(timber, c1 * 0.56, 0.82 * smoothstep(-0.023, -0.009, face));
    float bevel = 1.0 - smoothstep(0.003, 0.012, abs(face + 0.024));
    timber = mix(timber, c2, 0.56 * bevel + 0.22 * lightBand);
    float peg = min(length(vec2(x, y - h)), length(vec2(x, y - 0.31*h)));
    peg = min(peg, length(vec2(x - axis.x, y - h)));
    timber = mix(timber, c1 * 0.32, fillw(peg - 0.42*w, w));
    timber = mix(timber, c2, fillw(peg - 0.25*w, w));
    if (mirror) {
      float distanceFade = smoothstep(0.0, 1.0, along);
      float soft = 0.57 + 0.35 * p_polish - 0.26 * distanceFade;
      vec3 image = mix(c1, timber, 0.34 + 0.66 * p_polish) * (soft + 0.32 * lightBand);
      float opacity = EDGE > 0.2 ? 0.92 - 0.39 * distanceFade : 1.0;
      return vec4(image, fillw(d, 0.22) * opacity);
    }
    return vec4(inked(timber, d * 3.5), fillw(d, 0.17));
  }`,
});
