import { defineShape } from '../core/define.ts';

// A horizontal section is a rosette of round lobes. Project the near half of
// that rosette, keeping the deepest visible intersection towards the viewer.
export const barrelRibs = defineShape({
  name: 'barrel-ribs',
  about: 'Fluted barrel cactus with a rising hydration front and radial spine fans.',
  params: { ribs: 7, swell: 0.4, front: 0.5, phase: 0, needles: 0.13, thorns: 0 },
  glsl: `
float cactusRay(vec2 q, vec2 v, float w) {
  float t = clamp(dot(q,v) / max(dot(v,v), 0.00001), 0.0, 1.0);
  return length(q-t*v) - w*(1.0-0.94*t);
}
float section(float y) {
  float h = (y-0.016)/0.823;
  float belly = sqrt(max(0.0, 1.0-pow(abs(h), 3.15)));
  float wet = smoothstep(-0.43,0.43,p_front-y);
  return belly*(0.405+p_swell*wet)*(1.0+0.075*h);
}
vec4 shape(vec2 uv) {
  float r = section(uv.y);
  float edgeD = 2.0;
  float frontZ = -2.0;
  float thornD = 2.0;
  float padD = 2.0;
  vec3 col = c1;
  for (int i=0; i<8; ++i) {
    float f = float(i);
    if (f < p_ribs) {
      float a = 3.14159*(f/(p_ribs-1.0)-0.5)+p_phase;
      vec2 radial = vec2(sin(a),cos(a));
      float lobe = 1.86/(p_ribs+1.0);
      float dx = uv.x-r*radial.x*(1.0-lobe);
      float w = max(0.0001,r*lobe);
      float dz = sqrt(max(0.0,w*w-dx*dx));
      float z = r*radial.y*(1.0-lobe)+dz;
      float d = max(abs(dx)-w,abs(uv.y-0.016)-0.823);
      edgeD = min(edgeD,d);
      if (z > frontZ && d < 0.002) {
        frontZ = z;
        vec3 n = normalize(vec3(dx/w,0.86*uv.y,dz/w+0.001));
        float diffuse = dot(n,vec3(-0.52,0.55,0.65));
        float light = clamp(0.14+0.73*diffuse+0.22*radial.y,0.0,1.0);
        float band = exp(-19.0*pow(abs(uv.y-p_front),2.0));
        col = mix(c1,c0,smoothstep(0.04,0.78,light));
        col = mix(col,c2,0.47*smoothstep(0.74,1.0,light)+0.42*band);
        col *= 0.61+0.39*smoothstep(-0.83,0.22,uv.y);
      }
      if (p_thorns > 0.5) {
        float j = clamp(floor((uv.y+0.60)*3.0+0.5+0.24*mod(f,2.0)),0.0,4.0);
        float y = (j-0.24*mod(f,2.0))/3.0-0.60;
        float crest = radial.x*(1.0-lobe*max(0.0,radial.y));
        vec2 q = uv-vec2(section(y)*crest,y);
        float side = radial.x;
        float len = p_needles*(0.94+0.13*sin(9.7*j+1.8*f))*(1.0-0.22*side*side);
        float b = 0.022+0.03*len;
        padD = min(padD,length(q)-0.043);
        thornD = min(thornD,cactusRay(q,len*vec2(side,-0.54+0.38*y),b));
        thornD = min(thornD,cactusRay(q,len*vec2(0.58*side-0.59,0.74+0.28*y),b));
        thornD = min(thornD,cactusRay(q,len*vec2(0.58*side+0.59,0.6+0.28*y),b));
      }
    }
  }
  if (p_thorns > 0.5) {
    return vec4(mix(c0,c2,fillw(padD,0.04)),fillw(min(padD,thornD),0.055));
  }
  return vec4(inked(col,edgeD*1.6),fillw(edgeD,0.13));
}`,
});
