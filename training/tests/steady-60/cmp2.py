import sys,glob,os
from PIL import Image, ImageChops
a,b=sys.argv[1:3]; worst=[]
for f in sorted(glob.glob(f'out/{a}/*.png')):
    A=Image.open(f).convert('RGB'); B=Image.open(f.replace(f'/{a}/',f'/{b}/')).convert('RGB'); d=ImageChops.difference(A,B); h=d.convert('L').histogram(); n=sum(h); worst.append((round(100*sum(h[24:])/n,3),os.path.basename(f),d.point(lambda v:255 if v>24 else 0).getbbox()))
worst.sort(reverse=True); print(*worst[:14],sep='\n'); print('identical-ish (<0.05%)',sum(w[0]<.05 for w in worst),'of',len(worst))
