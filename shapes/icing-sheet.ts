import { defineShape } from '../core/define.ts';

// A rolled fondant slab with a piped border. The split runs down the sheet;
// each raw edge pulls back and rolls into a soft curled lip of icing.
export const icingSheet = defineShape({
  name: 'icing-sheet',
  about: 'A soft piped icing slab tearing along a ragged split, its torn edges curling up into glossy lips.',
  params: { layer: 0, phase: 0, front: 0, gap: 0.09, curl: 0.24, ragged: 1, lean: 0.25, gloss: 0.12, sweep: -1.4 },
  glsl: `vec4 shape(vec2 uv) {
  float hx = 0.84;
  float hy = 0.62;
  float row = (hy - uv.y) / (2.0 * hy);
  float opened = smoothstep(0.0, 0.42, p_front - row);

  // Soft wavy tear line running down the slab, leaning with p_lean.
  float tear = p_lean * uv.y
    + 0.055 * sin(uv.y * 5.6 + p_phase * 2.0)
    + p_ragged * (0.08 * (vnoise(vec2(uv.y * 4.0, p_phase * 3.0)) - 0.5)
    + 0.03 * (vnoise(vec2(uv.y * 9.5, p_phase * 5.0 + 4.0)) - 0.5));

  // The halves pull apart from the tear; each raw edge rolls into a curled lip.
  float gap = opened * (p_gap + 0.022 * sin(uv.y * 7.0 + p_phase * 4.0)
    + 0.028 * (vnoise(vec2(uv.y * 5.0, p_phase * 2.0 + 2.0)) - 0.5));
  float edgeRag = opened * p_ragged * 0.014 * (vnoise(vec2(uv.y * 17.0, p_phase * 7.0 + 9.0)) - 0.5);
  float raw = max(gap + edgeRag, 0.0);
  float endTaper = 1.0 - smoothstep(hy - 0.13, hy, abs(uv.y));
  float lip = opened * endTaper * p_curl * (0.9 + 0.17 * sin(uv.y * 5.6 + p_phase * 3.0)
    + 0.18 * (vnoise(vec2(uv.y * 4.5, p_phase + 5.0)) - 0.5));
  lip = max(lip, 0.0);

  vec2 b = abs(uv) - vec2(hx, hy) + 0.11;
  float box = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.11;
  box += 0.01 * (vnoise(uv * 5.0 + p_phase) - 0.5);

  float dx = uv.x - tear;
  float local = abs(dx);

  float dSheet = max(box, raw - local);
  float dCurl = max(box, max(raw - local, local - (raw + lip)));
  if (opened < 0.025 || lip < 0.003) dCurl = 1.0;

  float depth = -box;
  float light = 0.55 + 0.28 * (uv.x * 0.5 - uv.y * 0.75);
  float ripple = 0.055 * sin(uv.x * 7.0 + uv.y * 3.4 + p_phase * 2.0)
    + 0.045 * sin(uv.y * 9.0 - uv.x * 2.2 + p_phase * 3.0);
  float satin = 0.05 * (vnoise(uv * 3.2 + p_phase * 6.0) - 0.5);

  // Piped rim bead around the slab and the shadow it throws inward.
  float rim = exp(-pow(abs((depth - 0.06) / 0.036), 2.0));
  float rimShadow = exp(-pow(abs((depth - 0.135) / 0.042), 2.0));
  float edgeShade = 1.0 - smoothstep(0.02, 0.16, depth);

  // Crease where the flat sheet lifts away into the curl.
  float joint = raw + lip;
  float crease = opened * (1.0 - smoothstep(0.0, 0.2, local - joint));

  vec3 flatCol = mix(c1, c0, clamp(light + ripple + satin, 0.0, 1.0));
  flatCol = mix(flatCol, c1, 0.3 * edgeShade);
  flatCol = mix(flatCol, c2, 0.82 * rim);
  flatCol = mix(flatCol, c1, 0.5 * rimShadow);
  flatCol = mix(flatCol, c1, 0.55 * crease);

  // Ragged raw edge left by the tear.
  float fringe = opened * (1.0 - smoothstep(0.0, 0.055, local - raw));
  float fringeNoise = 0.45 + 0.55 * vnoise(vec2(uv.y * 16.0, p_phase * 4.0));
  flatCol = mix(flatCol, c2, 0.7 * fringe * fringeNoise);

  // The curled lip rolls from a dark torn edge over a bright glossy ridge into the sheet.
  float t = clamp((local - raw) / max(lip, 1e-4), 0.0, 1.0);
  float roll = clamp(0.42 + 0.78 * sin(t * 2.9), 0.0, 1.0);
  vec3 curlCol = mix(c1, c0, roll);
  float ridge = exp(-pow(abs((t - 0.46) / 0.19), 2.0));
  curlCol = mix(curlCol, c2, 0.85 * ridge);
  float rawTorn = (1.0 - smoothstep(0.0, 0.2, t)) * (0.4 + 0.5 * vnoise(vec2(uv.y * 17.0, p_phase * 5.0)));
  curlCol = mix(curlCol, c2, 0.55 * rawTorn);
  curlCol = mix(curlCol, c1, 0.45 * smoothstep(0.82, 1.0, t));

  if (p_layer < 0.5) {
    return vec4(inked(flatCol, dSheet), fillw(dSheet, 0.2));
  }
  if (p_layer < 1.5) {
    return vec4(inked(curlCol, dCurl * 2.4), fillw(dCurl, 0.12));
  }

  // Glaze: travelling sheen, rim glint and the ridge of each curled lip.
  float catch = 1.0 - smoothstep(0.0, p_gloss, abs(uv.x + uv.y * 0.55 - p_sweep));
  float sheen = pow(catch, 1.6) * (0.42 + 0.58 * clamp(light + ripple, 0.0, 1.0));
  float bead = rim * (0.4 + 0.6 * catch);
  float glint = max(sheen, 0.7 * bead);
  if (opened > 0.025 && local > raw && local < raw + lip) {
    glint = max(glint, 0.9 * ridge);
  }
  float cover = fillw(dSheet, 0.2) * smoothstep(0.3, 0.58, glint);
  return vec4(mix(c1, c0, clamp(glint, 0.0, 1.0)), cover);
}`,
});
