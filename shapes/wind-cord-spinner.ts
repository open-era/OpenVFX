import { defineShape } from '../core/define.ts';

// Project the two halves of a helix separately. At the same screen x the
// nearer half can hide the reverse of the paper, especially at a fold.
export const paperCoil = defineShape({
  name: 'wind-paper-coil',
  about: 'One vertical panel of a cut paper spiral with a printed border, a darker reverse and a free tip.',
  params: { top: 0.48, drop: 1.24, radius: 0.46, turns: 2.3, band: 0.34, phase: 0, lean: 0,
    xc: 0, hx: 1, xa: -2, xb: 2, sy: 1 },
  glsl: `vec4 shape(vec2 uv) {
    // Each panel of the folded wrap addresses the spiral in the full quad's own coordinates: one vertical strip
    // [xa, xb] across x, so the panels can stand at yawed depths while the 2D projection rebuilds the whole card.
    vec2 q = vec2(p_xc + uv.x * p_hx, uv.y * p_sy);
    float keep = step(p_xa, q.x) * (1.0 - step(p_xb, q.x));
    float h = p_top - q.y;
    float t = clamp(h / p_drop, 0.0, 1.0);
    float pitch = p_drop / p_turns;
    float halfBand = pitch * p_band * 0.5;
    float rad = p_radius * (0.036 + 0.964 * smoothstep(0.0, 0.28, t)) * (1.0 - 0.14*t);
    float x = q.x - p_lean * (0.92 - q.y);
    float side = clamp(x / rad, -1.0, 1.0);
    float angle = acos(side);
    float arc = sqrt(max(0.0, 1.0 - side*side));
    float slope = pitch / (6.283185 * rad * max(arc, 0.055));
    vec4 paper = vec4(0.0);
    for (int i = 0; i < 2; i++) {
      float face = float(i) * 2.0 - 1.0;
      float crossBand = fract(h / pitch + (p_phase - face * angle) / 6.283185 + 0.5) - 0.5;
      float local = crossBand * pitch;
      float along = h - local;
      float across = local / halfBand;
      float edge = (abs(local) - halfBand) / sqrt(1.0 + slope*slope);
      float notch = max(0.0, 1.0 - abs(across)) * halfBand * 0.64;
      float endCut = (along - p_drop + notch) / max(1.0, slope);
      float d = max(max(abs(x) - rad, edge), max(endCut, -h));
      vec3 base = mix(c1, c0, float(i));
      vec3 tone = mix(base, c1, 0.56 * (1.0 - arc));
      float trim = fillw((abs(across + 0.39) - 0.28) * halfBand, 0.035);
      tone = mix(tone, c2, trim);
      float cover = fillw(d, 0.1);
      paper.rgb = mix(paper.rgb, inked(tone, d * 3.6), cover);
      paper.a = max(paper.a, cover);
    }
    // A short folded tab joins the first turn to the knot even edge-on.
    float tab = max(abs(x) - max(0.022, 0.64 * PIXEL), max(-h, h - 0.14 * pitch));
    float join = fillw(tab, 0.045);
    paper.rgb = mix(paper.rgb, c0, join * (1.0 - paper.a));
    paper.a = max(paper.a, join);
    return vec4(paper.rgb, paper.a * keep);
  }`,
});

export const paperSuspension = defineShape({
  name: 'wind-paper-suspension',
  about: 'A taut braided string or its folded diamond paper fastener.',
  params: { top: 0.48, lean: 0, knot: 0, gauge: 0.015 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x - p_lean * (0.92 - uv.y);
    float y = uv.y - p_top;
    if (p_knot > 0.5) {
      float d = (abs(x) + abs(y)*0.83 - 0.082) * 0.73;
      vec3 tone = mix(c0, c1, step(x, -0.18*y));
      tone = mix(tone, c2, fillw(abs(y) - 0.014, 0.025));
      return vec4(inked(tone, d * 3.0), fillw(d, 0.1));
    }
    float d = max(abs(x) - max(p_gauge, PIXEL*0.56), max(uv.y - 0.92, -y));
    float thread = smoothstep(-0.4, 0.4, sin(128.0*y + 54.0*x));
    return vec4(mix(c0, c1, thread), fillw(d, 0.045));
  }`,
});
