import { defineShape } from '../core/define.ts';

// Orthographic view of a sheet curled around its local x axis. Project the
// cross section first, then find the nearest strip under each viewing ray.
export const doughFold = defineShape({
  name: 'dough-fold',
  about: 'A soft round of dough with a rolling bend, raised lip and flour dimples.',
  params: { turn: 0, bend: 0, pitch: 0.75, seed: 0, stretch: 1, edge: 0, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float c = cos(p_turn), s = sin(p_turn);
  float slope = sqrt(1.0 - p_pitch*p_pitch) / p_pitch;
  vec2 projected = vec2(uv.x, uv.y / p_pitch) * 1.45;
  vec2 q = vec2(c*projected.x + s*projected.y, c*projected.y - s*projected.x);
  q.y -= 0.29 * smoothstep(1.65, 3.14, p_bend);
  vec2 lift = vec2(s, c) * slope;
  float ridge = 0.037*sin(4.0*q.x+p_seed) + 0.018*cos(7.0*q.x+p_seed);
  q.y -= ridge;
  vec2 dough = vec2(q.x / p_stretch, min(0.0, q.y));
  float distanceToSheet = max(length(dough)-1.0, q.y);
  float front = -1.0;
  float angle = 0.0;
  vec2 section = vec2(0.0);
  // Tangents rotate quickly through the knuckle and lag near the loose lip.
  for (int i = 0; i < 8; i++) {
    float t = (float(i)+0.5)*0.135;
    float a = p_bend * (smoothstep(-0.08, 0.30, t) - 0.12*t*t*sin(p_bend));
    vec2 nextPoint = section + vec2(cos(a),sin(a))*0.135;
    float start = section.x + lift.y*section.y;
    float dy = nextPoint.x + lift.y*nextPoint.y - start;
    float f = clamp((q.y-start) * dy / max(0.000001, dy*dy), 0.0, 1.0);
    float height = mix(section.y, nextPoint.y, f);
    vec2 material = vec2((q.x-lift.x*height)/p_stretch, (float(i)+f)*0.135);
    float gap = abs(q.y-start-f*dy);
    float d = max(length(material)-1.0, gap-0.014);
    if ((d <= 0.0 && height >= front) || (distanceToSheet > 0.0 && d < distanceToSheet)) {
      dough = material;
      front = height;
      angle = a;
    }
    distanceToSheet = min(distanceToSheet,d);
    section = nextPoint;
  }
  float radial = length(dough);
  float rim = radial + 0.026*sin(11.0*dough.x+4.0*dough.y+p_seed)*sin(8.0*dough.y+p_seed);
  float crease = exp(-16.0*abs(dough.y-0.13))*smoothstep(0.1,2.0,p_bend);
  vec3 normal = vec3(s*sin(angle),-c*sin(angle),cos(angle));
  vec3 facing = normal * sign(dot(normal,vec3(0.0,-slope,1.0)));
  float key = dot(facing,normalize(vec3(-0.42,0.54,0.78)));
  float lip = smoothstep(0.78,0.92,rim);
  float underside = smoothstep(1.0,2.5,angle);
  vec2 cell = dough * 6.4 + p_seed;
  vec2 bubble = fract(cell)-0.5;
  float rnd = hash21(floor(cell));
  bubble += (vec2(rnd,fract(19.0*rnd))-0.5)*0.48;
  float pits = (1.0-smoothstep(0.08,0.17,length(bubble)))*smoothstep(0.45,0.87,rnd);
  float flour = vnoise(dough*4.8 + p_seed);
  vec3 tint = mix(c0,c2,0.24+0.32*underside+0.16*flour);
  tint = mix(tint,c1,0.15+0.53*lip+0.19*crease);
  tint *= (0.82 + 0.21*key + 0.08*flour - 0.36*pits*p_grain - 0.15*crease);
  tint += c2 * (0.28*exp(-350.0*(rim-0.886)*(rim-0.886)) + 0.13*pits);
  if (p_edge > 0.5) tint = mix(c0,c1,0.7) * (0.63+0.17*flour);
  float dist = (distanceToSheet-0.024)/1.45;
  return vec4(inked(tint,dist*2.4),fillw(dist,0.15));
}`,
});
