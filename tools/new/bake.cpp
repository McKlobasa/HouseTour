// Light calculation. Usage: bake in.bin out.bin rays memory.bin
// Every spot of the house gathers light from windows, sky, lamps and all other surfaces, for day and evening in one go.
// The result of every spot is kept in memory.bin. Next time only the spots that a change can reach are calculated again:
//   lamps and sun: spots whose rays towards a lamp or the sun meet a new, moved or removed piece
//   other light:   a quick rough round over the whole house shows where the light differs from last time, and only there the fine round runs
#include "bvh.h"
#include <chrono>
#include <cstring>
#include <unordered_map>
#include <unordered_set>
#include <array>
#include <string>
typedef uint64_t u64;
struct Rd{std::vector<char>b;size_t o=0;template<class T>T*arr(size_t n){T*p=(T*)(b.data()+o);o+=n*sizeof(T);return p;}int i(){return *arr<int>(1);}float f(){return *arr<float>(1);}};
struct Smp{V p,n;int slot,chart,x,y,g;};struct Portal{V p,u,v,n;};struct Light{int type;V a,b;float r,pw;};struct Set{int sun;V from,sunCol,top,hor;float lamp;V col;};
struct Two{V a,b;Two operator+(const Two&o)const{return{a+o.a,b+o.b};}Two operator*(float s)const{return{a*s,b*s};}Two operator*(V c)const{return{a*c,b*c};}};
struct Memo{u64 key;V lamp,sun;Two rough,fine;int valid;};struct MTri{u64 shape,all;V p[3];int sig,glow;};
static inline float rnd(uint32_t&s){s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1.f/16777216);}
static inline u64 mixh(u64 h,u64 v){h^=v+0x9e3779b97f4a7c15ull+(h<<6)+(h>>2);h*=0xff51afd7ed558ccdull;return h^(h>>32);}
static u64 hashV(u64 h,V v,float s){for(int k=0;k<3;k++)h=mixh(h,(u64)(int64_t)std::llround(v[k]*s));return h;}
static bool slurp(const char*n,std::vector<char>&b){FILE*f=fopen(n,"rb");if(!f)return false;fseek(f,0,SEEK_END);b.resize(ftell(f));rewind(f);bool ok=fread(b.data(),1,b.size(),f)==b.size();fclose(f);return ok;}
int main(int c,char**v){
auto t0=std::chrono::steady_clock::now();auto say=[&](const char*m){printf("  %5.1f s  %s\n",std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count(),m);fflush(stdout);};
Rd R;if(!slurp(v[1],R.b))return 1;const int rays=atoi(v[3]);
int nT=R.i(),W=R.i(),H=R.i(),nV=R.i(),nS=R.i(),nP=R.i(),nL=R.i();R.i();
V*tp=R.arr<V>(nT*3);float*tuv=R.arr<float>(nT*6);int*ti=R.arr<int>(nT*3),*tm=R.arr<int>(nT);V*al=R.arr<V>(nT);int*fl=R.arr<int>(nT);
Smp*S=R.arr<Smp>(nS);Portal*P=R.arr<Portal>(nP);Light*Ls=R.arr<Light>(nL);Set*st=R.arr<Set>(2);int*tsig=R.arr<int>(nT),*tnot=R.arr<int>(nT),*ssig=R.arr<int>(nS);/* options by name, since their numbers can move */
BVH B;B.build(std::vector<V>(tp,tp+nT*3));say("scene ready");
const int nE=W*H+nV;const float PI=3.14159265f,DIM=.06f;
/* pieces of an option are only seen by their own option, so the house looks right without them */
auto solidFor=[&](int g){return [fl,g](int t,float){int own=(fl[t]>>8)&127;return !(fl[t]&1)&&(!own||own==g)&&!(g&&((fl[t]>>(15+g))&1));};};
std::vector<char>between(nS);for(int i=0;i<nS;i++){between[i]=S[i].g>>16;S[i].g&=65535;}auto partOf=[&](const Smp&s){return between[&s-S];};/* light from other surfaces changes slowly: every fourth spot, filled in below */

// ---- what is different from last time
std::vector<u64>key(nS);par(nS/4096+1,[&](int k){for(int i=k*4096;i<std::min(nS,(k+1)*4096);i++)key[i]=mixh(hashV(hashV(partOf(S[i])?3:S[i].chart<0?2:1,S[i].p,2e4f),S[i].n,1e3f),(uint32_t)ssig[i]);});
u64 setup=rays;for(size_t i=0;i<sizeof(Set)*2/4;i++)setup=mixh(setup,((uint32_t*)st)[i]);for(size_t i=0;i<sizeof(Portal)*nP/4;i++)setup=mixh(setup,(u64)std::llround(((float*)P)[i]*1e4f));setup=mixh(setup,sizeof(Memo));
std::vector<MTri>tri(nT);par(nT/4096+1,[&](int k){for(int i=k*4096;i<std::min(nT,(k+1)*4096);i++){MTri&q=tri[i];q.shape=mixh(mixh((uint32_t)tsig[i],(uint32_t)tnot[i]),fl[i]&1);for(int j=0;j<3;j++){q.p[j]=tp[3*i+j];q.shape=hashV(q.shape,q.p[j],2e4f);}q.all=hashV(mixh(q.shape,tm[i]),al[i],1e5f);q.sig=tsig[i];q.glow=fl[i]&1;}});
std::vector<char>mb;Memo*M=nullptr;size_t nM=0;std::vector<Light>gone,fresh;std::vector<MTri>moved,tinted;/* pieces that came or went; pieces that differ in any way */
if(slurp(v[4],mb)&&mb.size()>32){u64*h=(u64*)mb.data();if(h[0]==setup){nM=h[1];size_t oT=h[2],oL=h[3];if(mb.size()==32+nM*sizeof(Memo)+oT*sizeof(MTri)+oL*sizeof(Light)){M=(Memo*)(mb.data()+32);MTri*ot=(MTri*)(M+nM);Light*ol=(Light*)(ot+oT);
 std::unordered_map<u64,int>a,b;a.reserve(nT*2);b.reserve(nT*2);for(size_t i=0;i<oT;i++){a[ot[i].shape]++;b[ot[i].all]++;}for(auto&q:tri){if(--a[q.shape]<0)moved.push_back(q);if(--b[q.all]<0)tinted.push_back(q);}for(size_t i=0;i<oT;i++){auto x=a.find(ot[i].shape);if(x->second>0){x->second--;moved.push_back(ot[i]);}auto y=b.find(ot[i].all);if(y->second>0){y->second--;tinted.push_back(ot[i]);}}
 auto same=[](const Light&x,const Light&y){return !std::memcmp(&x,&y,sizeof x);};for(int i=0;i<nL;i++){bool f=false;for(size_t j=0;j<oL;j++)f|=same(Ls[i],ol[j]);if(!f)fresh.push_back(Ls[i]);}for(size_t j=0;j<oL;j++){bool f=false;for(int i=0;i<nL;i++)f|=same(Ls[i],ol[j]);if(!f)gone.push_back(ol[j]);}
}}}
std::vector<int>old(nS,-1);if(M){size_t cap=1;while(cap<nM*2)cap*=2;std::vector<int>tab(cap,-1);for(size_t i=0;i<nM;i++){size_t k=M[i].key&(cap-1);while(tab[k]>=0)k=(k+1)&(cap-1);tab[k]=i;}par(nS/4096+1,[&](int q){for(int i=q*4096;i<std::min(nS,(q+1)*4096);i++){size_t k=key[i]&(cap-1);while(tab[k]>=0&&M[tab[k]].key!=key[i])k=(k+1)&(cap-1);old[i]=tab[k];}});}
BVH D;V dlo(1e9,1e9,1e9),dhi(-1e9,-1e9,-1e9);{std::vector<V>q;for(auto&t:moved)for(V p:t.p){q.push_back(p);dlo=mn(dlo,p);dhi=mx(dhi,p);}D.build(q);}
if(M){size_t k=0;for(int o:old)k+=o<0;printf("           %zu triangles and %zu lamps differ from last time, %zu new spots\n",tinted.size(),gone.size()+fresh.size(),k);}

// ---- lamps and sun. The random numbers belong to the place of a spot, so the same spot always gets the same rays.
/* light of lamp L on a spot; free(from, to) tells whether nothing is in the way */
auto lampOn=[&](const Light&L,V p,V n,uint32_t r,auto free){V mid=L.type>=2?(L.a+L.b)*.5f:L.a,q=mid-p;float d2=dot(q,q);if(L.type<2&&(dot(q,n)<-L.r||d2>81))return 0.f;if(L.type==1&&q.z<0)return 0.f;
 int N=L.type==0?24:L.type==1?4:48;if(L.type==3){/* strip on a wall: close by it needs many more samples to look even */V ab=L.b-L.a;float t=std::min(1.f,std::max(0.f,dot(p-L.a,ab)/dot(ab,ab)));V c=L.a+ab*t-p;float cd=std::sqrt(dot(c,c));if(cd>7)return 0.f;N=cd<.12f?500:cd<.5f?160:cd<1.5f?40:14;}
 float sum=0;for(int a=0;a<N;a++){V lp;if(L.type>=2)lp=L.a+(L.b-L.a)*((a+rnd(r))/N);else{V g;do g=V(rnd(r)*2-1,rnd(r)*2-1,L.type==1?0:rnd(r)*2-1);while(dot(g,g)>1);lp=L.a+g*L.r;}
  V d=lp-p;float l2=std::max(4e-4f,dot(d,d)),l=std::sqrt(l2),co=dot(d,n)/l;if(co<=0)continue;float I=L.pw/(4*PI);if(L.type==1){float k=d.z/l;if(k<=0)continue;I=L.pw/PI*std::pow(k,2.2f);}else if(L.type==2){float k=d.z/l;if(k<=0)continue;I=L.pw/PI*k;}else if(L.type==3){int c=(int)std::lround(L.r),m=std::abs(c);float sg=c>0?1.f:-1.f,k=m==3?-d.z*sg/l:.5f+.5f*(d.z-(m==1?d.y:d.x)*sg)*.7071f/l;if(k<=0)continue;I=L.pw/PI*k;}
  if(I*co/l2<2e-5f)continue;if(free(p,L.type==0?lp-d*((L.r*1.02f)/l):lp))sum+=I*co/l2;}
 return sum/N;};
std::vector<V>lamp(nS),sunE(nS);std::atomic<int>redo{0};std::vector<uint32_t>lseed(nL);auto seedOf=[](const Light&L){return (uint32_t)hashV(hashV(L.type+1,L.a,1e3f),L.b,1e3f);};for(int j=0;j<nL;j++)lseed[j]=seedOf(Ls[j]);
auto sunRay=[&](u64 k,int a,V sd){uint32_t r=(uint32_t)(k>>7)+a*7919u+1;if(!r)r=1;rnd(r);float x=rnd(r)-.5f,y=rnd(r)-.5f,z=rnd(r)-.5f;return norm(sd+V(x,y,z)*.012f);};const int sunSet=st[0].sun?0:1;const V sd=norm(st[sunSet].from);
par(nS/256+1,[&](int k){int n=0;for(int i=k*256;i<std::min(nS,k*256+256);i++){Smp&s=S[i];V p=s.p+s.n*.0025f;auto solid=solidFor(s.g);auto sr=[&](uint32_t l){uint32_t r=(uint32_t)key[i]^l;if(!r)r=1;rnd(r);return r;};
 auto free=[&](V a,V b){V d=b-a;float l=std::sqrt(dot(d,d));Hit h;h.t=l-1e-3f;return !B.hit(a,d*(1/l),h,solid,true);};const bool sunny=st[sunSet].sun&&dot(sd,s.n)>0;
 if(old[i]>=0){const Memo&m=M[old[i]];bool stale=false;if(!moved.empty()){auto other=[&](int t,float){const MTri&q=moved[t];return !q.glow&&(!q.sig||q.sig==ssig[i]);};
   for(int j=0;j<nL&&!stale;j++){Light&L=Ls[j];V lo=mn(p,L.a),hi=mx(p,L.a);if(L.type>=2){lo=mn(lo,L.b);hi=mx(hi,L.b);}float e=L.type<2?L.r:.01f;if(lo.x-e>dhi.x||lo.y-e>dhi.y||lo.z-e>dhi.z||hi.x+e<dlo.x||hi.y+e<dlo.y||hi.z+e<dlo.z)continue;
    lampOn(L,p,s.n,sr(lseed[j]),[&](V a,V b){if(stale)return false;V d=b-a;float l=std::sqrt(dot(d,d));Hit h;h.t=l-1e-3f;stale=D.hit(a,d*(1/l),h,other,true);return false;});}
   if(sunny)for(int a=0;a<4&&!stale;a++){Hit h;stale=D.hit(p,sunRay(key[i],a,sd),h,other,true);}}
  for(auto*q:{&fresh,&gone})for(auto&L:*q)if(!stale)stale=lampOn(L,p,s.n,sr(seedOf(L)),free)>1e-5f;
  if(!stale){lamp[i]=m.lamp;sunE[i]=m.sun;continue;}}
 n++;float e=0;for(int j=0;j<nL;j++)e+=lampOn(Ls[j],p,s.n,sr(lseed[j]),free);lamp[i]=V(e,e,e);
 if(sunny){int ok=0;for(int a=0;a<4;a++){Hit h;ok+=!B.hit(p,sunRay(key[i],a,sd),h,solid,true);}sunE[i]=st[sunSet].sunCol*(dot(sd,s.n)*ok/4);}}redo+=n;});
printf("           %d of %d spots\n",(int)redo,nS);say("lamps and sun");

// ---- light from windows and from other surfaces, in rounds
std::vector<Two>dir(nE),E(nE),nxt(nE);std::vector<char>valid(nE,0);
auto lit=[&](int i,bool sun){Two e{st[0].col*lamp[i]*st[0].lamp,st[1].col*lamp[i]*st[1].lamp};if(sun)(sunSet?e.b:e.a)=(sunSet?e.b:e.a)+sunE[i];return e;};
for(int i=0;i<nS;i++){dir[S[i].slot]=lit(i,false);E[S[i].slot]=lit(i,true);}
auto sky1=[](const Set&s,V d){float k=std::sqrt(std::max(0.f,d.z));return d.z<0?s.hor*.35f:s.hor*(1-k)+s.top*k;};auto sky=[&](V d){return Two{sky1(st[0],d),sky1(st[1],d)};};
auto ground=[&](const Set&s){return sky1(s,V(0,0,1))*PI*.8f+(s.sun?s.sunCol*std::max(0.f,norm(s.from).z):V());};const Two lawn{ground(st[0]),ground(st[1])};
auto at=[&](int t,float u,float w){float a=1-u-w;if(tm[t]==1)return E[W*H+ti[3*t]]*a+E[W*H+ti[3*t+1]]*u+E[W*H+ti[3*t+2]]*w;if(tm[t]==2)return fl[t]&4?lawn:Two{};
 float x=tuv[6*t]*a+tuv[6*t+2]*u+tuv[6*t+4]*w,y=tuv[6*t+1]*a+tuv[6*t+3]*u+tuv[6*t+5]*w;int X=std::min(W-1,std::max(0,(int)x)),Y=std::min(H-1,std::max(0,(int)y));return E[Y*W+X];};
auto away=[&](int t,V d){return dot(cross(tp[3*t+1]-tp[3*t],tp[3*t+2]-tp[3*t]),d)>0;};
/* hemisphere over a spot, N directions. ok: not inside something */
auto gather=[&](int i,int N0,int M0,int pass,bool last,bool&open){Smp&s=S[i];auto solid=solidFor(s.g);uint32_t r=(uint32_t)(key[i]>>3)+pass*104729u+1;if(!r)r=1;rnd(r);rnd(r);V p=s.p+s.n*.0025f,n=s.n,t=std::fabs(n.x)>.7f?V(0,1,0):V(1,0,0),bx=norm(cross(n,t)),by=cross(n,bx);int bk=0;float j0=rnd(r),j1=rnd(r);Two sum{};
 if(partOf(s)){for(int a=0;a<24;a++){float u=(a+.5f)/24,w=std::fmod(a*.61803399f+j1,1.f),rr=std::sqrt(u),ph=2*PI*w;V d=bx*(rr*std::cos(ph))+by*(rr*std::sin(ph))+n*std::sqrt(1-u);Hit h;if(B.hit(p,d,h,solid)&&tm[h.id]!=1&&away(h.id,d))bk++;}open=bk<24*.22f;return sum;}
 const Two&now=E[s.slot];/* dark places need more samples to look even */const int N=last&&(now.a.x+now.a.y+now.a.z<DIM||now.b.x+now.b.y+now.b.z<DIM)?N0*4:N0;
 for(int a=0;a<N;a++){float u=std::fmod((a+.5f)/N+j0,1.f),w=std::fmod(a*.61803399f+j1,1.f),rr=std::sqrt(u),ph=2*PI*w;V d=bx*(rr*std::cos(ph))+by*(rr*std::sin(ph))+n*std::sqrt(std::max(1e-4f,1-u));
  Hit h;bool hh=B.hit(p,d,h,solid),thru=false;for(int g=0;g<nP&&!thru;g++){float dn=dot(d,P[g].n);if(dn<=1e-5f)continue;float tt=dot(P[g].p-p,P[g].n)/dn;if(tt<=0||tt>h.t)continue;V x=p+d*tt-P[g].p;float a1=dot(x,P[g].u)/dot(P[g].u,P[g].u),a2=dot(x,P[g].v)/dot(P[g].v,P[g].v);thru=a1>=0&&a1<=1&&a2>=0&&a2<=1;}
  if(hh){if(tm[h.id]!=1&&away(h.id,d)){bk++;continue;}if(thru)continue;sum=sum+at(h.id,h.u,h.v)*al[h.id];}else if(!thru)sum=sum+sky(d)*PI;}
 Two e=sum*(1.f/N);open=bk<N*.22f;
 for(int g=0;g<nP;g++){Portal&O=P[g];if(dot(p-O.p,O.n)>-1e-3f)continue;V m=O.p+(O.u+O.v)*.5f-p;float ar=std::sqrt(dot(O.u,O.u)*dot(O.v,O.v)),m2=dot(m,m);if(m2>400)continue;
  bool any=false;for(int z=0;z<4;z++){V cn=O.p+O.u*float(z&1)+O.v*float(z>>1)-p;any|=dot(cn,n)>0;}if(!any)continue;int K=m2<9?M0:M0/2+1;if(ar/m2<.01f)K=K/2+1;Two es{};int nx=std::max(1,(int)std::sqrt((float)K)),ny=(K+nx-1)/nx;
  for(int a=0;a<nx;a++)for(int b=0;b<ny;b++){V x=O.p+O.u*((a+rnd(r))/nx)+O.v*((b+rnd(r))/ny);V d=x-p;float l2=dot(d,d),l=std::sqrt(l2);d=d*(1/l);float co=dot(d,n);if(co<=0)continue;float g2=co*dot(d,O.n)/std::max(.0025f,l2)*ar;Hit h;if(B.hit(p,d,h,solid)){if(h.t<l-.02f)continue;es=es+at(h.id,h.u,h.v)*al[h.id]*(g2/PI);}else es=es+sky(d)*g2;}
  e=e+es*(1.f/(nx*ny));}
 return e;};
std::vector<int>ow(W*H,-1);for(int i=0;i<nS;i++)if(S[i].slot<W*H)ow[S[i].slot]=i;
/* calm the grain between neighbours on the same surface */
auto calm=[&](bool last){for(int it=0;it<(last?2:1);it++){int rad=last?4:2;bool all=it>0;float sg=last?9.f:3.5f;std::vector<Two>sm=nxt;
 par(H,[&](int y){for(int x=0;x<W;x++){int i=ow[y*W+x];if(i<0)continue;const bool own=all||!partOf(S[i]);const Two&me=nxt[y*W+x];const float ml[2]={(me.a.x+me.a.y+me.a.z)/3,(me.b.x+me.b.y+me.b.z)/3},tol=last&&!it?.7f:.3f;V a[2];float w[2]={0,0};
  for(int dy=-rad;dy<=rad;dy++)for(int dx=-rad;dx<=rad;dx++){int X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;int j=ow[Y*W+X];if(j<0||S[j].chart!=S[i].chart||!(all||!partOf(S[j]))||(last&&!valid[S[j].slot]))continue;const Two&q=nxt[Y*W+X];float far=(dx*dx+dy*dy)/sg;
   for(int k=0;k<2;k++){V z=k?q.b:q.a;float df=((z.x+z.y+z.z)/3-ml[k])/(tol*ml[k]+.004f),g=std::exp(-far-(own?df*df*.5f:0));a[k]=a[k]+z*g;w[k]+=g;}}
  if(w[0]>0)sm[y*W+x].a=a[0]*(1/w[0]);if(w[1]>0)sm[y*W+x].b=a[1]*(1/w[1]);}});nxt.swap(sm);}};
std::vector<Memo>mem(nS);for(int i=0;i<nS;i++){mem[i].key=key[i];mem[i].lamp=lamp[i];mem[i].sun=sunE[i];mem[i].valid=0;mem[i].rough=mem[i].fine=Two{};}
for(int pass=0;pass<3;pass++){par(nS/256+1,[&](int k){bool o;for(int i=k*256;i<std::min(nS,k*256+256);i++)if(!partOf(S[i])){nxt[S[i].slot]=gather(i,28,6,pass,false,o);if(pass==2)mem[i].rough=nxt[S[i].slot];}});
 calm(false);for(int i=0;i<nS;i++){int q=S[i].slot;E[q]=lit(i,true)+nxt[q];}say("rough round");}

// ---- where does the fine round have to run again?
std::vector<char>again(nS,1);if(M){
 const float cell=.25f,reach=.5f;const V g0(-3,-4,-4);const int gx=64,gy=88,gz=48;/* rooms in cells of 25 cm: near a changed piece everything is calculated again */
 std::unordered_map<int,std::vector<char>>near;for(auto&t:tinted){V lo=mn(mn(t.p[0],t.p[1]),t.p[2])-g0,hi=mx(mx(t.p[0],t.p[1]),t.p[2])-g0;auto&q=near[t.sig];if(q.empty())q.assign(gx*gy*gz,0);auto r=[&](float a,int m){return std::min(m-1,std::max(0,(int)std::floor(a/cell)));};for(int z=r(lo.z-reach,gz);z<=r(hi.z+reach,gz);z++)for(int y=r(lo.y-reach,gy);y<=r(hi.y+reach,gy);y++)std::memset(&q[(z*gy+y)*gx+r(lo.x-reach,gx)],1,r(hi.x+reach,gx)-r(lo.x-reach,gx)+1);}
 auto sum=[](const V&a){return a.x+a.y+a.z;};auto off=[&](const V&a,const V&b){return std::fabs(a.x-b.x)+std::fabs(a.y-b.y)+std::fabs(a.z-b.z);};
 const int Q=16;std::unordered_map<u64,int>id;std::vector<std::array<double,4>>bl;std::vector<int>of(nS,-1);auto tile=[&](int ch,int x,int y){return ((u64)ch<<32)|((u64)(x/Q)<<16)|(u64)(y/Q);};
 for(int i=0;i<nS;i++)if(S[i].chart>=0){auto r=id.try_emplace(tile(S[i].chart,S[i].x,S[i].y),(int)bl.size());if(r.second)bl.push_back({0,0,0,0});of[i]=r.first->second;if(old[i]>=0&&!partOf(S[i])){const Two&a=mem[i].rough,&b=M[old[i]].rough;auto&q=bl[of[i]];q[0]+=off(a.a,b.a);q[1]+=sum(b.a);q[2]+=off(a.b,b.b);q[3]+=sum(b.b);}}
 std::vector<char>hot(bl.size());for(size_t i=0;i<bl.size();i++)hot[i]=bl[i][0]>.01*bl[i][1]+1e-5||bl[i][2]>.01*bl[i][3]+1e-5;
 par(nS/4096+1,[&](int k){for(int i=k*4096;i<std::min(nS,(k+1)*4096);i++){if(old[i]<0)continue;bool a=false;const Smp&s=S[i];if(s.chart>=0){for(int d=0;d<9&&!a;d++){int X=s.x+(d%3-1)*Q/2,Y=s.y+(d/3-1)*Q/2;if(X<0||Y<0)continue;auto f=id.find(tile(s.chart,X,Y));a=f!=id.end()&&hot[f->second];}}
  else{const Two&x=mem[i].rough,&y=M[old[i]].rough;a=off(x.a,y.a)>.015f*sum(y.a)+1e-4f||off(x.b,y.b)>.015f*sum(y.b)+1e-4f;}
  if(!a){V q=s.p-g0;int X=q.x/cell,Y=q.y/cell,Z=q.z/cell;if(X>=0&&Y>=0&&Z>=0&&X<gx&&Y<gy&&Z<gz)for(int g:{0,ssig[i]}){auto f=near.find(g);if(f!=near.end()&&f->second[(Z*gy+Y)*gx+X])a=true;if(!ssig[i])break;}}
  again[i]=a;}});}
int todo=0;for(char a:again)todo+=a;printf("           %d of %d spots\n",todo,nS);
par(nS/64+1,[&](int k){for(int i=k*64;i<std::min(nS,k*64+64);i++){int q=S[i].slot;if(again[i]){bool o;nxt[q]=gather(i,rays,24,3,true,o);valid[q]=o;mem[i].fine=nxt[q];mem[i].valid=o;}
 else{const Memo&m=M[old[i]];nxt[q]=m.fine;valid[q]=m.valid;mem[i].fine=m.fine;mem[i].rough=m.rough;/* compared with what the kept light was made from, so small differences cannot add up */mem[i].valid=m.valid;}}});say("fine round");
calm(true);for(int i=0;i<nE;i++)nxt[i]=nxt[i]+dir[i];
FILE*o=fopen(v[2],"wb");for(int k=0;k<2;k++){std::vector<V>q(nE);for(int i=0;i<nE;i++)q[i]=k?nxt[i].b:nxt[i].a;fwrite(q.data(),sizeof(V),nE,o);}fwrite(valid.data(),1,nE,o);fclose(o);
std::string part=std::string(v[4])+".part";FILE*mf=fopen(part.c_str(),"wb");u64 h[4]={setup,(u64)nS,(u64)nT,(u64)nL};bool fine=fwrite(h,8,4,mf)==4;fine&=fwrite(mem.data(),sizeof(Memo),nS,mf)==(size_t)nS;fine&=fwrite(tri.data(),sizeof(MTri),nT,mf)==(size_t)nT;fine&=fwrite(Ls,sizeof(Light),nL,mf)==(size_t)nL;fine&=!fclose(mf);if(fine)std::rename(part.c_str(),v[4]);else std::remove(part.c_str());say("stored");}
