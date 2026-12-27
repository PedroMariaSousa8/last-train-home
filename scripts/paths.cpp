#include <queue>
#include <vector>
#include <algorithm>
#include <iostream>
using namespace std;
using P=pair<int,int>;
int main(){
 int n,m,k;
 auto read=[](){int i;cin.read((char*)&i,4);return i;};
 n=read();m=read();k=read();
 vector<vector<P>> adj(n);
 vector<int> dest(n,-1),dist(n,801),seen;
 for(int i=0;i<m;i++){
  int x=read(),y=read(),w=read();adj[x].emplace_back(y,w);adj[y].emplace_back(x,w);
 }
 for(int i=0;i<k;i++)dest[read()]=i;
 int s=read();
 vector<vector<P>> stops(n);vector<P> start;
 for(int i=0;i<s;i++){
  int x=read(),w=read();stops[x].emplace_back(i,w);start.emplace_back(x,w);
 }
 for(int i=0;i<s;i++){
  auto [x,w]=start[i]; priority_queue<P,vector<P>,greater<P>> q;
  if(w<=150){dist[x]=w;q.emplace(w,x);seen.push_back(x);}
  while(!q.empty()){
   auto [d,u]=q.top();q.pop();if(d!=dist[u])continue;
   if(dest[u]>=0)cout<<dest[u]<<' '<<d<<' ';
   for(auto [j,l]:stops[u])if(i!=j && d+l<=800 && l<=150)cout<<-1-j<<' '<<d+l<<' ';
   for(auto [v,c]:adj[u])if(d+c<dist[v]){
    if(dist[v]==801)seen.push_back(v);
    dist[v]=d+c;q.emplace(d+c,v);
   }
  }
  for(int v:seen)dist[v]=801;seen.clear();cout<<'\n';
 }
}
