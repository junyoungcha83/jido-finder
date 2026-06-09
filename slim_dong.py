import json, os
EMD="/Users/junyoungcha/realestate-workspace/mapo-40min-zone/skorea-submunicipalities-2018-geo.json"
emd=json.load(open(EMD)); SIDO={"11":"서울","23":"인천","31":"경기"}
dm=json.load(open("data/dong_matrix.json"))
disp={d["code"]:d["sgg_disp"] for d in dm["dongs"]}

def slim_ring(ring,nd):
    out=[];last=None
    for x,y in ring:
        p=[round(x,nd),round(y,nd)]
        if p!=last: out.append(p);last=p
    if len(out)<4: return None
    if out[0]!=out[-1]: out.append(out[0])
    return out
def slim_geom(geom,nd):
    polys=geom["coordinates"] if geom["type"]=="MultiPolygon" else [geom["coordinates"]]
    np=[]
    for poly in polys:
        rings=[r for r in (slim_ring(rg,nd) for rg in poly) if r]
        if rings: np.append(rings)
    return {"type":"MultiPolygon","coordinates":np}

def build(nd):
    feats=[]
    for f in emd["features"]:
        code=str(f["properties"]["code"]); sido=SIDO.get(code[:2])
        if not sido: continue
        feats.append({"type":"Feature","properties":{
            "code":code,"name":f["properties"]["name"],"sgg":code[:5],
            "sgg_disp":disp.get(code,""),"sido":sido},
            "geometry":slim_geom(f["geometry"],nd)})
    return {"type":"FeatureCollection","features":feats}

# 4자리 시도 → 너무 크면 3자리
out=build(4); json.dump(out,open("data/dong.geojson","w"),ensure_ascii=False,separators=(",",":"))
sz=os.path.getsize("data/dong.geojson")/1024/1024
print(f"4자리: {len(out['features'])} feats, {sz:.1f} MB")
if sz>3.0:
    out=build(3); json.dump(out,open("data/dong.geojson","w"),ensure_ascii=False,separators=(",",":"))
    sz=os.path.getsize("data/dong.geojson")/1024/1024
    print(f"→ 3자리로 축소: {sz:.1f} MB")
