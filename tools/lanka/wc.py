import rasterio,numpy as np
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_bounds
from concurrent.futures import ThreadPoolExecutor
W,S,E,N=79.5,5.85,82.0,9.95; w,h=1900,3140
B='/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_%s_Map.tif'
def one(t):
    out=np.zeros((h,w),np.uint8)
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(B%t,overview_level=2) as d:
            a=d.read(1); reproject(a,out,src_transform=d.transform,src_crs=d.crs,dst_transform=from_bounds(W,S,E,N,w,h),dst_crs=d.crs,resampling=Resampling.mode)
        print(t,a.shape,flush=True)
    except Exception as e: print(t,'ERR',e,flush=True)
    return out
with ThreadPoolExecutor(6) as ex: r=list(ex.map(one,['N03E078','N06E078','N09E078','N03E081','N06E081','N09E081']))
o=np.max(r,axis=0); np.save('wc.npy',o); print(np.unique(o,return_counts=True))
