#pragma once
#include <vector>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <thread>
#include <atomic>
#include <functional>
#include <cstring>
#include <immintrin.h>
struct V{float x,y,z;V(float a=0,float b=0,float c=0):x(a),y(b),z(c){}V operator+(V o)const{return{x+o.x,y+o.y,z+o.z};}V operator-(V o)const{return{x-o.x,y-o.y,z-o.z};}V operator*(float s)const{return{x*s,y*s,z*s};}V operator*(V o)const{return{x*o.x,y*o.y,z*o.z};}float operator[](int i)const{return i==0?x:i==1?y:z;}};
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}inline V norm(V a){float l=std::sqrt(dot(a,a));return l>0?a*(1/l):a;}
inline V mn(V a,V b){return{std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}inline V mx(V a,V b){return{std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
struct Hit{float t=1e30f,u=0,v=0;int id=-1;};
struct BVH{struct N{V lo,hi;int a,n;};std::vector<N>n;std::vector<V>p;std::vector<int>ix;
void build(const std::vector<V>&q){p=q;if(p.empty())return;int m=p.size()/3;ix.resize(m);std::vector<V>c(m);for(int i=0;i<m;i++){ix[i]=i;c[i]=(p[3*i]+p[3*i+1]+p[3*i+2])*(1/3.f);}n.reserve(m*2);n.push_back({});rec(0,0,m,c);flat();}
void rec(int k,int s,int e,std::vector<V>&c){V lo(1e30,1e30,1e30),hi(-1e30,-1e30,-1e30),cl=lo,ch=hi;for(int i=s;i<e;i++){for(int j=0;j<3;j++){lo=mn(lo,p[3*ix[i]+j]);hi=mx(hi,p[3*ix[i]+j]);}cl=mn(cl,c[ix[i]]);ch=mx(ch,c[ix[i]]);}
n[k].lo=lo;n[k].hi=hi;if(e-s<=6){n[k].a=s;n[k].n=e-s;return;}V d=ch-cl;int ax=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2);
// binned SAH
const int B=12;int bestb=-1;float bc=1e30;if(d[ax]>1e-9){struct Bn{V l{1e30,1e30,1e30},h{-1e30,-1e30,-1e30};int c=0;}b[B];auto bi=[&](int t){return std::min(B-1,int((c[t][ax]-cl[ax])/d[ax]*B));};for(int i=s;i<e;i++){auto&q=b[bi(ix[i])];q.c++;for(int j=0;j<3;j++){q.l=mn(q.l,p[3*ix[i]+j]);q.h=mx(q.h,p[3*ix[i]+j]);}}
auto ar=[](V l,V h){V q=h-l;return q.x<0?0:q.x*q.y+q.y*q.z+q.z*q.x;};for(int x=1;x<B;x++){Bn L,R;for(int i=0;i<B;i++){Bn&o=i<x?L:R;if(b[i].c){o.c+=b[i].c;o.l=mn(o.l,b[i].l);o.h=mx(o.h,b[i].h);}}float q=L.c*ar(L.l,L.h)+R.c*ar(R.l,R.h);if(L.c&&R.c&&q<bc){bc=q;bestb=x;}}
if(bestb>0){auto it=std::partition(ix.begin()+s,ix.begin()+e,[&](int t){return bi(t)<bestb;});int m=it-ix.begin();return split(k,s,m,e,c);}}
int m=(s+e)/2;std::nth_element(ix.begin()+s,ix.begin()+m,ix.begin()+e,[&](int a,int b){return c[a][ax]<c[b][ax];});split(k,s,m,e,c);}
void split(int k,int s,int m,int e,std::vector<V>&c){int a=n.size();n.push_back({});n.push_back({});n[k].a=a;n[k].n=0;rec(a,s,m,c);rec(a+1,m,e,c);}
/* eight boxes and eight triangles are tested at once. flat() turns the tree above into that shape */
struct alignas(32) W8{float lo[3][8],hi[3][8];int kid[8];/* >0: node, <0: -1-first block of a leaf, 0: empty */};
struct alignas(32) T8{float a[3][8],e1[3][8],e2[3][8];int id[8];};
std::vector<W8>w;std::vector<T8>tr;
static float area(const N&q){V d=q.hi-q.lo;return d.x*d.y+d.y*d.z+d.z*d.x;}
int leaf(const N&q){int f=tr.size();T8 b;std::memset(&b,0,sizeof b);for(int i=0;i<8;i++){b.id[i]=-1;if(i<q.n){int t=ix[q.a+i];V a=p[3*t],e1=p[3*t+1]-a,e2=p[3*t+2]-a;for(int k=0;k<3;k++){b.a[k][i]=a[k];b.e1[k][i]=e1[k];b.e2[k][i]=e2[k];}b.id[i]=t;}}tr.push_back(b);return -1-f;}
void flat(){if(p.empty())return;w.reserve(n.size()/4+8);tr.reserve(ix.size()/3+8);w.emplace_back();fill(0,0);}
void fill(int at,int root){int k[8],c=1;k[0]=root;while(c<8){int b=-1;float ba=-1;for(int i=0;i<c;i++)if(!n[k[i]].n&&area(n[k[i]])>ba){ba=area(n[k[i]]);b=i;}if(b<0)break;int a=n[k[b]].a;k[b]=a;k[c++]=a+1;}
W8 q;for(int i=0;i<8;i++){q.kid[i]=0;for(int j=0;j<3;j++){q.lo[j][i]=i<c?n[k[i]].lo[j]-1e-5f:1e30f;q.hi[j][i]=i<c?n[k[i]].hi[j]+1e-5f:-1e30f;}}for(int i=0;i<c;i++)if(n[k[i]].n)q.kid[i]=leaf(n[k[i]]);else{q.kid[i]=w.size();w.emplace_back();}w[at]=q;for(int i=0;i<c;i++)if(!n[k[i]].n)fill(q.kid[i],k[i]);}
template<class F>bool hit(V o,V d,Hit&h,F ok,bool any=false)const{if(w.empty())return false;float D[3]={d.x,d.y,d.z},O[3]={o.x,o.y,o.z};__m256 iv[3],oo[3],dd[3];int neg[3];for(int k=0;k<3;k++){float v=std::fabs(D[k])<1e-12f?(D[k]<0?-1e-12f:1e-12f):D[k];iv[k]=_mm256_set1_ps(1/v);neg[k]=v<0;oo[k]=_mm256_set1_ps(O[k]);dd[k]=_mm256_set1_ps(D[k]);}
struct E{int k;float t;}st[256];int sp=0;st[sp++]={0,0};const __m256 zero=_mm256_setzero_ps(),one=_mm256_set1_ps(1.000001f),low=_mm256_set1_ps(-1e-6f);
while(sp){E e=st[--sp];if(e.t>h.t)continue;
if(e.k<0){const T8&q=tr[-1-e.k];__m256 e1x=_mm256_load_ps(q.e1[0]),e1y=_mm256_load_ps(q.e1[1]),e1z=_mm256_load_ps(q.e1[2]),e2x=_mm256_load_ps(q.e2[0]),e2y=_mm256_load_ps(q.e2[1]),e2z=_mm256_load_ps(q.e2[2]);
auto sub2=[](__m256 a,__m256 b,__m256 c,__m256 d){return _mm256_fmsub_ps(a,b,_mm256_mul_ps(c,d));};auto dt3=[](__m256 a,__m256 b,__m256 c,__m256 x,__m256 y,__m256 z){return _mm256_fmadd_ps(a,x,_mm256_fmadd_ps(b,y,_mm256_mul_ps(c,z)));};
__m256 px=sub2(dd[1],e2z,dd[2],e2y),py=sub2(dd[2],e2x,dd[0],e2z),pz=sub2(dd[0],e2y,dd[1],e2x),det=dt3(e1x,e1y,e1z,px,py,pz);__m256 ad=_mm256_andnot_ps(_mm256_set1_ps(-0.f),det),good=_mm256_cmp_ps(ad,_mm256_set1_ps(1e-14f),_CMP_GT_OQ);__m256 inv=_mm256_div_ps(_mm256_set1_ps(1),_mm256_blendv_ps(_mm256_set1_ps(1),det,good));
__m256 tx=_mm256_sub_ps(oo[0],_mm256_load_ps(q.a[0])),ty=_mm256_sub_ps(oo[1],_mm256_load_ps(q.a[1])),tz=_mm256_sub_ps(oo[2],_mm256_load_ps(q.a[2])),u=_mm256_mul_ps(dt3(tx,ty,tz,px,py,pz),inv);
__m256 qx=sub2(ty,e1z,tz,e1y),qy=sub2(tz,e1x,tx,e1z),qz=sub2(tx,e1y,ty,e1x),v=_mm256_mul_ps(dt3(dd[0],dd[1],dd[2],qx,qy,qz),inv),t=_mm256_mul_ps(dt3(e2x,e2y,e2z,qx,qy,qz),inv);
good=_mm256_and_ps(good,_mm256_and_ps(_mm256_cmp_ps(u,low,_CMP_GE_OQ),_mm256_and_ps(_mm256_cmp_ps(v,low,_CMP_GE_OQ),_mm256_cmp_ps(_mm256_add_ps(u,v),one,_CMP_LE_OQ))));good=_mm256_and_ps(good,_mm256_and_ps(_mm256_cmp_ps(t,_mm256_set1_ps(1e-5f),_CMP_GT_OQ),_mm256_cmp_ps(t,_mm256_set1_ps(h.t),_CMP_LT_OQ)));
int m=_mm256_movemask_ps(good);if(!m)continue;alignas(32)float T[8],U[8],Q[8];_mm256_store_ps(T,t);_mm256_store_ps(U,u);_mm256_store_ps(Q,v);while(m){int i=__builtin_ctz(m);m&=m-1;if(T[i]<h.t&&ok(q.id[i],T[i])){h.t=T[i];h.id=q.id[i];h.u=U[i];h.v=Q[i];if(any)return true;}}continue;}
const W8&q=w[e.k];__m256 t0=zero,t1=_mm256_set1_ps(h.t);for(int k=0;k<3;k++){const float*a=neg[k]?q.hi[k]:q.lo[k],*b=neg[k]?q.lo[k]:q.hi[k];t0=_mm256_max_ps(t0,_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(a),oo[k]),iv[k]));t1=_mm256_min_ps(t1,_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(b),oo[k]),iv[k]));}
int m=_mm256_movemask_ps(_mm256_cmp_ps(t0,_mm256_mul_ps(t1,_mm256_set1_ps(1.0000005f)),_CMP_LE_OQ));alignas(32)float T[8];_mm256_store_ps(T,t0);int s0=sp;while(m){int i=__builtin_ctz(m);m&=m-1;if(!q.kid[i])continue;E x{q.kid[i],T[i]};int j=sp++;/* nearest on top */while(j>s0&&st[j-1].t<x.t){st[j]=st[j-1];j--;}st[j]=x;}}
return h.id>=0;}};
inline void par(int n,std::function<void(int)>f,int T=std::max(1u,std::thread::hardware_concurrency())){std::atomic<int>i{0};std::vector<std::thread>t;for(int k=0;k<T;k++)t.emplace_back([&]{int j;while((j=i++)<n)f(j);});for(auto&x:t)x.join();}
