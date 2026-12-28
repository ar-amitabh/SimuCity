"""Optional compliance UI regression: pip install playwright; npm install axe-core
outside the app; set AXE_PATH to axe.min.js and CHROMIUM_PATH if needed.
Run against the built, loopback-only simulator on port 8000.
"""

import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8000"


async def main():
    source = Path(os.environ["AXE_PATH"]).read_text(encoding="utf8")
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"),
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        page = await browser.new_page(
            viewport={"width": 320, "height": 900},
            reduced_motion="reduce",
            bypass_csp=True,
        )
        external = []
        errors = []

        async def prevent(route):
            external.append(route.request.url)
            await route.abort()

        await page.route("https://**/*", prevent)
        page.on("pageerror", lambda e: errors.append(str(e)))
        all_violations = []
        for path in [
            "/",
            "/compare.html",
            "/compare.html?demo",
            "/compare.html?validation",
            *[
                f"/compare.html?legal={x}"
                for x in ("privacy", "terms", "cookies", "refunds")
            ],
        ]:
            await page.goto(BASE + path)
            await page.locator("main h1").wait_for()
            if path == "/":
                await page.get_by_role("button", name="Pause", exact=True).wait_for()
            assert await page.evaluate("document.documentElement.scrollWidth") <= 321, (
                path
            )
            assert await page.evaluate(
                "({cookies:document.cookie,local:localStorage.length,session:sessionStorage.length})"
            ) == {"cookies": "", "local": 0, "session": 0}, path
            await page.keyboard.press("Tab")
            assert await page.locator(".skipLink").evaluate(
                "(el)=>el===document.activeElement"
            ), path
            await page.keyboard.press("Enter")
            assert await page.locator("#main-content").evaluate(
                "(el)=>el===document.activeElement"
            ), path
            await page.evaluate(source)
            result = await page.evaluate("""async () => {
              const r = await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
              return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
            }""")
            all_violations.extend((path, v) for v in result)
            print(path, result, flush=True)
        assert not external, external
        assert not errors, errors
        await page.goto(BASE + "/compare.html")
        assert not await page.get_by_label("Show live OpenStreetMap tiles").is_checked()
        assert not await page.get_by_label(
            "Enable live suggestions", exact=False
        ).is_checked()
        await page.get_by_label("Show live OpenStreetMap tiles").check()
        await page.wait_for_timeout(400)
        assert any("tile.openstreetmap.org" in url for url in external)
        await page.get_by_label("Show live OpenStreetMap tiles").uncheck()
        count = len(external)
        await page.wait_for_timeout(300)
        assert len(external) == count
        await page.get_by_role("button", name="Load roads").click()
        await page.get_by_text("Choose route and closures without the map").click()
        start = page.get_by_label("Start A", exact=True)
        end = page.get_by_label("Destination B", exact=True)
        await start.select_option(index=1)
        await end.select_option(index=1)
        segment = page.get_by_label("Road segment", exact=True)
        await segment.select_option(index=1)
        await page.get_by_role("button", name="Close selected segment").click()
        await page.get_by_role("button", name="Reopen selected segment").click()
        print(
            "Default no external requests/storage, skip links, tile toggle, and keyboard alternative PASS",
            flush=True,
        )
        await browser.close()
        assert not all_violations, all_violations


if __name__ == "__main__":
    asyncio.run(main())
