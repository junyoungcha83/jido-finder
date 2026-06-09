import json, urllib.request, time, math

EMD="/Users/junyoungcha/realestate-workspace/mapo-40min-zone/skorea-submunicipalities-2018-geo.json"
sgg=json.load(open("data/sgg_matrix.json"))
centers=sgg["centers"]                      # 77 (index 공유)
emd=json.load(open(EMD))
SIDO={"11":"서울","23":"인천","31":"경기"}

def rep(geom):
    polys=geom["coordinates"] if geom["type"]=="MultiPolygon" else [geom["coordinates"]]
    best=None;bn=-1
    for p in polys:
        r=p[0]
        if len(r)>bn:bn=len(r);best=r
    xs=[c[0] for c in best];ys=[c[1] for c in best]
    return round(sum(xs)/len(xs),5),round(sum(ys)/len(ys),5)

# 시군구 code -> disp (소속 표기용)
sgg_disp={c["code"]:c["disp"] for c in centers}
dongs=[]
for f in emd["features"]:
    code=str(f["properties"]["code"]); sido=SIDO.get(code[:2])
    if not sido: continue
    sgg_code=code[:5]
    lng,lat=rep(f["geometry"])
    dongs.append({"code":code,"name":f["properties"]["name"],"sgg":sgg_code,
                  "sgg_disp":sgg_disp.get(sgg_code,""),"sido":sido,"lat":lat,"lng":lng})
print("수도권 동:", len(dongs))

def table(src_pts, dst_pts):
    coords=";".join(f"{p['lng']},{p['lat']}" for p in src_pts+dst_pts)
    S=len(src_pts)
    s=";".join(str(i) for i in range(S))
    d=";".join(str(i) for i in range(S,S+len(dst_pts)))
    url=f"http://router.project-osrm.org/table/v1/driving/{coords}?sources={s}&destinations={d}&annotations=duration"
    req=urllib.request.Request(url,headers={"User-Agent":"jido-finder/1.0"})
    return json.load(urllib.request.urlopen(req,timeout=90))["durations"]

# 행렬 초기화 [center][dong] = 분
mat=[[None]*len(dongs) for _ in centers]
SB,DB=20,80
calls=0
for si in range(0,len(centers),SB):
    src=centers[si:si+SB]
    for di in range(0,len(dongs),DB):
        dst=dongs[di:di+DB]
        D=table(src,dst); calls+=1
        for a,row in enumerate(D):
            for b,v in enumerate(row):
                mat[si+a][di+b]= round(v/60) if v is not None else None
        time.sleep(1.0)
    print(f"  센터 {si+len(src)}/{len(centers)} 완료 (누적 {calls}콜)")

for d in dongs: d.pop("lat",None); d.pop("lng",None)
json.dump({"dongs":dongs,"matrix":mat}, open("data/dong_matrix.json","w"), ensure_ascii=False)
import os
print(f"✅ data/dong_matrix.json ({round(os.path.getsize('data/dong_matrix.json')/1024)} KB) · 총 {calls}콜")
