#include<bits/stdc++.h>
using namespace std;
const int W=1468,H=1145,N=W*H;
struct Pad{int x,y;float a,b;int hole,net;int pos(){return x+y*W;}} p[700];
struct Job{int group,z,a,b;};vector<Job> jobs;
int n,m,stamp,used[3*N],cost[3*N],prevv[3*N],dir[3*N];
short blocked[3*N],viaBlock[N],viaNet[N];
int dx[]={1,1,0,-1,-1,-1,0,1},dy[]={0,1,1,1,0,-1,-1,-1};
int realZ(int z){return z==2?4:z+1;}
void mark(short&v,int net){v=v&&v!=net?-1:net;}
void square(int x,int y,int a,int b,int z,int net,int r,int vr){
 for(int i=x-a-vr;i<=x+a+vr;i++)for(int j=y-b-vr;j<=y+b+vr;j++){
  if(i<0||j<0||i>=W||j>=H)continue;
  int u=max(0,abs(i-x)-a),v=max(0,abs(j-y)-b),dd=u*u+v*v,k=j*W+i;
  if(dd<=vr*vr)mark(viaBlock[k],net);
  if(dd<=r*r){if(z<0)for(int h=0;h<3;h++)mark(blocked[k+h*N],net);else mark(blocked[k+z*N],net);}
 }
}
void hole(int x,int y,int r){
 for(int i=x-r;i<=x+r;i++)for(int j=y-r;j<=y+r;j++)if((x-i)*(x-i)+(y-j)*(y-j)<=r*r){
 int k=i+j*W;viaBlock[k]=-1;for(int h=0;h<3;h++)blocked[k+h*N]=-1;}
}
int plane(int x,int y){
 if(x<21||x>1445||y<83||y>1122)return 0;
 if(y<624||x>1038)return 4;
 if(y>655&&x>664&&x<832&&x+y>1348&&y-x> -150)return 2;
 if(y>655&&x>861&&x<1008&&x+y>1540&&y-x> -328)return 3;
 return 0;
}
bool target(int k,int net){
 int x=k%W,y=(k%N)/W;
 if(net==1)return !(x<654&&y>=630)&&!(x>=950&&x<=1060&&y>=417&&y<=516)&&!(x>=823&&x<=924&&y<=211)&&!(x>=1176&&x<=1394&&y<250);
 if(x>=1176&&x<=1394&&y<250)return false;
 return plane(x,y)==net;
}
struct Node{int val,d,k; bool operator<(const Node&b)const{return val>b.val;}};
int failures=0;
bool solve(Job j,bool fallback=false){
 Pad s=p[j.a],e=j.b<0?s:p[j.b];int net=s.net,group=j.group,z=j.z==4?2:j.z-1;
 bool tap=j.b<0;
 auto allow=[&](int k){return !blocked[k]||blocked[k]==net;};
 auto vAllowed=[&](int k){k%=N;return viaNet[k]==net||!viaBlock[k];};
 int ex=e.x,ey=e.y;
 auto heur=[&](int k){if(tap)return 0;int x=abs(k%W-ex),y=abs(k%N/W-ey);return (10*max(x,y)+4*min(x,y))*109/100;};
 ++stamp;priority_queue<Node> q;
 auto push=[&](int k,int d,int par,int dr){
 if(used[k]==stamp&&cost[k]<=d)return;
 used[k]=stamp;cost[k]=d;prevv[k]=par;dir[k]=dr;q.push({d+heur(k),d,k});
 };
 for(int l=0;l<3;l++)if(l==0||s.hole)push(s.pos()+l*N,l==z?0:60,-1,8);
 int end=-1,cnt=0;
 while(!q.empty()){
 auto [val,d,k]=q.top();q.pop();if(cost[k]!=d)continue;
 if(++cnt>1300000)break;
 int l=k/N,u=k%N;
 if(tap?(vAllowed(u)&&target(u,net)):((l==0||e.hole)&&u==e.pos())){end=k;break;}
 for(int a=0;a<8;a++){
 int v=k+dx[a]+dy[a]*W;
 if(!allow(v))continue;
 int extra=dir[k]==a||dir[k]==8?0:24;
 if(l!=z)extra+=fallback?3:9;
 push(v,d+10+(a%2)*4+extra,k,a);
 }
 if(!tap&&(fallback||group!=4)&&vAllowed(u)){
 for(int b=0;b<3;b++)if(b!=l&&allow(u+b*N))push(u+b*N,d+(viaNet[u]==net?15:(fallback?140:300)),k,8);
 }
 }
 if(end<0)return false;
 vector<int>path;
 for(int k=end;k!=-1;k=prevv[k])path.push_back(k);
 reverse(path.begin(),path.end());
 auto addVia=[&](int u){
 u%=N;viaNet[u]=net;square(u%W,u/W,0,0,-1,net,5,9);
 };
 if(tap)addVia(end);
 cout<<group<<' '<<net<<' '<<j.a<<' '<<j.b;
 for(int i=0;i<(int)path.size();i++){
 int k=path[i],u=k%N;
 if(i&&k/N!=path[i-1]/N)addVia(u);
 if(!i||i==path.size()-1||path[i+1]-k!=k-path[i-1])cout<<' '<<u%W<<' '<<u/W<<' '<<realZ(k/N);
 square(u%W,u/W,0,0,k/N,net,3,5);
 }
 cout<<'\n';return true;
}
int main(){
 cin>>n>>m;
 for(int i=0;i<n;i++)cin>>p[i].x>>p[i].y>>p[i].a>>p[i].b>>p[i].hole>>p[i].net;
 for(int i=0;i<m;i++){Job j;cin>>j.group>>j.z>>j.a>>j.b;jobs.push_back(j);}
 for(int x=0;x<W;x++)for(int y=0;y<H;y++){
 int k=x+y*W;
 if(x<10||y<72||x>1456||y>1133||(x<648&&y>=700&&y<=728)||(x>=956&&x<=1053&&y>451&&y<481)||(x>=828&&x<=917&&y>131&&y<164)){
  for(int z=0;z<3;z++)blocked[k+z*N]=-1;
  viaBlock[k]=-1;
 }
 if(x<648&&y>=639&&y<700)blocked[k+N]=-1;
 if(x<646&&y>692&&y<737)viaBlock[k]=-1;
 }
 hole(1425,108,32);hole(1425,1100,32);hole(742,410,32);hole(1225,196,23);hole(1347,196,23);
 for(int i=0;i<n;i++){
 auto a=p[i];
 square(a.x,a.y,ceil(a.a),ceil(a.b),a.hole?-1:0,a.net?a.net:-1,2,5);
 }
 auto priority=[](Job j){return j.group==4?0:j.group==5?1:(j.group==6||j.group==7||j.group==16)?2:(j.group==8||j.group==91||j.group==92)?4:5;};
 stable_sort(jobs.begin(),jobs.end(),[&](Job a,Job b){return priority(a)<priority(b);});
 auto process=[&](Job j){
 if(!solve(j)&&!solve(j,true)){cerr<<"failed "<<j.group<<" "<<j.a<<" "<<j.b<<" "<<p[j.a].net<<"\n";failures++;}
 };
 for(auto j:jobs)if(priority(j)<4)process(j);
 for(int i=0;i<n;i++){
 Pad a=p[i];int net=a.net;if(net<1||net>4)continue;
 if(a.hole&&target(a.pos(),net))continue;
 process({net==1?18:net+9,1,i,-1});
 }
 for(auto j:jobs)if(priority(j)>=4)process(j);
 for(int y=99;y<1120;y+=111)for(int x=34;x<1444;x+=137){int u=x+y*W;if(target(u,1)&&!viaBlock[u])cout<<"19 1 -1 -1 "<<x<<" "<<y<<" 1\n";}
 cerr<<"failed total "<<failures<<endl;return failures?1:0;
}
