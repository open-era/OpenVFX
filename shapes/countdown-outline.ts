// Hollow letter outlines for a countdown: digits 0-9 and the letters G, O and ! drawn as traced boundaries of
// rounded strokes. Each glyph is a union of capsules and arcs; its outline is a double-colour line (c0 main line,
// c1 outer casing that soft themes light as a glow, c2 hot core at the tracing front and pulse crest).
import { defineShape } from '../core/define.ts';

export const countdownOutline = defineShape({
  name: 'countdown-outline',
  about:
    'A hollow stroked outline of one countdown glyph (0-9, G, O or !): c0 main line, c1 outer casing and soft ' +
    'glow, c2 hot tracing front and pulse crest. `trace` sweeps the outline on clockwise from the top, `pulse` swells it.',
  params: { glyph: 0, trace: 1, width: 0.034, pulse: 0, glow: 0.8, solid: 0 },
  glsl: `
float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float arcD(vec2 p, vec2 c, float r, float a0, float sweep) {
  vec2 v = p - c;
  float len = length(v);
  float ang = atan(v.y, v.x);
  float sgn = sweep >= 0.0 ? 1.0 : -1.0;
  float a = mod(sgn * (ang - a0), 6.2831853);
  float span = abs(sweep);
  if (a > span) {
    float a1 = a0 + sweep;
    vec2 e0 = c + r * vec2(cos(a0), sin(a0));
    vec2 e1 = c + r * vec2(cos(a1), sin(a1));
    return min(length(p - e0), length(p - e1));
  }
  return abs(len - r);
}

float circleD(vec2 p, vec2 c, float r) {
  return abs(length(p - c) - r);
}

float roundBoxD(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

// Distance to the stroke centreline of one glyph, in glyph coordinates of the -1..1 quad.
float pathD(vec2 q, float n) {
  if (n < 0.5) {
    // 0: rounded loop
    return abs(roundBoxD(q, vec2(0.40, 0.68), 0.38));
  }
  if (n < 1.5) {
    // 1: flag, stem and foot
    float d = segD(q, vec2(-0.16, 0.40), vec2(0.0, 0.68));
    d = min(d, segD(q, vec2(0.0, 0.68), vec2(0.0, -0.68)));
    return min(d, segD(q, vec2(-0.22, -0.68), vec2(0.22, -0.68)));
  }
  if (n < 2.5) {
    // 2: top hook, diagonal and foot
    float d = arcD(q, vec2(0.0, 0.33), 0.35, 3.0, -4.0);
    vec2 arcEnd = vec2(0.0, 0.33) + 0.35 * vec2(cos(-1.0), sin(-1.0));
    d = min(d, segD(q, arcEnd, vec2(-0.38, -0.68)));
    return min(d, segD(q, vec2(-0.38, -0.68), vec2(0.42, -0.68)));
  }
  if (n < 3.5) {
    // 3: two stacked hooks meeting at the right waist
    float d = arcD(q, vec2(0.0, 0.33), 0.35, 3.141593, -4.3726);
    return min(d, arcD(q, vec2(0.0, -0.33), 0.35, 1.2312, -4.3726));
  }
  if (n < 4.5) {
    // 4: diagonal, crossbar and stem
    float d = segD(q, vec2(0.22, 0.68), vec2(-0.42, -0.18));
    d = min(d, segD(q, vec2(-0.42, -0.18), vec2(0.42, -0.18)));
    return min(d, segD(q, vec2(0.22, 0.68), vec2(0.22, -0.68)));
  }
  if (n < 5.5) {
    // 5: top bar, left stem and round bowl
    float d = segD(q, vec2(0.40, 0.68), vec2(-0.36, 0.68));
    d = min(d, segD(q, vec2(-0.36, 0.68), vec2(-0.36, 0.12)));
    return min(d, arcD(q, vec2(0.0, -0.12), 0.44, 2.6, -5.1));
  }
  if (n < 6.5) {
    // 6: bowl and curved top stroke
    float d = circleD(q, vec2(0.0, -0.26), 0.42);
    return min(d, arcD(q, vec2(0.234, 0.054), 0.628, 1.4976, 1.765));
  }
  if (n < 7.5) {
    // 7: top bar and diagonal
    float d = segD(q, vec2(-0.40, 0.68), vec2(0.40, 0.68));
    return min(d, segD(q, vec2(0.40, 0.68), vec2(-0.10, -0.68)));
  }
  if (n < 8.5) {
    // 8: two stacked loops
    float d = circleD(q, vec2(0.0, 0.32), 0.36);
    return min(d, circleD(q, vec2(0.0, -0.30), 0.38));
  }
  if (n < 9.5) {
    // 9: bowl and curved lower stroke
    float d = circleD(q, vec2(0.0, 0.26), 0.42);
    return min(d, arcD(q, vec2(-0.234, -0.054), 0.628, -1.644, 1.765));
  }
  if (n < 10.5) {
    // G: open ring with an inward bar
    float d = arcD(q, vec2(0.0, 0.0), 0.58, 0.66, 5.45);
    d = min(d, segD(q, vec2(0.571, -0.100), vec2(0.12, -0.100)));
    return min(d, segD(q, vec2(0.12, -0.100), vec2(0.12, 0.16)));
  }
  if (n < 11.5) {
    // O: tall rounded loop
    return abs(roundBoxD(q, vec2(0.42, 0.68), 0.42));
  }
  // !: tapered-looking stroke and dot
  float d = segD(q, vec2(0.0, 0.68), vec2(0.0, 0.12));
  return min(d, length(q - vec2(0.0, -0.48)));
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float tr = clamp(p_trace, 0.0, 1.0);
  if (tr <= 0.001) return vec4(0.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float w = max(p_width, 0.001) * (1.0 + 1.1 * pulse);
  float lineW = max(w, 0.5 * PIXEL);
  float wCase = max(w * 1.85, lineW + 1.0 * PIXEL);

  // Letter body: a tube of radius 0.085 around the stroke centreline; its boundary is the letter outline.
  float gd = pathD(uv, floor(p_glyph + 0.5)) - 0.085;

  // Clockwise tracing sweep from the top around the glyph centre.
  float ang = atan(uv.y, uv.x);
  float prog = mod(1.5707963 - ang, 6.2831853) / 6.2831853;
  float vis = tr >= 0.999 ? 1.0 : 1.0 - smoothstep(tr - 0.045, tr + 0.003, prog);
  float dp = abs(prog - tr);
  dp = min(dp, 1.0 - dp);
  float tip = tr >= 0.999 ? 0.0 : exp(-dp * dp * 480.0);

  // Two-tone line: c0 main line inside, c1 outer casing around it.
  float aCase = stroke(gd, wCase);
  float aLine = stroke(gd, w);
  float ratio = clamp(aLine / max(aCase, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, ratio);
  col = mix(col, c2, clamp(0.9 * tip + 0.35 * pulse * ratio, 0.0, 1.0));

  // Soft themes add a pulsing glow outside the line; flat themes keep the solid casing only.
  float haloR = w * 2.2 + 0.045 + 0.025 * pulse;
  float aHalo = (1.0 - S) * EDGE * clamp(p_glow, 0.0, 1.0) * (0.45 + 0.55 * pulse)
    * halo(max(abs(gd) - w, 0.0), haloR);
  vec3 haloCol = mix(c1, c0, 0.25);
  float a = max(aCase, aHalo);
  col = mix(haloCol, col, clamp(aCase / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a * vis);
}
`,
});
