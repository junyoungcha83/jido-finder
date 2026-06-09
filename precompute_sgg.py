import json, urllib.request, math, re

SRC="/Users/junyoungcha/realestate-workspace/mapo-40min-zone/skorea-municipalities-2018-geo.json"
muni=json.load(open(SRC))
SIDO={"11":"서울","23":"인천","31":"경기"}
REG_CITY={"과천시","광명시","의왕시","하남시"}
REG_GU={"성남시분당구","성남시수정구","성남시중원구","수원시영통구","수원시장안구","수원시팔달구","안양시동안구","용인시수지구"}

def rep_point(geom):
    polys=geom["coordinates"] if geom["type"]=="MultiPolygon" else [geom["coordinates"]]
    best=None;bn=-1
    for p in polys:
        r=p[0]
        if len(r)>bn:bn=len(r);best=r
    xs=[c[0] for c in best];ys=[c[1] for c in best]
    return round(sum(xs)/len(xs),5),round(sum(ys)/len(ys),5)

def pretty(name):
    if name and ("구" in name or "군" in name) and "시" in name:
        return name.replace("시","시 ",1)
    return name

centers=[]
for f in muni["features"]:
    code=str(f["properties"]["code"]); name=f["properties"]["name"]
    sido=SIDO.get(code[:2])
    if not sido: continue
    lng,lat=rep_point(f["geometry"])
    reg=(sido=="서울") or (name in REG_CITY) or (name in REG_GU)
    centers.append({"code":code,"name":name,"disp":pretty(name),"sido":sido,"lat":lat,"lng":lng,"reg":reg})

print("수도권 시군구:", len(centers), "개  (서울",sum(c['sido']=='서울' for c in centers),
      "/ 인천",sum(c['sido']=='인천' for c in centers),
      "/ 경기",sum(c['sido']=='경기' for c in centers),")")

# OSRM N×N 행렬 (전체 좌표 = sources=destinations). N<=100 이면 1콜.
coords=";".join(f"{c['lng']},{c['lat']}" for c in centers)
url=f"http://router.project-osrm.org/table/v1/driving/{coords}?annotations=duration"
req=urllib.request.Request(url,headers={"User-Agent":"jido-finder/1.0"})
res=json.load(urllib.request.urlopen(req,timeout=90))
assert res.get("code")=="Ok", res.get("code")
M=res["durations"]
print("행렬 크기:", len(M), "x", len(M[0]), "(N×N OK)")

# 분 단위 정수 행렬 (center index → dest index)
mat=[[ (round(M[i][j]/60) if M[i][j] is not None else None) for j in range(len(centers))] for i in range(len(centers))]
json.dump({"centers":centers,"matrix":mat}, open("data/sgg_matrix.json","w"), ensure_ascii=False)
print("✅ data/sgg_matrix.json 저장 (", len(json.dumps(mat)), "bytes 행렬)")
