import gzip,numpy as np,base64,sys
rows=[]
for la in (34,33): rows.append(np.hstack([np.frombuffer(gzip.open(f'{sys.argv[1]}/N{la}W{lo}.gz').read(),'>i2').reshape(3601,3601)[:3600,:3600] for lo in (119,118,117)]))
A=np.vstack(rows).astype(np.float32);A[A<-200]=0
lat0,lon0,h0=34.0886,-117.5,342.
# 3x3 box-max pyramid is approximated by sampling 5x5 points in each cell
C=720
R=np.concatenate([np.linspace(4.5,10,8)[:-1],np.linspace(10,24,29)[:-1],np.linspace(24,34,10)[:-1],[35,38,41.5,45,49,53,57,61.5,66]])
def samp(b,r):
    n=r*np.cos(b)/110.9+lat0;e=r*np.sin(b)/92.2+lon0
    i=np.clip(((35-n)*3600).round().astype(int),0,A.shape[0]-1);j=np.clip(((e+119)*3600).round().astype(int),0,A.shape[1]-1);return A[i,j]
b=np.arange(C)*2*np.pi/C;out=np.zeros((len(R),C),np.float32)
for k,r in enumerate(R):
    lo=(R[k-1]+r)/2 if k else r;hi=(R[k+1]+r)/2 if k<len(R)-1 else r
    S=np.stack([samp(b+db*2*np.pi/C,np.full(C,rr)) for db in np.linspace(-.5,.5,5) for rr in np.linspace(lo,hi,7)])
    out[k]=0.3*S.mean(0)+0.7*np.percentile(S,92,axis=0)
Z=np.clip((out-0)/13,0,255).round().astype(np.uint8);print(Z.shape,out.max())
d=base64.b64encode(Z.tobytes()).decode()
open(sys.argv[2],'w').write("""/* The real mountains round Fontana, California, for the horizon of Inland Empire 500: heights above the sea, seen from the middle of the speedway (34.0886 N,
   117.5 W). `cols` directions, clockwise from north, by `ranges` kilometres away; one byte each, in steps of 13 m. Worked out from the public elevation data of
   the AWS Terrain Tiles (US Geological Survey 3DEP and SRTM). fontana.js turns it into mountains and says where it departs from the truth. */
globalThis.FontanaRange = { cols: %d, step: 13, ground: 342, ranges: %s,
  data: '%s' };
"""%(C,'['+', '.join(('%.2f'%r).rstrip('0').rstrip('.') for r in R)+']',d))
