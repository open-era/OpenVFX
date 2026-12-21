import { defineShape } from '../core/define.ts';

// All passes share the same ground coordinates. The coat number is local to a texel:
// just behind the meniscus the wood already has the next coat, ahead it still has the last.
export const varnishedTray = defineShape({
  name: 'varnished-tray',
  about: 'Carved tray with open grips, a scalloped wet edge and a reflected casement coming into focus.',
  params: { layer: 0, coats: 3, phase: 0, grain: 1, seed: 0, slope: 0.32, shine: 1, calm: 0 },
  glsl: `float trayBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x / (1.0 - 0.055 * uv.y), uv.y);
  float bed = trayBox(p, vec2(0.694, 0.636), 0.129);
  float angle = p_seed * 6.28;
  float fibre = p.y + 0.032*sin(5.0*p.x + angle + 3.0*p.y) + 0.019*sin(9.0*p.y - 4.2*p.x);
  float rings = 0.5 + 0.5*sin(38.0*fibre + 2.8*sin(11.0*fibre + angle) + 0.9*sin(5.0*p.x));
  float streak = vnoise(vec2(p.x*4.0 + angle, fibre*53.0));
  float tooth = (0.55*rings + 0.45*streak - 0.5) * p_grain;
  float front = (fract(p_phase)*2.0 - 1.0)*0.93;
  float dx = p.x + 0.085*p.y + 0.027*tooth + 0.014*sin(10.0*p.y + angle) - front;
  float wet = 1.0 - smoothstep(-0.018, 0.018, dx);
  float finish = mix((floor(p_phase) + wet) / p_coats, p_phase / p_coats, p_calm);
  float sheen = finish * min(p_shine, 1.0) + max(p_shine-1.0, 0.0)*finish*(1.0-finish);
  float polish = max(0.0, p_shine-1.0)*finish*finish;
  if (p_layer < 0.5) {
    float rim = trayBox(p, vec2(0.789, 0.79), 0.19);
    vec2 grip = vec2(abs(p.x) - 0.823, p.y);
    float ear = trayBox(grip, vec2(0.128, 0.403), 0.109);
    float slot = trayBox(grip - vec2(0.022, 0.012), vec2(0.044, 0.267), 0.042);
    float d = max(min(rim, ear), -slot);
    float light = clamp(0.59 + p.y*0.37 - p.x*0.24, 0.0, 1.0);
    vec3 rail = mix(c1*0.36, c0, light);
    rail = mix(rail, c2, 0.85*fillw(abs(rim+0.051)-0.017, 0.1));
    rail = mix(rail, c2, 0.75*fillw(abs(slot-0.023)-0.014, 0.08));
    rail *= 0.57 + 0.43*smoothstep(-0.40, -0.30, p.y + 1.4*max(0.0, 0.78-abs(p.x)));
    rail *= 1.0 - 0.58*fillw(abs(bed-0.022)-0.025, 0.12);
    vec3 timber = mix(c0, c1, clamp(0.30 + 0.43*finish + 0.37*tooth, 0.0, 1.0));
    timber *= (0.86 - 0.43*finish + tooth*(0.38 - 0.25*finish)) * (0.72 + 0.28*smoothstep(0.0, 0.11, -bed));
    return vec4(inked(mix(rail, timber, fillw(bed, 0.16)), d), fillw(d, 0.2));
  }
  float inside = fillw(bed+0.008, 0.13);
  if (p_layer < 1.5) {
    // Shear the reflected window and distort its image along the grain until the pores fill.
    vec2 q = vec2(p.x - p_slope*p.y - 0.091 + 0.13*(p_seed-0.5), p.y + 0.17*p.x);
    q += vec2(0.064, 0.11)*tooth*(1.0-sheen);
    float flatPaint = 1.0 - step(0.2, EDGE);
    float clarity = mix(1.0, 0.46 + 0.54*sheen, flatPaint);
    vec2 panePos = vec2(min(abs(q.x), abs(abs(q.x)-0.246)), abs(q.y) - 0.289);
    float pane = trayBox(panePos, vec2(0.103, 0.254)*clarity, 0.014);
    float blur = 0.008 + 0.154*(1.0-sheen)*(1.0-sheen)*(1.0-flatPaint);
    float image = 1.0 - smoothstep(-blur, blur, pane);
    float strip = abs(q.x + 0.506);
    float beam = 1.0 - smoothstep(0.031, 0.051 + blur, strip);
    float mask = max(image, beam) * smoothstep(0.0, 0.33, finish);
    float sky = clamp(0.52 + q.y*0.93 + 0.23*q.x, 0.0, 1.0);
    vec3 glass = mix(c1, c0, sky);
    glass = mix(glass, c2, (0.14 + 0.46*sky)*sheen + polish);
    glass *= 0.47 + 0.62*sheen + 0.24*tooth*(1.0-sheen);
    float coverage = mix(mask * (0.19 + 0.79*sheen), step(0.4, mask), flatPaint);
    return vec4(glass, inside * coverage);
  }
  float line = abs(dx);
  float bead = fillw(line - 0.014, 0.072);
  float band = fillw(abs(dx+0.069)-0.044, 0.12);
  float drag = fillw(abs(dx + 0.143 + 0.04*tooth)-0.009, 0.045);
  float edge = max(bead, max(band, drag));
  vec3 pigment = mix(c0, c1, 0.45 + 0.45*sin(4.0*p.y + angle));
  return vec4(mix(pigment, c2, bead), inside*edge);
}`,
});
