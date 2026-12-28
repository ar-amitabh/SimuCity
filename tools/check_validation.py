"""Browser smoke test for local CSV validation; run against built loopback app."""
import asyncio
import json
import os
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8000/compare.html?validation"
HEADER = "scenario,segment,start_s,end_s,metric,value\n"

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"), headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        page = await browser.new_page(viewport={"width":320,"height":900})
        requests, errors = [], []
        page.on("request", lambda r: requests.append(r.url))
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(BASE)
        await page.get_by_role("button", name="Load synthetic example").click()
        await page.get_by_text("7 matched measurements").wait_for()
        assert await page.evaluate("document.documentElement.scrollWidth") <= 321
        async with page.expect_download() as pending:
            await page.get_by_role("button", name="Download full comparison (JSON)").click()
        report = json.loads((await (await pending.value).path()).read_text())
        assert len(report["pairs"]) == 7
        assert "synthetic" in report["sources"]["observed"]
        await page.get_by_role("button", name="Clear data").click()
        await page.get_by_text("No comparison yet").wait_for()
        async def upload(label, content):
            await page.get_by_label(label).set_input_files({"name":"measurements.csv","mimeType":"text/csv","buffer":content.encode()})
        await upload("Observed measurements CSV", HEADER+"site,A_B,0,10,queue_vehicles,2")
        await upload("Simulated measurements CSV", HEADER+"site,A_B,0,10,queue_vehicles,3")
        await page.get_by_text("1 matched measurements").wait_for()
        await upload("Simulated measurements CSV", HEADER+"site,A_B,0,10,queue_vehicles,-3")
        await page.get_by_role("alert").wait_for()
        await page.get_by_text("No comparison yet").wait_for()
        await page.get_by_text("Use built-in recorded SUMO queues instead").click()
        await page.get_by_role("button", name="Use selected trial as simulation").click()
        await page.get_by_text("0 matched measurements").wait_for()
        assert len(requests) == 1, requests
        assert not errors, errors
        print("Validation: example, export, CSV upload, invalid input, recorded trial, no network requests PASS")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
