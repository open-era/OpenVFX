import { defineShape } from '../core/define.ts';

// A reflected casement window: bright panes behind a skewed frame of mullions.
// Drifting dust in front feathers the pane edges and dims the image as it crosses.
export const windowReflection = defineShape({
  name: 'dust-window-reflection',
  about: 'A skewed casement window reflection of bright panes, softened where dust drifts across it.',
  params: { panes: 3, lean: 0.16, bars: 0.15, soft: 0.6, sweep: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  vec2 q = uv;
  q.x += p_lean * q.y;
  q.x += 0.03 * q.y * q.y - 0.015;
  vec2 u01 = q * 0.5 + 0.5;
  float cols = max(1.0, floor(p_panes + 0.5));
  float rows = 2.0;
  // Window rectangle in uv units (negative inside).
  float dWin = max(abs(u01.x - 0.5) - 0.44, abs(u01.y - 0.5) - 0.40) * 2.0;
  // Window-local grid of panes separated by mullion bars.
  vec2 w = (u01 - 0.5) / vec2(0.88, 0.80) + 0.5;
  vec2 cell = vec2(w.x * cols, w.y * rows);
  vec2 l = (fract(cell) - 0.5) * vec2(1.76 / cols, 0.80);
  float barW = p_bars * (0.88 / cols);
  float barH = p_bars * 0.40;
  float dCell = max(abs(l.x) - (0.88 / cols - barW), abs(l.y) - (0.40 - barH));
  float dPane = max(dCell, dWin + 0.085);
  float body = EDGE < 0.2 ? fill(dWin) : 1.0 - smoothstep(0.0, 0.07, dWin);
  // Drifting dust veil passing in front of the reflection, periodic over the loop.
  vec2 nq = vec2(u01.x * 2.6 + 0.85 * sin(t + p_phase), u01.y * 1.9 + 0.6 * cos(t + p_phase * 0.7));
  float cloud = vnoise(nq + vec2(0.0, 3.7));
  float wisp = vnoise(nq * 2.35 + vec2(4.1, 1.3));
  float dustHere = clamp(0.42 + 0.55 * cloud + 0.26 * (wisp - 0.5), 0.0, 1.0);
  float s = clamp(p_soft * (0.25 + 0.75 * p_sweep) * (0.35 + 0.65 * dustHere), 0.0, 1.0);
  // Pane coverage: crisp in flat themes, feathered by dust in soft ones.
  float pane;
  if (EDGE < 0.2) pane = fill(dPane);
  else pane = smoothstep(-0.015, 0.01 + 0.3 * s, -dPane);
  // Bright panes toward the centre and upper glass, dimmed and dirtied where dust crosses.
  float glow = (1.0 - smoothstep(0.05, 1.3, length(uv * vec2(0.76, 1.0))));
  float key = hash21(floor(cell));
  vec3 paneCol = mix(c0, c2, 0.16 + 0.44 * glow + 0.22 * step(0.62, key) * glow);
  paneCol = mix(paneCol, c1, 0.42 * s);
  // Mullions and outer frame: shade tinted by reflected light.
  vec3 frameCol = mix(c1, c0, 0.12 + 0.18 * glow * (1.0 - s));
  vec3 rgb = mix(frameCol, paneCol, pane);
  if (EDGE < 0.2) {
    // Flat themes: solid panes and mullions with an ink rim around each pane.
    float rim = stroke(dPane, 0.022);
    rgb = mix(rgb, INK, rim);
    return vec4(rgb, body);
  }
  // Soft themes: frame is a dim translucent reflection, panes lit glass.
  float paneA = (0.95 - 0.52 * s) * (0.82 + 0.18 * dustHere);
  float alpha = mix(0.32 * (0.55 + 0.45 * dustHere), paneA, pane);
  alpha *= body * (1.0 - smoothstep(0.82, 0.99, max(abs(uv.x), abs(uv.y))));
  return vec4(rgb, alpha);
}`,
});

// A drifting bank of dusty air, feathered into lit billows and soft streaks.
// In flat themes it draws solid torn billows with an ink rim; strand -> 1 narrows it to torn strands.
export const dustBank = defineShape({
  name: 'dust-veiled-bank',
  about: 'Drifting billows and soft streaks of dust lit by reflected window light.',
  params: { phase: 0, travel: 1, curl: 1, thick: 1, strand: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U * 6.2831853;
  float ph = p_phase + PLAY * 6.2831853;
  vec2 orbit = vec2(cos(t + ph), sin(t + ph)) * p_travel;
  vec2 q = uv * vec2(2.7, 1.5) + vec2(ph * 0.8, ph * 1.7);
  float roll = vnoise(q + orbit * 0.6);
  float grain = vnoise(q * 2.55 - orbit * 0.8 + roll * 1.15);
  float edge = (1.0 - smoothstep(0.72, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.66, 1.0, abs(uv.y)));
  float swell = 0.18 + 0.5 * roll + 0.16 * grain;
  float yb = uv.y - p_curl * (0.34 * (roll - 0.5) + 0.12 * (grain - 0.5));
  // Strands are narrower torn bands of dust crossing in front of the main bank.
  float yS = yb * mix(1.0, 1.55, p_strand);
  float band = 1.0 - smoothstep(0.0, 0.14 + 0.62 * swell, abs(yS));
  float streak = 0.55 + 0.45 * vnoise(vec2(q.x * 1.35 + orbit.x, q.y * 3.4 + orbit.y * 0.7));
  float thread = vnoise(vec2(q.x * 1.7, q.y * 4.2) + orbit * 1.5 + vec2(grain * 1.6, 0.0));
  float lit = smoothstep(0.22, 0.82, 0.62 * grain + 0.48 * roll + 0.22 * (1.0 - abs(uv.y)));
  vec3 body = mix(mix(c2, c1, 0.42 + 0.58 * roll), c0, 0.36 * lit + 0.14 * grain);
  if (EDGE < 0.2) {
    // Flat themes: solid stylised billows cut by torn gaps.
    float dBank = abs(yS) - (0.34 + 0.46 * swell) * p_thick * mix(0.62, 0.46, p_strand);
    float gap = abs(yS - 0.12 + roll * 0.2) - 0.1 * smoothstep(0.38, 0.72, grain);
    dBank = max(dBank, -gap);
    float cut = max(dBank, abs(uv.x) - 0.92);
    vec3 flatCol = mix(mix(c2, c1, 0.5 + 0.5 * roll), c0, 0.55 * lit);
    return vec4(inked(flatCol, cut), fill(cut) * step(0.14, edge));
  }
  float density = band * (0.42 + 0.78 * swell) * mix(0.62 + 0.38 * thread, 0.42 + 0.72 * streak, p_strand);
  float alpha = clamp(density * p_thick * edge * 0.98, 0.0, 1.0);
  return vec4(body, alpha);
}`,
});
