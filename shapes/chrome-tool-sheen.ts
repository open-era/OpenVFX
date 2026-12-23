// Shape for light.chrome-tool-sheen: the blue reflection pool cast on the polished workbench
// floor under the chrome tools, with upright smear columns that brighten as a sheen passes.
// Soft themes get a smooth glowing pool; flat themes get a cel pool with stepped columns so
// there is no half-transparent ghost.
import { defineShape } from '../core/define.ts';

/**
 * A blue light pool lying on the work surface under the tools, with upright reflection columns
 * mirroring the tall handles. Colours: c0 = deep pool body (secondary), c1 = lit pool (primary),
 * c2 = bright smear columns (accent).
 */
export const benchPool = defineShape({
  name: 'bench-pool',
  about: 'A blue light pool on the workbench floor with upright reflection smear columns under the tools.',
  params: { span: 1.28, sweep: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float r = length(vec2(uv.x, uv.y * 1.55));
  float pool = pow(clamp(1.0 - r, 0.0, 1.0), 1.6);
  float cx = uv.x * p_span;
  float cols = exp(-pow(abs((cx + 0.66) / 0.24), 2.0))
             + 0.85 * exp(-pow(abs((cx - 0.02) / 0.18), 2.0))
             + exp(-pow(abs((cx - 0.62) / 0.22), 2.0))
             + 0.75 * exp(-pow(abs((cx + 0.34) / 0.16), 2.0));
  cols = clamp(cols, 0.0, 1.0);
  float fall = (1.0 - smoothstep(0.05, 1.0, abs(uv.y - 0.05)));
  float sw = clamp(p_sweep, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.86, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.995, abs(uv.y)));

  // Soft theme: smooth blue pool with glowing smear columns.
  vec3 softCol = mix(c0 * 0.55, c1, clamp(pool, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(cols * fall * (0.30 + 0.42 * sw), 0.0, 0.72));
  float softA = clamp(pool * 0.86 + cols * fall * 0.22 * (0.4 + 0.6 * sw), 0.0, 1.0) * edgeFade;

  // Flat theme: bold cel pool and stepped columns, fully opaque where drawn.
  vec3 flatCol = mix(c0, c1, step(0.45, pool));
  float celCols = step(abs(cx + 0.66), 0.22) + 0.8 * step(abs(cx - 0.02), 0.17)
                + step(abs(cx - 0.62), 0.20) + 0.7 * step(abs(cx + 0.34), 0.15);
  flatCol = mix(flatCol, c2, clamp(celCols, 0.0, 1.0) * 0.8 * step(abs(uv.y - 0.05), 0.42 + 0.2 * sw));
  float flatA = step(0.2, pool);

  vec3 col = mix(flatCol, softCol, soft);
  float a = mix(flatA, softA, soft);
  return vec4(col, a);
}`,
});
