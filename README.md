# 지도찾기 (jido-finder)

중심지역에서 **차로 N분 이내** 도달 권역을 수도권 지도에 색으로 표시하는 PWA.

- 라이브: https://jido-finder.pages.dev/
- 좌: Leaflet 지도 / 우: 옵션(중심지역·소요시간 10~120분·출발시간 4종·색기준 단위 시도/시군구/동)
- 출발시간은 OSRM free-flow 주행시간에 시나리오 보정계수 적용
  (평일06 ×1.0 · 주말06 ×1.0 · 주말14 ×1.2 · 평일14 ×1.45)
- 2026 규제지역은 빨간 점선 테두리로 표시

## 구조
```
index.html · assets/{app.js,app.css,icon.svg} · sw.js · manifest.webmanifest
data/  sgg_matrix.json  sgg.geojson         # 시군구 행렬·경계
       dong_matrix.json dong.geojson        # 읍면동 행렬·경계(동 선택 시 지연 로드)
*.py   precompute_sgg / slim_geojson / dong_precompute / slim_dong  # 데이터 생성(OSRM)
```

## 데이터 재생성
행정경계: southkorea-maps(2018) 시군구/읍면동 GeoJSON.
주행시간: OSRM 공개 라우팅 table API (free-flow). `*.py` 참고.

## 배포 (Cloudflare Pages)
```
rm -rf dist && mkdir -p dist/assets dist/data
cp index.html manifest.webmanifest sw.js dist/ && cp assets/* dist/assets/ && cp data/*.json data/*.geojson dist/data/
wrangler pages deploy dist --project-name=jido-finder --branch=main
```
