import json
SRC="/Users/junyoungcha/realestate-workspace/mapo-40min-zone/skorea-municipalities-2018-geo.json"
muni=json.load(open(SRC))
SIDO={"11":"서울","23":"인천","31":"경기"}
REG_CITY={"과천시","광명시","의왕시","하남시"}
REG_GU={"성남시분당구","성남시수정구","성남시중원구","수원시영통구","수원시장안구","수원시팔달구","안양시동안구","용인시수지구"}
def pretty(name):
    if name and ("구" in name or "군" in name) and "시" in name: return name.replace("시","시 ",1)
    return name
def slim_ring(ring):
    out=[]; last=None
    for x,y in ring:
        p=[round(x,4),round(y,4)]
        if p!=last: out.append(p); last=p
    if len(out)<4: return None
    if out[0]!=out[-1]: out.append(out[0])
    return out
def slim_geom(geom):
    polys=geom["coordinates"] if geom["type"]=="MultiPolygon" else [geom["coordinates"]]
    newp=[]
    for poly in polys:
        rings=[]
        for ring in poly:
            r=slim_ring(ring)
            if r: rings.append(r)
        if rings: newp.append(rings)
    return {"type":"MultiPolygon","coordinates":newp}
feats=[]
for f in muni["features"]:
    code=str(f["properties"]["code"]); name=f["properties"]["name"]; sido=SIDO.get(code[:2])
    if not sido: continue
    reg=(sido=="서울") or (name in REG_CITY) or (name in REG_GU)
    feats.append({"type":"Feature",
        "properties":{"code":code,"name":name,"disp":pretty(name),"sido":sido,"reg":reg},
        "geometry":slim_geom(f["geometry"])})
out={"type":"FeatureCollection","features":feats}
json.dump(out,open("data/sgg.geojson","w"),ensure_ascii=False,separators=(",",":"))
import os
print("✅ data/sgg.geojson:", len(feats),"features,", round(os.path.getsize("data/sgg.geojson")/1024),"KB")
