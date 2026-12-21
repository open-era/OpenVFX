import { defineShape } from '../core/define.ts';

/** A folded, scissor-cut figure. The separate fire pass follows the cut even without the paper. */
export const paperEffigy = defineShape({
  name: 'paper-effigy',
  about: 'A folded paper doll with a diamond seal and a ragged burn travelling from hem and cuffs to crown.',
  params: { front: -1.2, phase: 0, rim: 0.08, fire: 0, span: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x) / p_span, uv.y);
    float x = q.x;
    float y = q.y;
    // Octagonal head, neck, flared paper sleeves and two splayed tabs cut in one piece.
    vec2 h = abs(q - vec2(0.0, 0.625));
    float head = max(max(h.x - 0.212, h.y - 0.222), (h.x + h.y - 0.338) * 0.707);
    float neck = max(x - 0.098, abs(y - 0.387) - 0.105);
    float coat = max(x - 0.21 - 0.15 * abs(y + 0.02), abs(y - 0.025) - 0.327);
    float sleeve = max(max(x - 0.81, 0.15 - x), max(y - 0.351 - 0.065 * x, 0.112 - 0.23 * x - y));
    float legs = max(abs(x - 0.094 + 0.29 * y) - 0.113, abs(y + 0.548) - 0.302);
    float cut = min(min(head, neck), min(coat, min(sleeve, legs)));
    float tooth = vnoise(uv * 13.0 + p_phase) - 0.5;
    float grain = vnoise(uv * 39.0 - p_phase) - 0.5;
    float heat = y - 0.82 * x - p_front + 0.145 * tooth + 0.061 * grain;
    float d = max(cut, -heat);
    if (p_fire > 0.5) {
      float flicker = 0.5 + 0.5 * sin(42.0 * uv.x + p_phase + T * 13.0 + 6.0 * tooth);
      float w = p_rim * (0.75 + flicker * 0.65);
      float edge = max(cut - 0.012, abs(heat - w * 0.14) - w * 0.64);
      float blaze = fillw(edge, 0.08);
      float light = halo(max(edge, 0.0), p_rim * 1.8) * EDGE * 0.54 * (1.0 - smoothstep(0.01, 0.085, cut));
      vec3 coal = mix(c2, c1, smoothstep(-0.85, 0.15, heat / w));
      vec3 flame = mix(coal, c0, 1.0 - smoothstep(0.04, 0.56, abs(heat / w)));
      return vec4(flame, max(blaze, light));
    }
    float lapel = abs(y - 1.12 * x - 0.066);
    float band = min(abs(y + 0.1) - 0.058, max(lapel - 0.04, x - 0.245));
    float seal = x + abs(y + 0.1);
    float trim = min(band, min(abs(x - 0.718) - 0.044, seal - 0.146));
    float crease = smoothstep(-0.012, 0.012, uv.x);
    float pleat = step(y, 0.353 - x * 0.51) * step(0.245, x) * step(-0.08, y);
    vec3 sheet = mix(c0, c1, 0.09 + 0.32 * crease + 0.25 * pleat + grain * 0.1);
    sheet = mix(sheet, c2, fillw(trim, 0.055));
    sheet = mix(sheet, c0, fillw(seal - 0.063, 0.06));
    sheet = mix(c2, sheet, smoothstep(0.02, p_rim * 2.0, heat));
    return vec4(inked(sheet, d * 2.0), fillw(d, 0.17));
  }`,
});
