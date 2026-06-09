from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844})  # 아이폰 크기
    pg.goto("http://localhost:8033/?m="+str(__import__("time").time()), wait_until="networkidle", timeout=30000)
    pg.wait_for_timeout(3500)
    pg.screenshot(path="prev_mobile.png", full_page=False)
    b.close()
print("done")
