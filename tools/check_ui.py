"""Optional UI smoke check with a running local simulator.

pip install playwright; playwright install chromium
python -m simucity.server  # in another terminal, after npm --prefix web run build
python tools/check_ui.py
Set CHROMIUM_PATH to use an installed Chromium executable.
"""

import asyncio
import os

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8000"
WIDTHS = (320, 375, 768, 1024, 1440, 1920)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"),
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        page = await browser.new_page(
            viewport={"width": 320, "height": 900}, reduced_motion="reduce"
        )
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.route("https://tile.openstreetmap.org/**", lambda r: r.abort())

        for label, path, selector in (
            ("Dashboard", "/", ".stats"),
            ("Street lab", "/compare.html", ".countryLabel"),
            ("SUMO explorer", "/compare.html?demo", ".transport"),
            ("Validation lab", "/compare.html?validation", ".validationInputs"),
        ):
            for width in WIDTHS:
                await page.set_viewport_size({"width": width, "height": 900})
                await page.goto(BASE + path)
                await page.locator(selector).first.wait_for()
                if label == "Dashboard":
                    await page.get_by_role(
                        "button", name="Pause", exact=True
                    ).wait_for()
                await page.wait_for_timeout(150)
                actual = await page.evaluate("document.documentElement.scrollWidth")
                assert actual <= width + 1, (label, width, actual)
                print(label, width, actual, flush=True)

        # Simulate deterministic Photon results, never hammer public services.
        hits = []

        async def photon(route):
            hits.append(route.request.url)
            await route.fulfill(
                json={
                    "features": [
                        {
                            "geometry": {"coordinates": [90.39, 23.75]},
                            "properties": {
                                "name": "Dhaka",
                                "countrycode": "BD",
                                "country": "Bangladesh",
                            },
                        },
                        {
                            "geometry": {"coordinates": [2.35, 48.85]},
                            "properties": {
                                "name": "Paris",
                                "countrycode": "FR",
                                "country": "France",
                            },
                        },
                    ]
                }
            )

        await page.route("https://photon.komoot.io/**", photon)
        await page.goto(BASE + "/compare.html")
        country = page.get_by_label("Search country")
        assert await country.input_value() == "BD"
        field = page.get_by_label("Place or coordinates", exact=True)
        await field.fill("Dhaka")
        await page.wait_for_timeout(475)
        assert not hits, "typing without optional suggestions must not send requests"
        await field.fill("")
        await page.get_by_label("Enable live suggestions", exact=False).check()
        await field.press_sequentially("Dhaka", delay=40)
        await page.get_by_role("button", name="Dhaka, Bangladesh").wait_for()
        assert len(hits) == 1 and "countrycode=BD" in hits[0]
        await country.select_option("FR")
        await page.get_by_role("button", name="Paris, France").click()
        assert "countrycode=FR" in hits[-1]
        assert "48.85000, 2.35000" in await page.locator("aside").inner_text()
        await field.fill("23.758, 90.389")
        await page.get_by_role(
            "button", name="Search for place or coordinates", exact=True
        ).click()
        await page.get_by_role("button", name="Load roads").click()
        await page.get_by_role("button", name="Change area").wait_for()
        assert "Farmgate" in await page.locator("aside").inner_text()
        print("Country, debounce, coordinates and saved roads: PASS", flush=True)

        # Use a fixed real API snapshot and reject a pending control request.
        response = await page.request.get(BASE + "/api/state")
        snapshot = await response.json()
        snapshot["paused"] = False

        async def state(route):
            await asyncio.sleep(0.5)
            await route.fulfill(json=snapshot)

        async def reject(route):
            await asyncio.sleep(0.6)
            await route.fulfill(status=409, json={"detail": "Control rejected in test"})

        await page.route("**/api/state", state)
        await page.route("**/api/control", reject)
        await page.goto(BASE)
        await page.locator("main[aria-busy=true]").wait_for()
        await page.get_by_role("button", name="Pause", exact=True).click()
        await page.get_by_role("button", name="Resume", exact=True).wait_for()
        await page.get_by_text("Control rejected in test").wait_for()
        await page.get_by_role("button", name="Pause", exact=True).wait_for()
        assert not errors, errors
        print("Dashboard skeleton and optimistic rollback: PASS", flush=True)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
