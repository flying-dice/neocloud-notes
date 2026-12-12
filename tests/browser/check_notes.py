"""Notes acceptance checks in Chromium and WebKit against the assembled browser assets."""

import argparse
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from board import Board, LONG_BODY, LONG_TITLE, NOW, serve


DEVICES = {"ipad-13": (1032, 1376), "ipad-11": (834, 1210), "phone": (402, 874),
           "minimum": (360, 420)}


class BrowserChecks(unittest.TestCase):
    def setUp(self):
        self.board = Board()
        self.url = self.enterContext(serve(options.public_dir, self.board))
        context = browser.new_context(locale="en-US", timezone_id="UTC", has_touch=True,
                                      reduced_motion="reduce")
        self.addCleanup(context.close)
        self.page = context.new_page()
        self.page.clock.set_fixed_time(NOW)
        self.page.set_default_timeout(3500)
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("response", lambda response: self.errors.append(f"{response.status} {response.url}")
                     if response.status >= 400 and "/api/" not in response.url else None)
        origin = re.escape(f"http://{urlsplit(self.url).netloc}/")
        context.route(re.compile(rf"^(?!{origin})https?://"), self.reject_external)

    def tearDown(self):
        self.assertEqual(self.errors, [], "Browser, missing asset or external asset errors")

    def reject_external(self, route):
        self.errors.append(f"External asset: {route.request.url}")
        route.abort()

    def open(self, device="ipad-13", theme="light"):
        width, height = DEVICES[device]
        self.page.set_viewport_size(dict(width=width, height=height))
        self.page.emulate_media(color_scheme=theme)
        self.page.goto(self.url)

    def control(self, name, *, exact=True):
        return (self.page.get_by_role("button", name=name, exact=exact)
                .or_(self.page.get_by_role("link", name=name, exact=exact)))

    def visible_control(self, name, *, exact=True):
        return self.control(name, exact=exact).filter(visible=True)

    def row(self, title):
        return self.visible_control(re.compile("^" + re.escape(title)), exact=False)

    def textbox(self, name):
        return self.page.get_by_role("textbox", name=name, exact=True)

    def search(self):
        return (self.page.get_by_role("searchbox", name="Search notes", exact=True)
                .or_(self.textbox("Search notes")))

    def tap(self, name, *, exact=True):
        self.visible_control(name, exact=exact).tap()

    def action(self, name):
        self.tap("Note actions")
        self.tap(name)

    def feedback(self, message):
        # The app also announces the message in a visually hidden live region.
        return self.page.locator("#toast").get_by_text(message, exact=True).filter(visible=True)

    def assert_no_overflow(self):
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"),
                             self.page.viewport_size["width"])

    def capture(self, name):
        if options.screenshots:
            self.page.evaluate("document.fonts.ready")
            self.page.screenshot(path=options.screenshots / f"{options.browser}-{name}.png",
                                 animations="disabled")

    def test_mount_entry_paths_preserve_query_and_fragment(self):
        mount = urlsplit(self.url).path
        paths = []

        def track(request):
            if request.resource_type in ("stylesheet", "script", "fetch"):
                paths.append(urlsplit(request.url).path)

        self.page.on("request", track)
        required = {mount + "api/board"}
        entries = (("alias", self.url.rstrip("/"), self.url), ("canonical", self.url, self.url),
                   ("file", self.url + "index.html", self.url + "index.html"))
        for name, address, expected in entries:
            with self.subTest(address=address):
                suffix = f"?review={name}#notes"
                paths.clear()
                response = self.page.goto(address + suffix, wait_until="commit")
                self.assertIsNotNone(response)
                self.assertEqual(response.status, 200)
                self.assertIsNone(response.request.redirected_from)
                expect(self.page).to_have_url(expected + suffix)
                expect(self.page.get_by_test_id("notes-note-2")).to_be_visible()
                self.assertTrue(required <= set(paths), paths)
                for kind in ("js", "css"):
                    self.assertTrue(any(re.fullmatch(re.escape(mount) + r"assets/[^/]+\." + kind, path)
                                        for path in paths), paths)
                self.assertTrue(all(path.startswith(mount) for path in paths), paths)

    def test_keyboard_focus_follows_folders_across_breakpoint(self):
        self.open("ipad-11")
        expect(self.page.get_by_test_id("notes-note-2")).to_be_visible()
        opener = self.page.get_by_test_id("notes-folders-open")
        close = self.page.get_by_test_id("notes-folders-close")
        heading = self.page.get_by_test_id("notes-folders").get_by_role("heading", name="Folders", exact=True)

        opener.press("Enter")
        expect(heading).to_be_focused()
        close.press("Enter")
        expect(opener).to_be_focused()

        width, height = DEVICES["ipad-13"]
        self.page.set_viewport_size(dict(width=width, height=height))
        expect(heading).to_be_focused()
        width, height = DEVICES["ipad-11"]
        self.page.set_viewport_size(dict(width=width, height=height))
        expect(opener).to_be_focused()

        detail = self.page.get_by_test_id("notes-detail").get_by_role("heading", level=2)
        back = self.page.get_by_test_id("notes-back")
        for destination in ("ipad-11", "ipad-13"):
            self.open("phone")
            self.row("Project brief").press("Enter")
            expect(detail).to_be_focused()
            back.focus()
            width, height = DEVICES[destination]
            self.page.set_viewport_size(dict(width=width, height=height))
            expect(detail).to_be_focused()

    def test_fleet_adaptive_panes_and_appearances(self):
        for device in DEVICES:
            for theme in ("light", "dark"):
                with self.subTest(device=device, theme=theme):
                    self.open(device, theme)
                    row = self.row("Project brief")
                    expect(row).to_be_visible()
                    expect(self.page.get_by_role("heading", name="Pinned")).to_be_visible()
                    expect(self.search()).to_be_visible()
                    expect(self.row("Recently Deleted")).to_have_count(int(device == "ipad-13"))
                    self.assert_no_overflow()
                    self.capture(f"{device}-{theme}-list")
                    row.tap()
                    editor = self.textbox("Note title")
                    expect(editor).to_have_value("Project brief")
                    box = editor.bounding_box()
                    self.assertIsNotNone(box)
                    if device.startswith("ipad"):
                        self.assertLess(row.bounding_box()["x"], box["x"])
                    else:
                        expect(self.visible_control(re.compile("^Back to"), exact=False)).to_be_visible()
                    self.assert_no_overflow()
                    self.capture(f"{device}-{theme}-detail")
                    for tag in ("ui-window", "ui-search-text-field", "ui-image-view"):
                        self.assertTrue(self.page.evaluate("tag => !!customElements.get(tag)", tag),
                                        f"Fleet UIKit component {tag} did not register")
                        self.assertGreater(self.page.locator(tag).count(), 0)

    def test_reference_layout_and_toolbar_geometry(self):
        self.board.use_approved_layout()
        self.page.clock.set_fixed_time(NOW.replace(hour=9, minute=41))
        for label, width, height in (
            ("desktop", 1280, 900), ("ipad", 1032, 1352),
            ("tablet", 834, 1210), ("landscape", 874, 402), ("iphone", 402, 815),
        ):
            for theme in ("light", "dark"):
                with self.subTest(width=width, theme=theme):
                    self.page.set_viewport_size(dict(width=width, height=height))
                    self.page.emulate_media(color_scheme=theme)
                    self.page.goto(self.url)
                    note = self.page.get_by_test_id("notes-note-1")
                    expect(note).to_be_visible()
                    expect(self.page.get_by_test_id("notes-search")).to_be_visible()
                    if width >= 700:
                        expect(self.textbox("Note title")).to_have_value("Launch demo notes")
                        # The review's N7: the title is a 44 pt target.
                        self.assertGreaterEqual(self.textbox("Note title").bounding_box()["height"], 44)
                    if width >= 900:
                        # The card's 225 and 320 at 1032, scaled with the window (product owner, 13 December).
                        primary, middle = width * 225 / 1032, width * 320 / 1032
                        sidebar = self.page.get_by_test_id("notes-folders").bounding_box()
                        notes = self.page.get_by_test_id("notes-list").bounding_box()
                        detail = self.page.get_by_test_id("notes-detail").bounding_box()
                        self.assertAlmostEqual(sidebar["width"], primary, delta=1)
                        self.assertAlmostEqual(notes["width"], middle, delta=1)
                        self.assertAlmostEqual(detail["x"], primary + middle, delta=1)
                        if width == 1032:
                            self.assertAlmostEqual(sidebar["width"], 225, delta=1)
                            self.assertAlmostEqual(detail["x"], 545, delta=1)
                        toolbar_ids = ("notes-compose", "notes-actions")
                    else:
                        if width < 700:
                            expect(self.page.get_by_test_id("notes-detail")).to_be_hidden()
                        toolbar_ids = ("notes-compose", "notes-folders-open")
                    for test_id in toolbar_ids:
                        control = self.page.get_by_test_id(test_id)
                        target = control.bounding_box()
                        glyph = control.locator("ui-image-view").bounding_box()
                        self.assertGreaterEqual(target["width"], 44)
                        self.assertGreaterEqual(target["height"], 44)
                        for axis, side in (("x", "width"), ("y", "height")):
                            self.assertAlmostEqual(
                                target[axis] + target[side] / 2,
                                glyph[axis] + glyph[side] / 2,
                                delta=2,
                            )
                    self.capture(f"reference-{label}-{theme}")

    def test_phone_list_scrolls_above_floating_footer(self):
        self.board.use_approved_layout()
        self.page.clock.set_fixed_time(NOW.replace(hour=9, minute=41))
        for width, height in ((402, 815), (360, 420)):
            for theme in ("light", "dark"):
                with self.subTest(width=width, height=height, theme=theme):
                    self.page.set_viewport_size(dict(width=width, height=height))
                    self.page.emulate_media(color_scheme=theme)
                    self.page.goto(self.url)
                    scroller = self.page.get_by_test_id("notes-scroll")
                    last = self.page.get_by_test_id("notes-note-6")
                    expect(last).to_be_visible()
                    scroller.evaluate("list => { list.scrollTop = list.scrollHeight; }")
                    self.page.wait_for_function("() => new Promise(requestAnimationFrame).then(() => true)")
                    last_box = last.bounding_box()
                    for test_id in ("notes-count", "notes-compose"):
                        self.assertLessEqual(last_box["y"] + last_box["height"],
                                             self.page.get_by_test_id(test_id).bounding_box()["y"] + 0.5, test_id)
                    self.capture(f"phone-{width}-{theme}-list-end")
                    last.tap()
                    expect(self.textbox("Note title")).to_have_value("Gift ideas")
                    self.assert_no_overflow()

    def test_short_desktop_list_scrolls_above_footer(self):
        self.board.use_approved_layout()
        self.page.clock.set_fixed_time(NOW.replace(hour=9, minute=41))
        for height in (900, 640):
            for theme in ("light", "dark"):
                with self.subTest(height=height, theme=theme):
                    self.page.set_viewport_size(dict(width=1280, height=height))
                    self.page.emulate_media(color_scheme=theme)
                    self.page.goto(self.url)
                    expect(self.page.get_by_test_id("notes-note-1")).to_have_attribute("aria-current", "true")

                    scroller = self.page.get_by_test_id("notes-scroll")
                    footer = self.page.get_by_test_id("notes-toolbar")
                    count = self.page.get_by_test_id("notes-count")
                    last = self.page.get_by_test_id("notes-note-6")
                    expect(count).to_have_text("6 Notes")

                    scroll_box = scroller.bounding_box()
                    scroll_bottom = scroll_box["y"] + scroll_box["height"]
                    footer_box = footer.bounding_box()
                    self.assertLessEqual(scroll_bottom, footer_box["y"])
                    self.assertLessEqual(scroll_bottom, count.bounding_box()["y"])

                    last.scroll_into_view_if_needed()
                    # At 640 the six notes overflow the list, which scrolls the last one into view.
                    overflows = scroller.evaluate("list => list.scrollHeight > list.clientHeight")
                    if height == 640:
                        self.assertTrue(overflows)
                        self.assertGreater(scroller.evaluate("list => list.scrollTop"), 0)
                    last_box = last.bounding_box()
                    self.assertGreaterEqual(last_box["y"], scroll_box["y"])
                    self.assertLessEqual(last_box["y"] + last_box["height"], scroll_bottom + 1)
                    self.assertEqual(footer.bounding_box(), footer_box)
                    self.capture(f"desktop-{height}-{theme}-list-end")

                    last.tap()
                    expect(last).to_have_attribute("aria-current", "true")
                    self.assert_no_overflow()

    def test_rotating_preserves_note_and_folder_navigation(self):
        self.open("phone")
        self.page.get_by_test_id("notes-note-2").tap()
        title = self.textbox("Note title")
        expect(title).to_have_value("Project brief")
        for width, height in ((699, 815), (700, 815), (874, 402), (899, 800), (900, 800)):
            with self.subTest(width=width):
                self.page.set_viewport_size(dict(width=width, height=height))
                expect(title).to_have_value("Project brief")
                for test_id, minimum in (("notes-list", 700), ("notes-folders", 900)):
                    pane = expect(self.page.get_by_test_id(test_id))
                    if width >= minimum:
                        pane.to_be_visible()
                    else:
                        pane.to_be_hidden()
                self.assert_no_overflow()
        self.page.set_viewport_size(dict(width=834, height=1210))
        self.page.get_by_test_id("notes-folders-open").tap()
        expect(self.page.get_by_test_id("notes-folders-scrim")).to_be_visible()
        self.page.get_by_test_id("notes-folder-2").tap()
        expect(self.page.get_by_test_id("notes-folders")).to_be_hidden()
        expect(self.page.get_by_test_id("notes-note-2")).to_be_visible()

    def test_compact_search_across_folders_and_back(self):
        self.open("minimum")
        self.tap("Show Folders")
        self.row("Notes,").tap()
        expect(self.row("Project brief")).to_have_count(0)
        self.search().fill("COFFEE design")
        expect(self.page.get_by_text("Results from all folders", exact=True)).to_be_visible()
        expect(self.row("Archived coffee")).to_have_count(0)
        expect(self.row("Project brief")).to_have_accessible_name(re.compile("Work"))
        self.row("Project brief").tap()
        expect(self.textbox("Note text")).to_have_value("Design and coffee")
        self.tap(re.compile("^Back to"), exact=False)
        expect(self.search()).to_be_visible()
        self.search().fill("unmatched" * 11)
        expect(self.page.get_by_text("No Results", exact=True)).to_be_visible()
        self.assert_no_overflow()

    def test_compact_keyboard_moves_focus_on_open_and_back(self):
        self.open("minimum")
        self.row("Project brief").press("Enter")
        detail = self.page.get_by_role("heading", name="Note", exact=True)
        expect(detail).to_be_focused()
        self.visible_control(re.compile("^Back to"), exact=False).press("Enter")
        expect(self.page.get_by_role("heading", name="All Notes", exact=True)).to_be_focused()
        expect(self.row("Project brief")).to_be_visible()

    def test_compose_autosaves_and_survives_reload(self):
        self.open("minimum")
        self.page.get_by_test_id("notes-compose").tap()
        title = self.textbox("Note title")
        expect(title).to_be_focused()
        title.fill("Captured thought")
        body = self.textbox("Note text")
        with self.page.expect_response(lambda r: r.request.method == "PUT" and r.ok and
                                       r.request.post_data_json["text"] == "Captured thought\nKeep this"):
            body.fill("Keep this")
        self.page.reload()
        self.row("Captured thought").tap()
        expect(title).to_have_value("Captured thought")
        expect(body).to_have_value("Keep this")

    def test_long_content_wraps_and_viewport_allows_zoom(self):
        self.open("minimum")
        self.row(LONG_TITLE[:120]).tap()
        expect(self.textbox("Note title")).to_have_value(LONG_TITLE)
        body = self.textbox("Note text")
        expect(body).to_have_value(LONG_BODY)
        self.assert_no_overflow()
        dimensions = body.evaluate("(field) => [field.scrollWidth, field.clientWidth]")
        self.assertLessEqual(dimensions[0], dimensions[1] + 1)
        viewport = self.page.locator('meta[name="viewport"]').get_attribute("content") or ""
        self.assertNotRegex(viewport, r"user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b")

    def test_pin_move_trash_and_recover(self):
        self.open()
        self.row("Project brief").tap()
        self.action("Pin note")
        expect(self.row("Project brief")).to_have_accessible_name(re.compile("pinned", re.I))
        self.action("Move to folder")
        move_menu = self.page.get_by_role("dialog", name="Move to folder")
        expect(move_menu.get_by_role("button", name="Work")).to_have_attribute("aria-current", "true")
        move_menu.get_by_role("button", name="Notes", exact=True).tap()
        expect(self.feedback("Moved to Notes")).to_be_visible()
        expect(self.textbox("Note title")).to_have_value("Project brief")
        self.action("Delete note")
        expect(self.feedback("Note deleted")).to_be_visible()
        self.row("Recently Deleted").tap()
        self.row("Project brief").tap()
        expect(self.textbox("Note text")).to_have_count(0)
        self.tap("Recover note")
        expect(self.feedback("Recovered to Notes")).to_be_visible()
        self.row("All Notes").tap()
        expect(self.row("Project brief")).to_be_visible()
        expect(self.row("Project brief")).not_to_have_accessible_name(re.compile("pinned", re.I))

    def test_new_folder_sheet_supports_escape_and_keyboard_submit(self):
        self.open("minimum")
        self.tap("Show Folders")
        self.tap("New Folder")
        name = self.textbox("Folder name")
        expect(name).to_be_visible()
        name.fill("Discarded folder")
        name.press("Escape")
        expect(name).to_have_count(0)
        self.tap("New Folder")
        name.fill("Research")
        name.press("Enter")
        expect(name).to_have_count(0)
        expect(self.page.get_by_role("heading", name="Research", exact=True)).to_be_visible()
        self.tap("Show Folders")
        self.row("Work,").tap()
        expect(self.row("Project brief")).to_be_visible()
        self.assert_no_overflow()

    def test_failed_save_retains_draft_and_retry(self):
        self.open()
        self.row("Project brief").tap()
        self.board.refuse_saves = True
        body = self.textbox("Note text")
        body.fill("Draft kept while offline")
        retry = self.visible_control("Try Saving Again")
        expect(retry).to_be_visible()
        self.row("Grocery list").tap()
        expect(body).to_have_value("Draft kept while offline")
        expect(self.textbox("Note title")).to_have_value("Project brief")
        self.capture("refused-save")
        self.board.refuse_saves = False
        retry.tap()
        expect(retry).to_have_count(0)
        self.page.reload()
        self.row("Project brief").tap()
        expect(body).to_have_value("Draft kept while offline")

    def test_navigation_waits_for_newest_text_during_a_save(self):
        self.open()
        self.row("Project brief").tap()
        body = self.textbox("Note text")
        self.board.held_text = "Project brief\nFirst draft"
        try:
            with self.page.expect_request(lambda request: request.method == "PUT"):
                body.fill("First draft")
            self.row("Grocery list").tap()
            body.fill("Newest draft")
        finally:
            self.board.release_save.set()
        expect(self.textbox("Note title")).to_have_value("Grocery list")
        self.page.reload()
        self.row("Project brief").tap()
        expect(body).to_have_value("Newest draft")

    def test_failed_load_has_one_retry(self):
        self.board.refuse_load = True
        self.open("minimum")
        retry = self.visible_control("Try Again")
        expect(retry).to_have_count(1)
        self.board.refuse_load = False
        retry.tap()
        expect(retry).to_have_count(0)
        expect(self.row("Project brief")).to_be_visible()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--browser-executable", type=Path)
    parser.add_argument("--public-dir", type=Path, default=Path(__file__).resolve().parents[2] / "app/public")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("tests", nargs="*", help="Optional unittest test names")
    options = parser.parse_args()
    with sync_playwright() as playwright:
        browser = getattr(playwright, options.browser).launch(executable_path=options.browser_executable)
        unittest.main(argv=[__file__, "-v", *options.tests])
