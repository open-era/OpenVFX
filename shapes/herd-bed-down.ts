import { defineShape } from '../core/define.ts';

// Front and rear joints follow separate clocks. Feet stay on the baseline as the knees travel.
export const foldingCow = defineShape({
  name: 'folding-cow',
  about: 'Piebald cow with bending hocks, folding forelegs and a nodding head.',
  params: { fore: 0, hind: 0, nod: 0, side: 1, patch: 0, flick: 0, height: 1, horn: 1 },
  glsl: `float oval(vec2 v, vec2 r) {
  return (length(v/r)-1.0)*min(r.x,r.y);
}
float bone(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/max(dot(v,v),0.0001),0.0,1.0))-r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*p_side,uv.y+0.76);
  float rump = 0.36+0.54*p_height*(1.0-p_hind);
  float chest = 0.36+0.54*p_height*(1.0-p_fore);
  float lean = (chest-rump)*0.87;
  vec2 body = q-vec2(-0.125,(rump+chest)*0.5);
  vec2 flank = vec2(body.x+body.y*lean,body.y-body.x*lean);
  float hide = length(max(abs(flank)-vec2(0.33,0.065),0.0))-0.303;
  float hip = oval(q-vec2(-0.49,rump),vec2(0.275,0.35));
  float brisket = oval(q-vec2(0.25,chest),vec2(0.273,0.323));
  hide = min(hide,min(hip,brisket));
  vec2 tailRoot = vec2(-0.68,rump+0.14);
  vec2 switchPt = vec2(-0.84+0.067*p_flick,max(0.155,rump-0.31));
  vec2 elbow = vec2(-0.815,rump-0.016);
  float tail = min(bone(q,tailRoot,elbow,0.027),bone(q,elbow,switchPt,0.024));
  tail = min(tail,oval(q-switchPt+vec2(0.0,0.045),vec2(0.053,0.098)));
  float legs = 1.0;
  float farLegs = 1.0;
  float toes = 1.0;
  for(int i=0;i<2;i++) {
    float off = float(i)*0.18;
    vec2 haunch = vec2(-0.52+off,rump-0.08);
    vec2 hock = vec2(-0.58+off-0.05*p_hind,mix(rump*0.4,0.116,p_hind));
    vec2 rearFoot = vec2(-0.55+off+0.35*p_hind,0.063);
    vec2 shoulder = vec2(0.32-off,chest-0.10);
    vec2 knee = vec2(0.33-off+0.19*p_fore,mix(chest*0.4,0.10,p_fore));
    vec2 hoof = vec2(0.31-off-0.18*p_fore,0.063);
    float rear = min(bone(q,haunch,hock,0.094),bone(q,hock,rearFoot,0.069));
    float front = min(bone(q,shoulder,knee,0.088),bone(q,knee,hoof,0.067));
    float shoe = min(oval(q-rearFoot-vec2(0.02,0.0),vec2(0.082,0.064)),oval(q-hoof-vec2(0.016,0.0),vec2(0.078,0.063)));
    toes = min(toes,shoe);
    float pair = min(min(rear,front),shoe);
    if(i==0) legs = pair;
    else farLegs = pair;
  }
  vec3 col = c1*0.52;
  col = mix(col,c0*0.87,fillw(legs,0.09));
  col = mix(col,c1*0.4,fillw(toes,0.075));
  float spots = min(oval(flank-vec2(-0.39+p_patch,0.24),vec2(0.22,0.30)),
                    oval(flank-vec2(-0.24+p_patch,0.16),vec2(0.17,0.16)));
  spots = min(spots,oval(flank-vec2(0.16-p_patch,-0.21),vec2(0.24,0.29)));
  spots = min(spots,oval(flank-vec2(0.39,0.34),vec2(0.155,0.14)));
  vec3 coat = mix(c0,c1,fillw(spots,0.24));
  coat *= 0.78+0.22*smoothstep(-0.32,-0.15,flank.y);
  coat = mix(coat,c2,0.43*fillw(oval(flank-vec2(-0.04,0.287),vec2(0.18,0.03)),0.04));
  col = mix(col,coat,fillw(hide,0.28));
  vec2 skull = vec2(0.536+0.028*p_nod,chest+0.204-0.155*p_nod);
  vec2 face = (q-skull)/1.18;
  face = vec2(face.x-0.19*p_nod*face.y,face.y+0.19*p_nod*face.x);
  vec2 f = vec2(abs(face.x),face.y);
  vec2 ear = f-vec2(0.223,0.105-0.034*p_nod);
  float ears = oval(vec2(ear.x,ear.y+0.36*ear.x),vec2(0.119,0.065));
  vec2 horn = (f-vec2(0.103,0.16))/p_horn;
  float tip = max(length(horn-vec2(0.008,0.14))-0.146,0.083-length(horn-vec2(-0.009,0.151)));
  float horns = max(tip,max(-horn.x,horn.y-0.145))*p_horn;
  col = mix(col,c1,fillw(ears,0.095));
  col = mix(col,c2,fillw(horns,0.08));
  float head = oval(face,vec2(0.222,0.265));
  float blaze = oval(face-vec2(0.008,0.156),vec2(0.069,0.194));
  vec3 mask = mix(c0,c2,fillw(blaze,0.09));
  float eyes = oval(f-vec2(0.118,0.022),vec2(0.035,0.043-0.029*p_nod));
  mask = mix(mask,c1*0.19,fillw(eyes,0.042));
  col = mix(col,mix(c1*0.5,mask,fillw(head+0.021,0.08)),fillw(head,0.17));
  vec2 nose = face-vec2(0.033,-0.162);
  float muzzle = oval(nose,vec2(0.197,0.115));
  float nostrils = oval(vec2(abs(nose.x)-0.084,nose.y-0.003),vec2(0.031,0.036));
  col = mix(col,mix(c2,c1*0.34,fillw(nostrils,0.035)),fillw(muzzle,0.09));
  float d = min(min(hide,tail),min(legs,farLegs));
  d = min(d,min(min(ears,horns),min(head,muzzle)));
  return vec4(inked(col,d*1.75),fillw(d,0.12));
}`,
});
