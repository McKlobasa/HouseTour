// Light calculation. Usage: bake in.bin out.bin rays        Every spot of the house gathers light from windows, sky, lamps and all other surfaces.
#include "bvh.h"
#include <chrono>
#include <cstring>
struct Rd{std::vector<char>b;size_t o=0;template<class T>T*arr(size_t n){T*p=(T*)(b.data()+o);o+=n*sizeof(T);return p;}int i(){return *arr<int>(1);}float f(){return *arr<float>(1);}};
struct Smp{V p,n;int slot,chart,x,y,g;};struct Portal{V p,u,v,n;};struct Light{int type;V a,b;float r,pw;};
static inline float rnd(uint32_t&s){s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1.f/16777216);}
int main(int c,char**v){auto t0=std::chrono::steady_clock::now();auto say=[&](const char*m){printf("  %5.1f s  %s\n",std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count(),m);fflush(stdout);};
Rd R;FILE*f=fopen(v[1],"rb");fseek(f,0,SEEK_END);R.b.resize(ftell(f));rewind(f);if(fread(R.b.data(),1,R.b.size(),f)!=R.b.size())return 1;fclose(f);int rays=atoi(v[3]);
int nT=R.i(),W=R.i(),H=R.i(),nV=R.i(),nS=R.i(),nP=R.i(),nL=R.i(),nSet=R.i();
V*tp=R.arr<V>(nT*3);float*tuv=R.arr<float>(nT*6);int*ti=R.arr<int>(nT*3),*tm=R.arr<int>(nT);V*al=R.arr<V>(nT);int*fl=R.arr<int>(nT);
Smp*S=R.arr<Smp>(nS);Portal*P=R.arr<Portal>(nP);Light*Ls=R.arr<Light>(nL);
BVH B;{std::vector<V>q(tp,tp+nT*3);B.build(q);}say("scene ready");
int nE=W*H+nV;std::vector<char>valid(nE,0);std::vector<int>back(nS,0);
/* pieces of an option are only seen by their own option, so the house looks right without them */auto solidFor=[&](int g){return [fl,g](int t,float){int own=(fl[t]>>8)&127;return !(fl[t]&1)&&(!own||own==g)&&!(g&&((fl[t]>>(15+g))&1));};};
FILE*o=fopen(v[2],"wb");
const float PI=3.14159265f,DIM=.06f;
for(int st=0;st<nSet;st++){bool sun=R.i();V sd=norm(*R.arr<V>(1)),sc=*R.arr<V>(1),top=*R.arr<V>(1),hor=*R.arr<V>(1);float lamp=R.f();V lc=*R.arr<V>(1);
 auto sky=[&](V d){float k=std::pow(std::max(0.f,d.z),.5f);if(d.z<0)return hor*.35f;return hor*(1-k)+top*k;};
 std::vector<V>dir(nE),E(nE),sunE(nE),nxt(nE);
 auto at=[&](int t,float u,float w){float a=1-u-w;if(tm[t]==1)return E[W*H+ti[3*t]]*a+E[W*H+ti[3*t+1]]*u+E[W*H+ti[3*t+2]]*w;if(tm[t]==2)return tm[t]==2&&(fl[t]&4)?(sky(V(0,0,1))*PI*.8f+(sun?sc*std::max(0.f,sd.z):V())):V();
  float x=tuv[6*t]*a+tuv[6*t+2]*u+tuv[6*t+4]*w,y=tuv[6*t+1]*a+tuv[6*t+3]*u+tuv[6*t+5]*w;int X=std::min(W-1,std::max(0,(int)x)),Y=std::min(H-1,std::max(0,(int)y));return E[Y*W+X];};
 auto seen=[&](V a,V b,int g){auto solid=solidFor(g);V d=b-a;float l=std::sqrt(dot(d,d));Hit h;h.t=l-1e-3f;return !B.hit(a,d*(1/l),h,solid,true);};
 // lamps and sun
 par(nS/256+1,[&](int k){for(int i=k*256;i<std::min(nS,k*256+256);i++){Smp&s=S[i];auto solid=solidFor(s.g);uint32_t r=i*9781u+77u+st*13331u;rnd(r);V p=s.p+s.n*.0025f,e;
  if(lamp>0)for(int j=0;j<nL;j++){Light&L=Ls[j];V mid=L.type>=2?(L.a+L.b)*.5f:L.a;V q=mid-p;float d2=dot(q,q);if(L.type<2&&(dot(q,s.n)<-L.r||d2>81))continue;if(L.type==1&&q.z<0)continue;
   int N=L.type==0?24:L.type==1?4:48;if(L.type==3){/* strip on a wall: close by it needs many more samples to look even */V ab=L.b-L.a;float t=std::min(1.f,std::max(0.f,dot(p-L.a,ab)/dot(ab,ab)));V c=L.a+ab*t-p;float cd=std::sqrt(dot(c,c));if(cd>7)continue;N=cd<.12f?500:cd<.5f?160:cd<1.5f?40:14;}float sum=0;for(int a=0;a<N;a++){V lp;if(L.type>=2)lp=L.a+(L.b-L.a)*((a+rnd(r))/N);else{V g;do g=V(rnd(r)*2-1,rnd(r)*2-1,L.type==1?0:rnd(r)*2-1);while(dot(g,g)>1);lp=L.a+g*L.r;}
    V d=lp-p;float l2=std::max(4e-4f,dot(d,d)),l=std::sqrt(l2),co=dot(d,s.n)/l;if(co<=0)continue;float I=L.pw/(4*PI);if(L.type==1){float k=d.z/l;if(k<=0)continue;I=L.pw/PI*std::pow(k,2.2f);}else if(L.type==2){float k=d.z/l;if(k<=0)continue;I=L.pw/PI*k;}else if(L.type==3){int c=(int)std::lround(L.r),m=std::abs(c);float sg=c>0?1.f:-1.f,k=m==3?-d.z*sg/l:.5f+.5f*(d.z-(m==1?d.y:d.x)*sg)*.7071f/l;if(k<=0)continue;I=L.pw/PI*k;}
    if(I*co/l2<2e-5f)continue;if(seen(p,L.type==0?lp-d*((L.r*1.02f)/l):lp,s.g))sum+=I*co/l2;}
   e=e+lc*(sum/N*lamp);}
  dir[s.slot]=e;if(sun){float co=dot(sd,s.n);if(co>0){int ok=0;for(int a=0;a<4;a++){V d=norm(sd+V(rnd(r)-.5f,rnd(r)-.5f,rnd(r)-.5f)*.012f);Hit h;ok+=!B.hit(p,d,h,solid,true);}sunE[s.slot]=sc*(co*ok/4);}}
 }});say("lamps and sun");
 for(int i=0;i<nE;i++)E[i]=dir[i]+sunE[i];
 for(int pass=0;pass<4;pass++){bool last=pass==3;int N0=last?rays:28,M=last?24:6;
  par(nS/256+1,[&](int k){for(int i=k*256;i<std::min(nS,k*256+256);i++){Smp&s=S[i];auto solid=solidFor(s.g);bool part=s.chart>=0&&((s.x|s.y)&1);/* light from other surfaces changes slowly: every fourth spot, filled in below */if(part&&(!last||st))continue;uint32_t r=i*7919u+pass*104729u+st*7u+1;rnd(r);rnd(r);V p=s.p+s.n*.0025f,n=s.n;V t=std::fabs(n.x)>.7f?V(0,1,0):V(1,0,0),bx=norm(cross(n,t)),by=cross(n,bx);/* dark places need more samples to look even */float glow=E[s.slot].x+E[s.slot].y+E[s.slot].z;int N=last&&glow<DIM?N0*4:N0;V sum;int bk=0;float j0=rnd(r),j1=rnd(r);if(part){for(int a=0;a<24;a++){float u=(a+.5f)/24,w=std::fmod(a*.61803399f+j1,1.f),rr=std::sqrt(u),ph=2*PI*w;Hit h;if(B.hit(p,bx*(rr*std::cos(ph))+by*(rr*std::sin(ph))+n*std::sqrt(1-u),h,solid)&&tm[h.id]!=1&&dot(cross(tp[3*h.id+1]-tp[3*h.id],tp[3*h.id+2]-tp[3*h.id]),bx*(rr*std::cos(ph))+by*(rr*std::sin(ph))+n*std::sqrt(1-u))>0)bk++;}valid[s.slot]=bk<24*.22f;continue;}
   int q=(int)std::sqrt((float)N);for(int a=0;a<N;a++){float u=std::fmod((a+.5f)/N+j0,1.f),w=std::fmod(a*.61803399f+j1,1.f);float rr=std::sqrt(u),ph=2*PI*w;V d=bx*(rr*std::cos(ph))+by*(rr*std::sin(ph))+n*std::sqrt(std::max(1e-4f,1-u));
    Hit h;bool hh=B.hit(p,d,h,solid);bool thru=false;for(int g=0;g<nP&&!thru;g++){float dn=dot(d,P[g].n);if(dn<=1e-5f)continue;float tt=dot(P[g].p-p,P[g].n)/dn;if(tt<=0||tt>h.t)continue;V x=p+d*tt-P[g].p;float a1=dot(x,P[g].u)/dot(P[g].u,P[g].u),a2=dot(x,P[g].v)/dot(P[g].v,P[g].v);thru=a1>=0&&a1<=1&&a2>=0&&a2<=1;}
    if(hh){V ng=cross(tp[3*h.id+1]-tp[3*h.id],tp[3*h.id+2]-tp[3*h.id]);if(tm[h.id]!=1&&dot(ng,d)>0){bk++;continue;}if(thru)continue;sum=sum+al[h.id]*at(h.id,h.u,h.v);}else if(!thru)sum=sum+sky(d)*PI;}
   V e=sum*(1.f/N);if(last&&st==0){back[i]=bk;valid[s.slot]=bk<N*.22f;}
   for(int g=0;g<nP;g++){Portal&O=P[g];if(dot(p-O.p,O.n)>-1e-3f)continue;V m=O.p+(O.u+O.v)*.5f-p;float ar=std::sqrt(dot(O.u,O.u)*dot(O.v,O.v)),m2=dot(m,m);if(m2>400)continue;
    bool any=false;for(int z=0;z<4;z++){V cn=O.p+O.u*float(z&1)+O.v*float(z>>1)-p;any|=dot(cn,n)>0;}if(!any)continue;int K=m2<9?M:M/2+1;if(ar/m2<.01f)K=K/2+1;V es;int nx=std::max(1,(int)std::sqrt((float)K)),ny=(K+nx-1)/nx;
    for(int a=0;a<nx;a++)for(int b=0;b<ny;b++){V x=O.p+O.u*((a+rnd(r))/nx)+O.v*((b+rnd(r))/ny);V d=x-p;float l2=dot(d,d),l=std::sqrt(l2);d=d*(1/l);float co=dot(d,n);if(co<=0)continue;float g2=co*dot(d,O.n)/std::max(.0025f,l2)*ar;Hit h;if(B.hit(p,d,h,solid)){if(h.t<l-.02f)continue;es=es+al[h.id]*at(h.id,h.u,h.v)*(g2/PI);}else es=es+sky(d)*g2;}
    e=e+es*(1.f/(nx*ny));}
   nxt[s.slot]=e;}});
  // calm the grain between neighbours on the same surface
  std::vector<int>ow(W*H,-1);for(int i=0;i<nS;i++)if(S[i].slot<W*H)ow[S[i].slot]=i;auto done=[&](int j){return !((S[j].x|S[j].y)&1);};for(int it=0;it<(last?2:1);it++){int rad=last?4:2,sp=1;bool all=it>0;float sg=last?9.f:3.5f;std::vector<V>sm=nxt;(void)sp;par(H,[&](int y){for(int x=0;x<W;x++){int i=ow[y*W+x];if(i<0)continue;V a;float w=0;V me=nxt[y*W+x];float ml=(me.x+me.y+me.z)/3;bool own=all||done(i);for(int dy=-rad;dy<=rad;dy++)for(int dx=-rad;dx<=rad;dx++){int X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;int j=ow[Y*W+X];if(j<0||S[j].chart!=S[i].chart||!(all||done(j))||(last&&!valid[S[j].slot]))continue;V q=nxt[Y*W+X];float ql=(q.x+q.y+q.z)/3,df=(ql-ml)/((last&&!it?.7f:.3f)*ml+.004f);float g=std::exp(-(dx*dx+dy*dy)/sg-(own?df*df*.5f:0));a=a+q*g;w+=g;}if(w>0)sm[y*W+x]=a*(1/w);}});nxt=sm;}
  for(int i=0;i<nE;i++)E[i]=dir[i]+sunE[i]+nxt[i];if(last)for(int i=0;i<nE;i++)nxt[i]=nxt[i]+dir[i];say(last?"final gather":"bounce");}
 fwrite(nxt.data(),sizeof(V),nE,o);}
fwrite(valid.data(),1,nE,o);fclose(o);}
