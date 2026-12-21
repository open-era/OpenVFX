import { defineShape } from '../core/define.ts';

// All three passes use the same cloth coordinates, including the notch at the fly.
export const towedBanner = defineShape({
  name: 'towed-sky-banner',
  about: 'A rolling fabric strip with a forked fly and a triangular towing harness.',
  params: { span: 3.65, lead: 1.25, height: 1.12, bow: 0.54, waves: 1.25, notch: 0.36,
    roll: 0.6, phase: 0, motion: 1, panel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float total = p_span + p_lead;
  float x = 0.5 * total - uv.x * (0.5 * total + 0.5);
  float y = uv.y * 2.1;
  float along = x - p_lead;
  float s = clamp(along / p_span, 0.0, 1.0);
  float h = 0.5 * p_height;
  float t = p_phase;
  float a = 6.2831853 * p_waves * s - t;
  // Both points of the split fly share the last fold; let its slope ease out.
  float endZone = max(p_notch / p_span, 0.06);
  float free = max(0.0, s - (1.0 - endZone)) / endZone;
  a -= 6.2831853 * p_waves * endZone * 0.47 * free * free;
  float lift = -0.12 + 0.07 * p_motion * sin(t);
  float amp = p_bow * (0.24 + 0.76 * p_motion);
  // Centreline in right, up, depth. A travelling twist turns each cross section
  // about the tow axis. Invert its vertical projection to find the woven row.
  vec3 spine = vec3(-x, lift - 0.15 * s, 0.0) + amp * s * vec3(0.0, sin(a), cos(a));
  float roll = p_roll * s * (0.32 + 0.68 * p_motion) * sin(a + 0.8);
  vec3 weft = vec3(0.0, cos(roll), sin(roll));
  float v = (y - spine.y) / (h * weft.y);
  float da = 6.2831853 * p_waves * (1.0 - 0.94 * free);
  float slope = h * v * p_roll * (0.32 + 0.68 * p_motion) * (sin(a + 0.8) + s * da * cos(a + 0.8));
  vec3 tangent = vec3(-p_span, -0.15 + amp * (sin(a) + s * da * cos(a)), amp * (cos(a) - s * da * sin(a)))
               + slope * vec3(0.0, -weft.z, weft.y);
  vec3 normal = normalize(cross(weft, tangent));
  float lightness = smoothstep(-0.5, 0.98, dot(normal, normalize(vec3(-0.68, 0.62, 0.55))));
  float tip = p_span - p_notch * (1.0 - abs(v)) - along;
  float edge = max((abs(v) - 1.0) * h * weft.y, max(-along, -tip));
  if (p_panel < 0.5) {
    float seam = smoothstep(0.56, 0.62, abs(v));
    vec3 dye = mix(c1, c0, 0.13 + 0.83 * lightness);
    dye = mix(dye, c1, seam * 0.68);
    return vec4(inked(dye, edge * 0.86), fillw(edge, 0.12));
  }
  if (p_panel < 1.5) {
    float hem = abs(abs(v) - 0.79) * h - 0.055 * p_height;
    float stripe = min(hem, abs(tip - 0.12) - 0.04);
    float badge = abs(s - 0.43) * 6.0 + abs(v) * 1.32;
    float diamond = min(abs(badge - 0.69) - 0.13, badge - 0.29) * h;
    float mark = max(edge + 0.024, min(stripe, diamond));
    vec3 thread = mix(c0, c1, 0.33 * lightness);
    return vec4(mix(thread, c2, 1.0 - smoothstep(0.27, 0.35, badge)), fillw(mark, 0.045));
  }
  // The two tensioned cords meet at the same hitch, not at the screen centre.
  vec2 q = vec2(x, y);
  vec2 top = vec2(p_lead, lift + h);
  vec2 bottom = vec2(p_lead, lift - h);
  float rope = min(length(q - top * clamp(dot(q, top) / dot(top, top), 0.0, 1.0)),
                   length(q - bottom * clamp(dot(q, bottom) / dot(bottom, bottom), 0.0, 1.0))) - max(0.041, PIXEL * 1.3);
  float spar = max(abs(along) - 0.065, abs(y - lift) - h - 0.035);
  float knot = min(length(q), min(length(q - top), length(q - bottom))) - 0.098;
  vec3 cord = mix(c1, c0, smoothstep(-0.11, -0.02, along));
  return vec4(mix(cord, c2, 1.0 - smoothstep(-0.01, 0.01, knot)), fillw(min(knot, min(spar, rope)), 0.023));
}`,
});
