"""Browser regression for B4UBoard's Midnight surfaces.

Build with sh build-vercel.sh, then run python tests/test_midnight.py with
Playwright and Chromium installed. CHROMIUM_PATH can select a system Chromium.
"""
import functools
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_surface(page, surface, label):
    card = page.locator(surface).first
    text = card.locator(label).first
    expect(text).to_be_visible()
    bg, image = card.evaluate("el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backgroundImage]")
    fg = text.evaluate("el => getComputedStyle(el).webkitTextFillColor || getComputedStyle(el).color")

    def luminance(color):
        assert color.startswith('rgb('), color
        rgb = [int(n) / 255 for n in color[4:-1].split(',')]
        linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
        return sum(x * y for x, y in zip(linear, (.2126, .7152, .0722)))

    # A pale gradient can hide an otherwise dark background color.
    assert image == 'none', (surface, image)
    dark, light = luminance(bg), luminance(fg)
    assert dark < .15 and (light + .05) / (dark + .05) >= 4.5, (surface, label, bg, fg)


def check_viewport(browser, url, width):
    page = browser.new_page(viewport={'width': width, 'height': 850}, reduced_motion='reduce')
    page.add_init_script("localStorage.setItem('b4u-campus-atmosphere', 'midnight')")
    page.goto(url)
    page.get_by_role('button', name='Tiếp tục với chế độ khách demo').click()
    page.get_by_role('button', name='Khám phá ứng dụng').click()

    def navigate(view):
        page.locator(f'#bbx-main-sidebar .bbf-nav [data-nav="{view}"]').dispatch_event('click')

    navigate('routes')
    check_surface(page, '#bbx-routes .u19-card', 'h3')
    check_surface(page, '#bbx-routes .u19-meta > div', 'small')
    gallery = page.locator('#u19-routes-gallery summary').first
    gallery.focus()
    gallery.press('Enter')
    check_surface(page, '#bbx-routes .bbx9-backup', 'h2')

    navigate('journey')
    check_surface(page, '#mis-journey .mis-empty', 'h2')
    check_surface(page, '#mis-journey .sw-ghost-pass', 'p')
    page.evaluate("B4UMISStudent.open('decision', 'unknown')")
    expect(page.locator('.sw-corridor button[data-sw-pick="R2"]')).to_be_disabled()
    page.evaluate("B4UMISStudent.open('decision', 'base')")
    choose_a = page.locator('.sw-corridor button[data-sw-pick="R1"]')
    choose_a.focus()
    choose_a.press('Enter')
    expect(choose_a).to_have_attribute('aria-pressed', 'true')
    expect(choose_a).to_be_focused()
    page.locator('#mis-results [data-mis-action="save"]').click()
    expect(page.locator('#mis-journey [data-role="main"]')).to_have_attribute('data-trip', 'R1')
    check_surface(page, '#mis-journey .mis-saved-meta', 'dt')

    navigate('operations')
    check_surface(page, '#bbx-operations .ops-chain-sample', 'strong')
    page.locator('.ops-tabs [data-value="manager"]').click()
    check_surface(page, '#bbx-operations .ops-metric', 'h2')
    check_surface(page, '#bbx-operations .ops-alert', 'p')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'dist'
    assert (root / 'index.html').exists(), 'Run sh build-vercel.sh first'
    handler = functools.partial(StaticFiles, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                for width in (390, 1280):
                    check_viewport(browser, f'http://127.0.0.1:{server.server_port}', width)
                    print(f'Midnight surfaces, saved journey and keyboard route selection passed at {width}px')
                browser.close()
        finally:
            server.shutdown()
