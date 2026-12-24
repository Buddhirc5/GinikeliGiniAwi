import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pyarrow.parquet as pq, shapely, shapely.wkb, pickle
from base import *
from PIL import Image, ImageDraw
from skimage.morphology import skeletonize
from scipy.ndimage import binary_dilation, convolve, label
t=pq.read_table('segment.parquet'); cl=t['class'].to_pylist(); st=t['subtype'].to_pylist(); sc=t['subclass'].to_pylist(); g=[shapely.wkb.loads(b) for b in t['geometry'].to_pylist()]
R=2.0; W=int(2*HX/R)+1; H=int(2*HZ/R)+1
def draw(ok,width):
    im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); L=0
    for i,q in enumerate(g):
        if not ok(st[i],cl[i],sc[i]): continue
        c=np.array(q.coords)[:,:2]; x,z=ll(c[:,0],c[:,1]); L+=np.hypot(np.diff(x),np.diff(z)).sum(); d.line([((a+HX)/R,(b+HZ)/R) for a,b in zip(x,z)],fill=255,width=width)
    return np.asarray(im)>0, L
def trace(mask,spur):
    sk=skeletonize(mask); N=[(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]
    P=set(zip(*np.nonzero(sk)))
    nb=lambda p:[(p[0]+a,p[1]+b) for a,b in N if (p[0]+a,p[1]+b) in P]
    def clean(p):  # skip diagonal steps that an orthogonal pixel already makes
        o=nb(p); r=[]
        for q in o:
            if abs(q[0]-p[0])+abs(q[1]-p[1])==2 and ((p[0],q[1]) in P or (q[0],p[1]) in P): continue
            r.append(q)
        return r
    adj={p:clean(p) for p in P}; nodes={p for p in P if len(adj[p])!=2}; seen=set(); E=[]
    for n in nodes:
        for q in adj[n]:
            if (n,q) in seen: continue
            path=[n,q]; seen.add((n,q))
            while path[-1] not in nodes:
                c=[r for r in adj[path[-1]] if r!=path[-2]]
                if not c: break
                path.append(c[0])
            seen.add((path[-1],path[-2])); E.append(path)
    return E
if __name__=='__main__':
    import collections; print(collections.Counter(zip(st,cl)).most_common(20))
    for name,ok in (('tp',lambda s,c,k:c in('motorway','trunk','primary')),('rail',lambda s,c,k:s=='rail' and c in('standard_gauge','rail','broad_gauge',None,'unknown','narrow_gauge')),('sec',lambda s,c,k:c=='secondary')):
        m,L=draw(ok,5 if name!='rail' else 6); print(name,L); Image.fromarray((m*255).astype(np.uint8)).resize((W//4,H//4),Image.BOX).save(name+'.png')
