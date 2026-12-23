// A physical arrow or crossbow bolt pointing along +x: a straight thin shaft (c0), a sharp pointed arrowhead (c1),
// and swept fletching vanes at the nock (c2). Uses fillw() so the thin shaft stays crisp and solid in soft themes
// without glowing like an energy projectile.
import { defineShape } from '../core/define.ts';

export const arrowShaft = defineShape({
  name: 'arrow-shaft',
  about:
    'A thin straight arrow pointing along +x: shaft in c0, pointed head in c1 and swept tail fletching in c2. Rotate to follow a flight curve.',
  params: {
    /** Half-thickness of the shaft in uv units. */
    thickness: 0.064,
    /** Arrowhead width multiplier. */
    head: 1.1,
    /** Tail fletching size: 0 is a bare bolt, 1 is standard feathers, 1.6 is broad fletching. */
    fletching: 1,
    /** Subtle aerodynamic edge sheen on soft themes (0 for none). */
    sheen: 0.22,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}

// Smooth signed distance to an isosceles arrowhead pointing along +x from x = base to x = tip.
float triHead(vec2 p, float base, float tip, float halfW) {
  vec2 q = vec2(p.x, abs(p.y));
  vec2 a = vec2(tip, 0.0);
  vec2 b = vec2(base, halfW);
  vec2 c = vec2(base + 0.06, 0.0);
  float dEdge = segDist(q, a, b);
  float dBack = segDist(q, b, c);
  float d = min(dEdge, dBack);
  vec2 ab = b - a;
  float sideTop = (q.x - a.x) * ab.y - (q.y - a.y) * ab.x;
  vec2 bc = c - b;
  float sideBack = (q.x - b.x) * bc.y - (q.y - b.y) * bc.x;
  float inside = (sideTop <= 0.0 && sideBack <= 0.0) ? -1.0 : 1.0;
  return d * inside;
}

vec4 shape(vec2 uv) {
  // Keep shaft at least one art pixel wide in pixel themes so diagonal flight never breaks into gaps.
  float thick = max(p_thickness, PIXEL * 0.7);

  // Straight thin wooden/metal shaft from nock (-0.78) to arrowhead neck (+0.46).
  float dShaft = segDist(uv, vec2(-0.78, 0.0), vec2(0.46, 0.0)) - thick;

  // Sharp pointed arrowhead from +0.26 to +0.90.
  float headW = max(thick * 2.5, 0.19 * p_head);
  float dHead = triHead(uv, 0.26, 0.90, headW);

  // Swept tail fletching vanes (symmetric across y = 0).
  float f = clamp(p_fletching, 0.0, 2.0);
  float dFletch = 1e3;
  if (f > 0.02) {
    vec2 q = vec2(uv.x, abs(uv.y));
    float vaneH = (0.11 + 0.12 * f);
    float dVane = segDist(q, vec2(-0.80, vaneH), vec2(-0.34, thick * 0.5)) - max(thick * 0.72, PIXEL * 0.55);
    float dVane2 = segDist(q, vec2(-0.65, vaneH * 0.72), vec2(-0.42, thick * 0.5)) - max(thick * 0.65, PIXEL * 0.5);
    dFletch = min(dVane, dVane2);
  }

  float dAll = min(dShaft, min(dHead, dFletch));
  // fillw keeps this thin hard object solid and crisp in soft themes instead of blurring it out.
  float bodyA = fillw(dAll, 0.2);

  // Assign distinct material colours from theme roles: c1 pointed head, c0 shaft, c2 tail fletching.
  vec3 col = c0;
  col = mix(col, c1, 0.35 * smoothstep(thick, 0.0, abs(uv.y)));
  if (dFletch < dShaft && dFletch < dHead) col = mix(c2, c0, 0.25);
  if (dHead <= dShaft + 0.01) col = mix(c1, c0, (1.0 - smoothstep(0.28, 0.86, uv.x)) * 0.28);

  col = inked(col, dAll);

  // Subtle crisp slipstream sheen on soft themes only (never a glowing fireball aura).
  float sheenA = EDGE * p_sheen * halo(max(dAll, 0.0), 0.1);
  vec3 sheenCol = mix(c0, c1, 0.6);
  float a = bodyA + sheenA * (1.0 - bodyA);
  vec3 rgb = (col * bodyA + sheenCol * sheenA * (1.0 - bodyA)) / max(a, 1e-4);
  a *= 1.0 - smoothstep(0.91, 0.99, length(uv));
  return vec4(rgb, a);
}`,
});
