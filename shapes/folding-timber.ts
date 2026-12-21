import { defineShape } from '../core/define.ts';

// Orthographic rays in the rotating frame's coordinate system. Nearest entry wins,
// including when the far rail crosses the sill and we see the reverse face.
export const foldingTimber = defineShape({
  name: 'folding-timber',
  about: 'Four hinged rectangular timbers with planed edges, through pegs and grain following each board.',
  params: { span: 1.2, length: 1.8, stock: 0.24, pitch: 0, yaw: 0.3, eye: 0.4, grain: 4, knot: 0.3, reach: 2.2 },
  glsl: `vec4 shape(vec2 uv) {
  float cy = cos(p_yaw), sy = sin(p_yaw);
  float ce = cos(p_eye), se = sin(p_eye);
  float ca = cos(p_pitch), sa = sin(p_pitch);
  vec3 across = vec3(cy, sy*sa, sy*ca);
  vec3 up = vec3(sy*se, ce*ca-cy*se*sa, -ce*sa-cy*se*ca);
  vec3 ray = cross(across,up);
  vec3 pt = p_reach*(uv.x*across+uv.y*up);
  vec3 inv = mix(vec3(-1.0),vec3(1.0),step(vec3(0.0),ray))/max(abs(ray),vec3(0.0001));
  float h = p_stock*0.5;
  float best = -100.0;
  float edge = 100.0;
  vec3 local = vec3(0.0);
  vec3 normal = vec3(0.0);
  float piece = 0.0;
  for (int i=0; i<4; i++) {
    bool rail = i<2;
    float side = mod(float(i),2.0)*2.0-1.0;
    vec3 centre = rail ? vec3(0.0,float(i)*p_length,0.0) : vec3(side*p_span,0.5*p_length,0.0);
    vec3 box = rail ? vec3(p_span+h,h,h*0.78) : vec3(h,0.5*p_length-h,h*0.76);
    vec3 v = pt-centre;
    vec3 nearT = -v*inv + box*abs(inv);
    vec3 farT = -v*inv - box*abs(inv);
    float front = min(min(nearT.x,nearT.y),nearT.z);
    float back = max(max(farT.x,farT.y),farT.z);
    // The three face diagonals of the projected box bound its hexagonal silhouette.
    vec3 dist = (abs(cross(v,ray))-box.yzx*abs(ray.zxy)-box.zxy*abs(ray.yzx))/max(sqrt(max(vec3(0.0),1.0-ray*ray)),vec3(0.001));
    float outside = max(max(dist.x,dist.y),dist.z);
    edge = min(edge,outside);
    if ((front>=back && front>best) || (best < -50.0 && outside<=edge)) {
      best = front>=back ? front : -100.0;
      vec3 hit = (v+front*ray)/box;
      vec3 face = step(nearT,vec3(front+0.0001));
      normal = rail ? face : face.yxz;
      local = rail ? hit : hit.yxz;
      piece = float(i);
    }
  }
  float along = clamp(local.x,-1.0,1.0);
  float crosscut = normal.z>0.5 ? local.y : local.z;
  float bend = along-(p_knot+0.26*sin(piece*4.0+PLAY*6.0));
  float oval = length(vec2(7.5*bend,crosscut-0.15));
  float fibre = crosscut+0.07*sin(7.0*along+piece*3.0+PLAY*5.0)+0.3*exp(-oval*oval*2.0);
  float lines = sin(fibre*p_grain*3.14+1.6*sin(fibre*5.2+piece));
  float pores = smoothstep(0.39,0.88,lines)*(0.55+0.45*smoothstep(0.0,0.55,abs(sin(4.5*along+piece))));
  float bevel = smoothstep(0.68,0.92,abs(crosscut));
  vec3 wood = mix(c0,c1,0.05+0.30*pores+0.48*(1.0-smoothstep(0.14,0.43,oval)));
  wood *= 1.0-0.17*pores;
  wood = mix(wood,c2,0.42*bevel+0.12*smoothstep(0.35,0.9,crosscut));
  if (normal.z<0.5) wood = mix(wood,c1,0.47)*0.74;
  if (normal.x>0.5) wood = mix(c0,c1,0.45+0.22*sin(length(local.yz)*17.0))*0.69;
  if (piece<1.5 && normal.z>0.5) {
    float peg = length(vec2((abs(along)*(p_span+h)-p_span)/h,local.y));
    wood = mix(wood,c1*0.48,1.0-smoothstep(0.29,0.35,peg));
    wood = mix(wood,c2,1.0-smoothstep(0.17,0.23,peg));
  }
  float d = edge/p_reach;
  return vec4(inked(wood,4.0*d),fillw(d,0.09));
}`,
});
