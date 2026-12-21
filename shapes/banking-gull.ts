import { defineShape } from '../core/define.ts';

/** A foreshortened gull seen from below. The wrist leads the flexible tip through each beat. */
export const bankingGull = defineShape({
  name: 'banking-gull',
  about: 'Long bowed wings with contrasting outer feathers, a tapered breast and a turning head.',
  params: { beat: 0, flex: 0, heading: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float side = p_heading;
  float x = abs(uv.x) / (0.94 - 0.29 * max(0.0, -uv.x * side));
  float reach = clamp(x, 0.0, 1.0);
  float arch = sin(3.14159 * reach);
  float wrist = 0.34 * arch + 0.045 * reach;
  float lift = reach * (0.29 * p_beat + 0.18 * reach * p_flex);
  float chord = (0.103 + 0.064 * arch) * (1.0 - reach * reach);
  float dy = uv.y - wrist - lift;
  float wing = max(x - 1.0, abs(dy) - chord);
  vec2 q = uv - vec2(side * (uv.y + 0.09) * 0.52, -0.022);
  float breast = length(q * vec2(1.0, 0.56)) - 0.143;
  vec2 head = uv - vec2(side * 0.20, 0.112);
  float crown = length(head) - 0.103;
  float bill = length((head - vec2(side * 0.105, -0.018)) * vec2(0.46, 1.0)) - 0.042;
  float body = min(breast, min(crown, bill));
  float d = min(body, wing);
  float edge = smoothstep(0.57, 0.63, reach + 0.085 * sin(14.0 * dy));
  vec3 feather = mix(c0, c1, edge);
  feather = mix(feather, c2, 0.52 * smoothstep(0.0, 0.085, dy));
  vec3 bird = mix(feather, c2, fillw(body, 0.2));
  bird = mix(bird, c1, fillw(max(bill, -crown), 0.07));
  return vec4(inked(bird, d * 1.6), fillw(d, 0.22));
}`,
});
