#!/usr/bin/env python3
"""Record a scroll-through demo of the Peony redesign."""

from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "demo"
OUT.mkdir(exist_ok=True)
VIDEO_DIR = OUT / "raw"
VIDEO_DIR.mkdir(exist_ok=True)
BASE = "http://127.0.0.1:8765"
W, H = 1440, 900


def wait_ready(page, ms=4500):
    page.wait_for_timeout(ms)
    page.wait_for_function(
        "() => document.documentElement.classList.contains('lenis') "
        "&& !!window.__lenis && !!document.querySelector('canvas.webgl')"
    )
    page.wait_for_timeout(800)


def scroll_to(page, y, settle=1800):
    page.evaluate(
        """(y) => {
          const l = window.__lenis;
          if (l) l.scrollTo(y, { immediate: false, duration: 1.35 });
          else window.scrollTo({ top: y, behavior: 'smooth' });
        }""",
        y,
    )
    page.wait_for_timeout(settle)


def section_y(page, sel):
    return page.evaluate(
        """(sel) => {
          const el = document.querySelector(sel);
          if (!el) return 0;
          return el.getBoundingClientRect().top + window.scrollY;
        }""",
        sel,
    )


def pin_range(page, cls):
    return page.evaluate(
        """(cls) => {
          const st = (window.ScrollTrigger && ScrollTrigger.getAll()) || [];
          const hit = st.find(s => s.pin && s.trigger && s.trigger.classList.contains(cls));
          return hit ? { start: hit.start, end: hit.end } : null;
        }""",
        cls,
    )


def record_home(page):
    page.goto(f"{BASE}/index.html?demo=1", wait_until="networkidle")
    wait_ready(page)

    # linger on hero
    page.wait_for_timeout(2800)

    # science
    scroll_to(page, section_y(page, "#why") - 40, 2200)
    page.wait_for_timeout(900)

    # product pin mid → end
    pd = pin_range(page, "pd")
    if pd:
        mid = pd["start"] + (pd["end"] - pd["start"]) * 0.45
        scroll_to(page, mid, 2400)
        page.wait_for_timeout(700)
        scroll_to(page, pd["end"] - 20, 2200)
        page.wait_for_timeout(900)
    else:
        scroll_to(page, section_y(page, "#peofenac"), 2200)

    # network / globe
    scroll_to(page, section_y(page, "#network") - 20, 2400)
    page.wait_for_timeout(1100)

    # partners horizontal mid
    partners = pin_range(page, "partners")
    if partners:
        mid = partners["start"] + (partners["end"] - partners["start"]) * 0.4
        scroll_to(page, mid, 2600)
        page.wait_for_timeout(900)
        scroll_to(page, partners["end"] - 20, 2200)
    else:
        scroll_to(page, section_y(page, "#partners"), 2200)

    # founder
    scroll_to(page, section_y(page, ".founder") + 80, 2200)
    page.wait_for_timeout(1000)

    # cta
    scroll_to(page, section_y(page, ".cta") - 40, 2000)
    page.wait_for_timeout(800)

    # contact
    scroll_to(page, section_y(page, "#contact") - 20, 2200)
    page.wait_for_timeout(1100)

    # footer
    scroll_to(page, page.evaluate("() => document.documentElement.scrollHeight"), 2200)
    page.wait_for_timeout(1400)


def record_products(page):
    page.goto(f"{BASE}/products.html?demo=1", wait_until="networkidle")
    wait_ready(page)
    page.wait_for_timeout(1800)
    scroll_to(page, section_y(page, ".product-detail") - 40, 2000)
    page.wait_for_timeout(900)
    scroll_to(page, section_y(page, ".catalogue") - 40, 2000)
    page.wait_for_timeout(900)
    scroll_to(page, page.evaluate("() => document.documentElement.scrollHeight"), 2000)
    page.wait_for_timeout(1000)


def record_about(page):
    page.goto(f"{BASE}/about.html?demo=1", wait_until="networkidle")
    wait_ready(page)
    page.wait_for_timeout(1800)
    scroll_to(page, section_y(page, ".about-split") - 40, 2000)
    page.wait_for_timeout(900)
    scroll_to(page, section_y(page, ".founder") - 20, 2000)
    page.wait_for_timeout(900)
    scroll_to(page, page.evaluate("() => document.documentElement.scrollHeight"), 2000)
    page.wait_for_timeout(1000)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=[
                "--use-gl=angle",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
            ],
        )
        context = browser.new_context(
            viewport={"width": W, "height": H},
            device_scale_factor=1,
            record_video_dir=str(VIDEO_DIR),
            record_video_size={"width": W, "height": H},
        )
        page = context.new_page()

        record_home(page)
        home_vid = Path(page.video.path())

        page.close()
        context.close()
        browser.close()

        target = OUT / "peony-demo.webm"
        if target.exists():
            target.unlink()
        home_vid.replace(target)
        print(f"RAW {target} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
