import sys,io,re,requests,json,pyarrow as pa,pyarrow.parquet as pq,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
B='https://overturemaps-us-west-2.s3.amazonaws.com/'; R='release/2026-12-16.0/theme='
W,S,E,N=79.5,5.85,82.0,9.95
ses=requests.Session(); ses.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=40,max_retries=3))
class F(io.RawIOBase):
    def __init__(s,k,n): s.k=k;s.n=n;s.p=0;s.tail=None
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def size(s): return s.n
    def read(s,n=-1):
        if n<0: n=s.n-s.p
        if n==0: return b''
        T=min(s.n,1<<20)
        if s.p>=s.n-T:
            if s.tail is None: s.tail=ses.get(B+s.k,headers={'Range':f'bytes={s.n-T}-{s.n-1}'},timeout=60).content
            a=s.p-(s.n-T); d=s.tail[a:a+n]
        else: d=ses.get(B+s.k,headers={'Range':f'bytes={s.p}-{min(s.n,s.p+n)-1}'},timeout=90).content
        s.p+=len(d); return d
def keys(t):
    x=ses.get(B,params={'list-type':'2','prefix':R+t+'/'}).text
    return [(k,int(n)) for k,n in re.findall(r'<Key>([^<]*)</Key>.*?<Size>(\d+)</Size>',x)]
def one(a):
    k,n=a; f=pq.ParquetFile(pa.PythonFile(F(k,n),mode='r')); m=f.metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}; g=[]
    for i in range(m.num_row_groups):
        r=m.row_group(i); st=lambda c:r.column(ix['bbox.'+c]).statistics
        if st('xmin').min<=E and st('xmax').max>=W and st('ymin').min<=N and st('ymax').max>=S: g.append(i)
    return (k,n,g)
def read(a):
    k,n,g,c=a; f=pq.ParquetFile(pa.PythonFile(F(k,n),mode='r')); cs=[x for x in c if x in f.schema_arrow.names]; t=f.read_row_group(g,columns=cs); b=t['bbox']; fl=lambda c:pc.struct_field(b,c)
    if 'class' in t.column_names and 'subclass' in t.column_names: t=t.filter(pc.or_(pc.equal(t['subtype'],'rail'),pc.is_in(t['class'],value_set=pa.array(['motorway','trunk','primary','secondary'])))); b=t['bbox']
    return t.filter(pc.and_(pc.and_(pc.less_equal(fl('xmin'),E),pc.greater_equal(fl('xmax'),W)),pc.and_(pc.less_equal(fl('ymin'),N),pc.greater_equal(fl('ymax'),S))))
C={'buildings/type=building':['id','bbox','geometry','height','num_floors','names','subtype','class','has_parts'],'buildings/type=building_part':['id','bbox','geometry','height','min_height','num_floors','names','building_id'],'transportation/type=segment':['id','bbox','geometry','subtype','class','names','subclass'],'base/type=water':['id','bbox','geometry','subtype','class','names'],'base/type=land_use':['id','bbox','geometry','subtype','class','names'],'base/type=land':['id','bbox','geometry','subtype','class','names'],'places/type=place':['id','bbox','geometry','names','categories'],'base/type=infrastructure':['id','bbox','geometry','subtype','class','names','height']}
for t in sys.argv[1:]:
    with ThreadPoolExecutor(32) as ex:
        ks=keys(t); hit=[(k,n,i,C[t]) for k,n,g in ex.map(one,ks) for i in g]; print(t,len(ks),'files',len(hit),'groups',flush=True)
    with ThreadPoolExecutor(4) as ex: T=pa.concat_tables(ex.map(read,hit),promote_options='default')
    o=t.split('=')[1]; pq.write_table(T,o+'.parquet'); print(o,T.num_rows,flush=True)
