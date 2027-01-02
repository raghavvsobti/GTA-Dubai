"""Writes landing/map/*.json for the website: the roads of the game, and the drive from the Burj Khalifa to each of the 99 places.
Run it after the map has changed: python tools/landingMap.py. It needs numpy."""
import gzip, heapq, json, math, struct
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
b_ = gzip.decompress((ROOT / 'public/world/graph.bin.gz').read_bytes())
n_ = struct.unpack('<I', b_[:4])[0]; h = json.loads(b_[4:4 + n_])
A = {k: np.frombuffer(b_, '<' + t, c, 4 + n_ + o) for k, (t, o, c) in h['arrays'].items()}
a,b=A['a'],A['b'];X=A['nx']/10;Y=A['ny']/10;L=A['len']/100;F=A['flags'];C=A['cls'];sp=np.maximum(A['speed'],20);go=A['go'];gd=A['gd'].reshape(-1,2)
def poly(e,rev=False):
    p=np.vstack([[A['nx'][a[e]],A['ny'][a[e]]],gd[go[e]:go[e+1]]]).cumsum(0)/10
    return p[::-1] if rev else p
def simp(p,t):
    keep=np.zeros(len(p),bool);keep[0]=keep[-1]=True;st=[(0,len(p)-1)]
    while st:
        i,j=st.pop()
        if j-i<2: continue
        d=p[j]-p[i];n=math.hypot(*d)
        q=p[i+1:j]-p[i]
        dist=np.abs(d[0]*q[:,1]-d[1]*q[:,0])/n if n>1e-6 else np.hypot(q[:,0],q[:,1])
        k=dist.argmax()
        if dist[k]>t: k+=i+1;keep[k]=True;st+=[(i,k),(k,j)]
    return p[keep]
U=5
def chains(sel):
    adj={}
    for e in sel: adj.setdefault(a[e],[]).append(e);adj.setdefault(b[e],[]).append(e)
    used=set();out=[]
    def walk(e,n):
        pts=[];
        while True:
            used.add(e);rev=b[e]==n and a[e]!=n;pts.append(poly(e,rev));n=a[e] if rev else b[e]
            nx=[f for f in adj[n] if f not in used]
            if len(adj[n])!=2 or not nx: return pts
            e=nx[0]
    for n in adj:
        if len(adj[n])!=2:
            for e in adj[n]:
                if e not in used: out.append(np.vstack(walk(e,n)))
    for e in sel:
        if e not in used: out.append(np.vstack(walk(e,a[e])))
    return out
def pack(cs,t,minlen=0):
    lines=[]
    for c in cs:
        if minlen and np.hypot(*np.diff(c,axis=0).T).sum()<minlen: continue
        q=np.round(simp(c,t)/U).astype(int);q=q[np.r_[True,np.abs(np.diff(q,axis=0)).sum(1)>0]]
        if len(q)>1: lines.append(np.vstack([q[:1],np.diff(q,axis=0)]).ravel().tolist())
    return lines
ok=(F&(1<<15))==0
OUT=ROOT/'landing/map';OUT.mkdir(parents=True,exist_ok=True)
def dump(n,o): s=json.dumps(o,separators=(',',':'),ensure_ascii=False);(OUT/n).write_text(s,encoding='utf8');print(n,len(s)//1024,'KB gz',len(gzip.compress(s.encode()))//1024)
big=pack(chains(np.flatnonzero(ok&(C<=1)).tolist()),12);mid=pack(chains(np.flatnonzero(ok&(C>=2)&(C<=3)).tolist()),14,60)
dump('roads.json',{'u':U,'big':big,'mid':mid})
small=pack(chains(np.flatnonzero(ok&((C==4)|(C==5)|(C==6)|(C==7))).tolist()),22,120)
dump('streets.json',{'u':U,'small':small})
# routes
main=(F&(1<<14))!=0
g={}
for e in np.flatnonzero(ok&main&((F&32)==0)&(C<=8)):
    f=[.92,.85,.75,.68,.62,.55,.4,.55,.35,.4][C[e]];t=L[e]/(sp[e]/3.6*f)
    g.setdefault(a[e],[]).append((b[e],t,e,0))
    if not F[e]&1: g.setdefault(b[e],[]).append((a[e],t,e,1))
nodes=np.array([n for n in g]);P=json.loads((ROOT/'public/world/sights.json').read_text(encoding='utf8'))['places']
near=lambda x,y:int(nodes[np.hypot(X[nodes]-x,Y[nodes]-y).argmin()])
s0=near(P[0]['ax'],P[0]['ay']);dist={s0:0};prev={};h=[(0,s0)]
while h:
    d,n=heapq.heappop(h)
    if d>dist[n]: continue
    for m,t,e,r in g.get(n,[]):
        v=d+t
        if v<dist.get(m,1e18): dist[m]=v;prev[m]=(n,e,r);heapq.heappush(h,(v,m))
rn=np.array(list(dist));near2=lambda x,y:int(rn[np.hypot(X[rn]-x,Y[rn]-y).argmin()])
res=[]
for p in P:
    n=near2(p['ax'],p['ay']);off=math.hypot(X[n]-p['ax'],Y[n]-p['ay']);ps=[];km=0
    if off>400: print('OFF',p['name'],round(off))
    while n!=s0:
        n,e,r=prev[n][0],prev[n][1],prev[n][2];ps.append(poly(e,r));km+=L[e]
    line=np.vstack(ps[::-1]) if ps else np.zeros((0,2))
    q=np.round(simp(line,10)/U).astype(int) if len(line) else line
    res.append({'n':p['n'],'name':p['name'].replace(' (Palm Tower)','').replace(' (Address Sky View)','').replace(' (Dubai Museum)','').replace(' (Al Wasl Plaza)',''),'at':p['district'],'x':round(p['x']/U),'y':round(p['y']/U),'km':round(km/1000,1),'look':p['look'][0],'r':(np.vstack([q[:1],np.diff(q,axis=0)]).ravel().tolist() if len(q)>1 else [])})
dump('places.json',res)
