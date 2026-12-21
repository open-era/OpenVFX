import { defineShape } from '../core/define.ts';

/** A vented cap, hanging loop and three panes of bevelled signal glass. */
export const signalLantern = defineShape({
  name: 'signal-lantern',
  about: 'A hanging signal lamp with a turned foot and a diamond of light in the centre pane.',
  params: { shine: 0.8, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float hook = abs(length(uv - vec2(0.0, 0.785)) - 0.12) - 0.039;
  float chimney = max(x - 0.153, abs(y - 0.596) - 0.105);
  float cap = max(x - (0.605 - 1.65 * (y - 0.402)), abs(y - 0.494) - 0.101);
  float lip = max(x - 0.637, abs(y - 0.387) - 0.052);
  float foot = max(x - (0.47 + 0.58 * (y + 0.6)), abs(y + 0.605) - 0.097);
  float base = max(x - 0.535, abs(y + 0.51) - 0.05);
  float stud = max(x - 0.137, abs(y + 0.747) - 0.074);
  float frame = min(min(min(hook, chimney), min(cap, lip)), min(stud, min(foot, base)));
  float breadth = 0.47 + 0.075 * y;
  float body = max(x - breadth, abs(y + 0.068) - 0.452);
  float d = min(frame, body);
  float face = uv.x / breadth - p_turn;
  float pane = min(breadth - x - 0.054, abs(abs(face) - 0.525) * breadth - 0.029);
  float heat = clamp(1.0 - length(vec2(face * 0.82, (y + 0.075) * 1.53)), 0.0, 1.0);
  vec3 glass = mix(c0, c2, heat * heat * p_shine);
  glass = mix(glass, c1, 0.42 * step(0.525, abs(face)));
  float jewel = abs(face) * 0.65 + abs(y + 0.065) - 0.253;
  glass = mix(glass, c2, fillw(jewel, 0.22) * p_shine);
  float trim = max(fillw(abs(y - 0.404) - 0.019, 0.07), fillw(abs(y + 0.5) - 0.018, 0.07));
  vec3 metal = mix(c1, c0, 0.75 * trim + 0.18 * step(uv.x, -0.14));
  vec3 col = mix(metal, glass, fillw(max(-pane, abs(y + 0.065) - 0.399), 0.12));
  return vec4(inked(col, d), fillw(d, 0.32));
}`,
});
