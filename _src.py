# 원본 행정경계 GeoJSON 확보 — srcdata/ 에 없으면 공개 저장소에서 다운로드.
import os, urllib.request
BASE="https://raw.githubusercontent.com/southkorea/southkorea-maps/master/kostat/2018/json"
FILES={"muni":"skorea-municipalities-2018-geo.json","emd":"skorea-submunicipalities-2018-geo.json"}
def src(kind):
    fn=FILES[kind]; path=os.path.join(os.path.dirname(os.path.abspath(__file__)),"srcdata",fn)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path),exist_ok=True)
        print(f"[src] 다운로드: {fn} …")
        urllib.request.urlretrieve(f"{BASE}/{fn}", path)
    return path
