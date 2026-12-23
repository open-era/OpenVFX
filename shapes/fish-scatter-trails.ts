import { defineShape } from '../core/index.ts';

// A slim darting fish in local coordinates, pointing along +x. The rear half bends
// about the steady head so the forked tail can kick as it swims.
export const dartFish = defineShape({
  name: 'dart-fish',
  about: 'A plump glowing dart fish with a forked tail, swept dorsal fin and bright flank stripe.',
  params: { bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The fish sits inside a generous margin so the quad's edge never cuts its tail or fins.
  vec2 q = uv * 1.45;
  q.y += p_bend * pow(max(0.0, 0.16 - q.x), 2.0) * 2.1;
  float x = q.x;
  float y = q.y;
  // Plump oval body from the tail root at -0.42 to a rounded snout at 0.77.
  float body = (length(vec2((x - 0.16) / 0.61, y / 0.30)) - 1.0) * 0.30;
  // Forked tail fan behind the root, with a V notch between the two lobes.
  float tailW = 0.08 + 0.50 * max(0.0, -x - 0.40);
  float tail = max(max(-x - 0.94, x + 0.40), abs(y) - tailW);
  tail = max(tail, -0.545 * x - 0.392 - abs(y));
  // Swept dorsal fin along the back.
  float fin = max(max(0.16 - y, y - 1.632 * x - 0.3885), y + 1.409 * x - 0.5405);
  float d = min(min(body, tail), fin);
  // Body shades from the back into a brighter belly, with a hot stripe along the flank.
  vec3 pigment = mix(c0, c1, (1.0 - smoothstep(-0.22, 0.12, y)));
  float stripe = abs(y - 0.02 - 0.08 * (x - 0.12)) - 0.055;
  pigment = mix(pigment, c2, fillw(max(stripe, -x - 0.34), 0.24));
  float ray = min(tail, fin);
  pigment = mix(pigment, mix(c0, c2, smoothstep(0.02, 0.34, abs(y))), fillw(ray, 0.16));
  // Round eye near the snout, kept at least one art pixel across in pixel themes.
  float eye = length(q - vec2(0.53, 0.07));
  float eyeR = max(0.078, 0.95 * PIXEL);
  pigment = mix(pigment, c2, fillw(eye - eyeR, 0.15));
  pigment = mix(pigment, c0 * 0.22, fillw(eye - eyeR * 0.52, 0.12));
  return vec4(inked(pigment, d), fillw(d, 0.2));
}`,
});
