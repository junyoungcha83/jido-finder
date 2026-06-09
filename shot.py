from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1280,"height":900})
    pg.goto("http://localhost:8033/?x="+str(__import__("time").time()), wait_until="networkidle", timeout=30000)
    pg.wait_for_timeout(3500)
    pg.screenshot(path="prev_list.png")                  # 기본: 포함 시군구 목록
    pg.fill("#regionSearch","강남"); pg.wait_for_timeout(600)
    pg.screenshot(path="prev_search.png")                # 검색: 강남(규제) 포함여부
    pg.fill("#regionSearch",""); pg.select_option("#unitSel","dong"); pg.wait_for_timeout(4000)
    pg.screenshot(path="prev_dong.png")                  # 동 트리
    b.close()
print("done")
