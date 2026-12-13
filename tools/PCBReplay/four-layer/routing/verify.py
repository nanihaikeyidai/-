import json,math,collections
d=json.load(open('design.json'));pads=d['pads'];names=d['names'];nets=d['nets']
def inside(p,g):
 x,y=p[:2];a=0
 for (u,v),(w,z) in zip(g,g[1:]+g[:1]):
  if (v>y)!=(z>y) and x<u+(w-u)*(y-v)/(z-v):a^=1
 return bool(a)
rails=[[[657,1131],[657,680],[690,647],[809,647],[839,677],[839,1131]],[[854,1131],[854,677],[884,647],[985,647],[1015,677],[1015,1131]],[[14,76],[1452,76],[1452,1131],[1030,1131],[1030,671],[991,632],[14,632]]]
split=[[1,641,642,502],[960,421,91,92],[831,92,84,112],[1185,76,201,171]]
def copper(p,i):
 x,y=p[:2]
 if any(a<=x<=a+w and b<=y<=b+h for a,b,w,h in split):return False
 return i==1 or inside(p,rails[i-2])
paths=[];vias={};sigs=collections.Counter();points={};through=[];parents={}
def root(x):
 if x not in parents:parents[x]=x
 if parents[x]!=x:parents[x]=root(parents[x])
 return parents[x]
def union(x,y):parents[root(x)]=root(y)
for name,ids in nets.items():
 n=names.index(name)
 for i in ids:
  a=pads[i]
  if a[-1] and n<=4 and copper(a,n):union(i,-n)
for line in open('output.txt'):
 g,n,a,b,*q=map(int,line.split())
 path=list(zip(q[::3],q[1::3],q[2::3]))
 assert a<0 or list(path[0][:2])==pads[a][:2]
 assert b<0 or list(path[-1][:2])==pads[b][:2]
 if a>=0:
  assert a in nets[names[n]]
  if b>=0:assert b in nets[names[n]]
  else:assert copper(path[-1],n),(g,a,path[-1])
  union(a,-n if b<0 else b)
 if b<0:vias[path[-1][:2]]=n
 for (x,y,z),(X,Y,Z) in zip(path,path[1:]):
  if z!=Z:
   assert x==X and y==Y
   vias[x,y]=n;continue
  dx=X-x;dy=Y-y;steps=max(abs(dx),abs(dy));assert dx==0 or dy==0 or abs(dx)==abs(dy)
  sigs[z]+=1
  for i in range(steps+1):
   pt=(x+i*dx//steps,y+i*dy//steps,z)
   assert points.setdefault(pt,n)==n
   assert not (pt[0]<648 and 700<=pt[1]<=728)
 paths.append([g,n,a,b,path])
for pt,n in vias.items():
 assert all(points.get((*pt,z),n)==n for z in [1,2,4])
 assert not(pt[0]<648 and 700<=pt[1]<=728)
for name,ids in nets.items():
 if len({root(x) for x in ids})>1:print('open',name,ids,[root(x) for x in ids])
print('network and pad count',len(nets),sum(map(len,nets.values())),'routes',len(paths),'via',len(vias),'segments',sigs)
print('stitches',sum(a[0]==19 for a in paths))
print('groups',collections.Counter(g for g,*_ in paths))
d.update(rails=rails,split=split,paths=paths);del d['links']
json.dump(d,open('board.json','w'),separators=(',',':'))
assert all(len({root(x) for x in ids})==1 for ids in nets.values())
def check():
 grid={}
 for (x,y,z),n in points.items():
  for dx,dy in [(1,0),(0,1),(1,1),(-1,1),(2,0),(0,2),(2,1),(2,-1),(1,2),(-1,2)]:
   q=(x+dx,y+dy,z)
   if points.get(q,n)!=n:raise AssertionError(('close',n,points[q],x,y,z))
 for (x,y),n in vias.items():
  for dx in range(-5,6):
   for dy in range(-5,6):
    if dx*dx+dy*dy<=20:
     for z in [1,2,4]:
      q=x+dx,y+dy,z
      if points.get(q,n)!=n:raise AssertionError(('via close',x,y,z,n,points[q]))
 print('pass spacing samples')
check()
