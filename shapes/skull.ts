// Cartoon skull shape for comical defeat markers.
// Painted with c0 (cranium), c1 (jaw and lower-cheek cel shade) and c2 (soft outer rim halo in glowing themes),
// with crisp dark eye sockets, upturned nose cavity and bold jaw teeth dividers that read on dark and light backdrops.
import { defineShape } from '../core/define.ts';

/** A cartoonish skull with a round cranium, tucked jaw, two eye sockets, nose cavity and bold jaw line. */
export const skullMark = defineShape({
  name: 'skull-mark',
  about: 'A cartoonish skull silhouette with eye sockets, nose cavity, teeth dividers and two-tone shading.',
  params: { eyes: 1, jaw: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Cranium: slightly wider cartoon head centred above origin.
  vec2 hc = (uv - vec2(0.0, 0.16)) / vec2(0.56, 0.45);
  float dHead = (length(hc) - 1.0) * 0.45;

  // Jaw: rounded block tucked under the cheekbones, tall enough for crisp teeth.
  float jawW = max(0.17, 0.31 * p_jaw);
  vec2 jb = vec2(jawW - 0.08, 0.14);
  vec2 jq = abs(uv - vec2(0.0, -0.32)) - jb;
  float dJaw = length(max(jq, 0.0)) + min(max(jq.x, jq.y), 0.0) - 0.08;

  // Smooth cartoon union of head and jaw.
  float k = 0.075;
  float blend = clamp(0.5 + 0.5 * (dJaw - dHead) / k, 0.0, 1.0);
  float dBody = mix(dJaw, dHead, blend) - k * blend * (1.0 - blend);

  // Two symmetrical eye sockets; spacing widens slightly with eye size so the nose bridge stays clean in pixel art.
  float er = max(0.06, 0.132 * p_eyes);
  float eyeX = 0.195 + 0.025 * p_eyes;
  vec2 ep = vec2(abs(uv.x) - eyeX, uv.y - 0.11);
  float dEye = (length(ep / vec2(er, er * 1.06)) - 1.0) * er;

  // Small inverted-triangle nose cavity centred below the eyes.
  vec2 np = uv - vec2(0.0, -0.10);
  float dNose = max((abs(np.x) * 1.35 + np.y * 0.85 - 0.062) / 1.6, -np.y - 0.048);

  // Bold jaw line and three vertical tooth dividers, kept at least one art pixel wide.
  float lw = max(0.026, 0.56 * PIXEL);
  float dMouth = max(abs(uv.y + 0.29) - lw, abs(uv.x) - jawW * 0.80);
  float tx = min(abs(uv.x), abs(abs(uv.x) - jawW * 0.46));
  float dTeeth = max(tx - lw, max(uv.y + 0.28, -uv.y - 0.55));
  float dJawMark = min(dMouth, dTeeth);

  // Clean two-tone cel/soft shading: c0 cranium transitioning into c1 across the lower cheeks and jaw.
  float shadeBand = (1.0 - smoothstep(-0.24, 0.06, uv.y)) + smoothstep(0.32, 0.56, length(uv - vec2(-0.08, 0.24))) * 0.48;
  float shadeT = EDGE > 0.2 ? clamp(shadeBand, 0.0, 1.0) : step(0.46, shadeBand);
  vec3 bone = mix(c0, c1, shadeT);

  // Dark face sockets and grin lines so eyes, nose and teeth read crisply on dark, mid and light backdrops.
  float eyeFill = fillw(dEye, 0.24);
  float noseFill = fillw(dNose, 0.18);
  float jawFill = fillw(dJawMark, 0.18);
  float featMask = max(eyeFill, max(noseFill, jawFill));
  vec3 socketCol = mix(c1, INK, 0.88);
  vec3 face = mix(bone, socketCol, clamp(featMask, 0.0, 1.0));

  // Silhouette fill, ink outline and crisp outer rim glow (faded strictly to 0 well before the quad border).
  float bodyA = fill(dBody);
  float rimFade = 1.0 - smoothstep(0.74, 0.92, length(uv));
  float bloomA = EDGE * 0.36 * p_bloom * halo(max(dBody, 0.0), 0.13) * rimFade;
  float cover = max(bodyA, bloomA);
  vec3 outlined = inked(face, dBody);
  vec3 glowCol = mix(c0, c2, 0.45);
  vec3 finalCol = mix(glowCol, outlined, clamp(bodyA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(finalCol, cover);
}`,
});
