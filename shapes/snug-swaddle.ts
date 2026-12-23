import { defineShape } from '../core/define.ts';

// Orthographic view of a padded roll and the three loose corners of a quilt.
export const swaddleFold = defineShape({
  name: 'swaddle-fold',
  about: 'Padded cotton with a bound edge, running stitches and gathered pleats.',
  params: { panel: 0, turn: 0, radius: 0.34, reach: 0.53, pleats: 3, hem: 0.052, phase: 0, cinch: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = p_radius * (1.0 - p_cinch);
  float v = uv.y;
  float x = uv.x;
  float f = p_turn;
  float d = 0.0;
  float edge = 0.0;
  float along = 0.0;
  float rim = 0.0;
  float angle = 3.141593 * f;
  float bend = sin(angle);
  float drift = 0.012 * sin(p_phase + 7.0 * v);
  if (p_panel < 0.5) {
    // Back of the blanket: a hood cupped round the upper end of the roll.
    float cap = v - clamp(v, -0.40, 0.42);
    d = (length(vec2(x / r, cap / 0.318)) - 1.0) * r;
    edge = -d;
    along = atan(cap + 0.0001, abs(x) + 0.0001) * r + v;
    rim = sqrt(max(0.0, 1.0 - x*x/(r*r)));
  } else if (p_panel < 1.5) {
    // The removable sleeper has a round crown and a narrower body.
    vec2 q = vec2(x / (r * 0.785), (v - 0.426) / 0.246);
    float head = (length(q) - 1.0) * 0.246;
    float body = (length(vec2(x / (r * 0.86), (v + 0.133) / 0.519)) - 1.0) * r;
    d = min(head, body);
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q,q))));
    float lightness = clamp(dot(n, vec3(-0.31,0.42,0.85)), 0.0, 1.0);
    vec3 skin = mix(c1, c0, 0.64 + 0.35 * lightness);
    vec2 eye = vec2(abs(q.x) - 0.382, q.y + 0.016);
    float lid = max(abs(eye.y + 0.054 - 2.3 * eye.x*eye.x) - 0.06, abs(eye.x) - 0.19);
    float cheek = length((eye - vec2(0.148,-0.24)) * vec2(0.68,1.0)) - 0.12;
    skin = mix(skin, c2, 0.72 * fillw(cheek * 0.245,0.055));
    vec3 thread = mix(c1 * 0.18, c2, 1.0 - smoothstep(0.14,0.44,max(c0.r,max(c0.g,c0.b))));
    skin = mix(skin, thread, fillw(min(lid, length(q + vec2(0.0,0.28)) - 0.081) * 0.36,0.026));
    float belly = sqrt(max(0.0, 1.0 - x*x/(r*r)));
    vec3 cloth = mix(c1,c2,0.25 + 0.52 * belly);
    return vec4(inked(mix(cloth, skin, fillw(head,0.27)), d*2.4),fillw(d,0.32));
  } else if (p_panel < 2.5) {
    // Pivot the foot corner forward. Its free edge climbs over the knees.
    float ax = x / r;
    float y0 = -0.734 - 0.141 * (1.0 - f);
    float y1 = -0.40 + 0.358 * f;
    float top = y1 - 0.116 * ax*ax + bend * 0.09;
    float bottom = y0 + 0.125 * ax*ax;
    edge = top - v;
    along = x;
    vec2 g = vec2(abs(x) - r, max(v-top,bottom-v)) + 0.086;
    d = length(max(g,vec2(0.0))) + min(max(g.x,g.y),0.0) - 0.086;
    rim = sqrt(max(0.0,1.0-ax*ax));
  } else {
    // The hem sweeps a semicircle in xz. In the second half the sheet
    // conforms to the roll; its arc length controls the stitch spacing.
    float side = p_panel < 3.5 ? -1.0 : 1.0;
    float h = side * x;
    float root = r - 0.014 + (drift - 0.052) * (1.0-f);
    float tip = root + mix(p_reach, 1.94*r, f) * cos(angle);
    float span = abs(tip-root);
    float s = clamp((h-root) * sign(tip-root) / max(span,0.16),0.0,1.0);
    float z = sqrt(max(0.0,1.0 - h*h/(r*r)));
    float arc = acos(clamp(h/r,-1.0,1.0)) * r;
    float roll = smoothstep(0.51,0.96,f);
    float wave = sin(s*3.141593);
    float shoulder = 0.452 - 0.052 * side + 0.045 * bend;
    float top = shoulder - s * (0.164 + 0.42*f) - 0.065*wave + 0.016*sin(p_phase+6.0*s)*(1.0-f);
    float bottom = -0.415 - 0.083 * wave + s * (0.245 - 0.37*f);
    float lo = min(root,tip) - 0.036;
    float hi = max(root,tip) + 0.036;
    float bulge = 0.025 * wave + 0.017 * bend;
    float rounding = min(0.118, 0.032 + 0.33*span);
    vec2 g = vec2(max(lo-h,h-hi) - bulge, max(v-top,bottom-v)) + rounding;
    d = length(max(g,vec2(0.0))) + min(max(g.x,g.y),0.0) - rounding;
    edge = (top - v) / sqrt(1.0 + pow(abs((0.164 + 0.42*f) / max(span,0.13)),2.0));
    along = mix(s * span,arc,roll);
    rim = mix(0.74 - 0.33*s + bend*0.23, z, roll);
  }
  float seam = p_hem;
  float fold = edge * p_pleats * 8.6 + 1.8 * sin(along * 4.6 + p_phase) + p_phase;
  float crease = pow(0.5 + 0.5*cos(fold), 4.0);
  float lightness = clamp(0.22 + 0.7*rim - 0.27*crease - 0.14*x,0.0,1.0);
  vec3 cotton = mix(c1,c0,lightness);
  float binding = fillw(edge - seam,0.048);
  cotton = mix(cotton, mix(c2,c0,0.23*(1.0-rim)), binding);
  float stitch = max(abs(edge - seam*1.51) - 0.006, abs(fract(17.0*along+0.15)*2.0-1.0)*0.029 - 0.017);
  cotton = mix(cotton,c2,fillw(stitch,0.018)*0.86);
  return vec4(inked(cotton,d*3.0),fillw(d,0.32));
}`,
});
