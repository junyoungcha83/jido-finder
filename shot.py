from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1280,"height":860})
    pg.goto("http://localhost:8033/", wait_until="networkidle", timeout=30000)
    pg.wait_for_timeout(3500)
    pg.screenshot(path="preview_sgg.png")        # 기본(시군구, 자동확대)
    pg.select_option("#unitSel","dong")          # 동 단위로 전환
    pg.wait_for_timeout(4000)                     # 동 데이터 로드+렌더
    pg.screenshot(path="preview_dong.png")
    b.close()
print("✅ 스크린샷 2장 저장")
