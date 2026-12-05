import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


def verify_demo(url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CYBERTWIN_CHROMIUM")
        )
        context = browser.new_context(viewport={"width": 390, "height": 844})
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url, wait_until="domcontentloaded")
        score = page.locator("#demo-score")
        expect(score).to_have_text("63 / 100")

        email = page.get_by_role("button", name="Email account", exact=True)
        email.focus()
        email.press("Enter")
        expect(email).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#demo-detail")).to_contain_text("Adds 30 points")

        mfa = page.locator('[data-action="mfa"]')
        mfa.check()
        expect(score).to_have_text("33 / 100")
        remaining = page.locator("#demo-priorities li")
        expect(remaining.first).to_contain_text("Set a unique forum password")

        with page.expect_download() as download_event:
            page.get_by_role("button", name="Download report").click()
        download = download_event.value
        assert download.suggested_filename == "cybertwin-demo-report.txt"
        report = Path(download.path()).read_text(encoding="utf-8")
        assert "Current score: 33/100" in report
        assert "Completed actions\n- Enable email MFA" in report
        assert "Set a unique forum password (23 points)" in report

        page.reload(wait_until="domcontentloaded")
        expect(mfa).to_be_checked()
        expect(score).to_have_text("33 / 100")

        mfa.uncheck()
        expect(score).to_have_text("63 / 100")
        for signal in ("mfa", "password", "contact"):
            page.locator(f'[data-action="{signal}"]').check()
        expect(score).to_have_text("0 / 100")
        expect(remaining).to_have_count(0)

        page.get_by_role("button", name="Reset example").click()
        expect(score).to_have_text("63 / 100")
        expect(remaining).to_have_count(3)
        expect(page.get_by_role("button", name="Alex Rivera")).to_have_attribute(
            "aria-pressed", "true"
        )
        page.reload(wait_until="domcontentloaded")
        expect(mfa).not_to_be_checked()
        expect(score).to_have_text("63 / 100")

        fingerprint = page.locator("#media-result")
        page.get_by_role("button", name="Try identical samples").click()
        expect(fingerprint).to_have_text(
            "Built-in samples. Fingerprints match. Both files have the same bytes."
        )
        page.get_by_role("button", name="Try a one-byte edit").click()
        expect(fingerprint).to_contain_text("Built-in samples. Fingerprints differ.")

        reference = {"name": "reference.txt", "mimeType": "text/plain", "buffer": b"known bytes"}
        page.locator("#media-reference").set_input_files(reference)
        candidate = page.locator("#media-candidate")
        candidate.set_input_files(reference)
        compare = page.get_by_role("button", name="Compare files")
        compare.click()
        expect(page.locator("#media-result")).to_contain_text("Fingerprints match")
        candidate.set_input_files({**reference, "buffer": b"changed bytes"})
        compare.click()
        expect(page.locator("#media-result")).to_contain_text("Fingerprints differ")

        page.get_by_role("button", name="Run compression test").click()
        result = page.locator("#media-compression")
        expect(result).to_contain_text("Mean RGB channel change")
        preview = page.locator("#media-preview")
        expect(preview).to_be_visible()
        expect(page.locator("#media-jpeg")).to_have_js_property("naturalWidth", 96)
        expect(page.locator("#media-original")).to_have_js_property("naturalWidth", 96)
        expect(result).to_contain_text("JPEG size:")
        high = float(result.inner_text().split(": ")[1].split(" / ")[0])
        page.locator("#media-quality").select_option("0.35")
        expect(preview).to_be_hidden()
        page.get_by_role("button", name="Run compression test").click()
        expect(result).to_contain_text("Mean RGB channel change")
        low = float(result.inner_text().split(": ")[1].split(" / ")[0])
        assert low > high > 0, (high, low)
        assessment = page.locator("#my-cybertwin")
        label = assessment.get_by_label("Account label")
        add = assessment.get_by_role("button", name="Add account")
        for name in ("Primary email", "Old forum"):
            label.fill(name)
            add.click()
        email = assessment.get_by_role("group", name="Primary email")
        forum = assessment.get_by_role("group", name="Old forum")
        email.get_by_label("Multifactor authentication").select_option("missing")
        forum.get_by_label("Account importance").select_option("essential")
        forum.get_by_label("Recovery account").select_option(label="Primary email")
        expect(assessment.locator("#assessment-links")).to_contain_text(
            "Old forum uses Primary email for recovery."
        )
        expect(assessment.locator("#assessment-plan li").first).to_contain_text(
            "recovery account for 1 account."
        )
        expect(assessment.locator("#assessment-plan li").first).to_contain_text(
            "Essential accounts relying on it: Old forum."
        )
        assessment.get_by_label("Simulation account").select_option(label="Primary email")
        assessment.get_by_role("button", name="Run simulation").click()
        expect(assessment.locator("#simulation-result")).to_contain_text("Potentially affected dependent accounts: Old forum")
        assessment.get_by_label("Scenario").select_option("mfa")
        assessment.get_by_role("button", name="Run simulation").click()
        expect(assessment.locator("#simulation-result")).to_contain_text("Confirmed gaps: 1 → 0")
        expect(email.get_by_label("Multifactor authentication")).to_have_value("missing")
        forum.get_by_label("Multifactor authentication").select_option("code")
        expect(assessment.locator("#assessment-plan li").last).to_contain_text(
            "phishing-resistant sign-in"
        )
        email.get_by_label("Password reuse").select_option("reuse-a")
        forum.get_by_label("Password reuse").select_option("reuse-a")
        expect(assessment.locator("#assessment-plan")).to_contain_text(
            "Replace it on these accounts too: Old forum."
        )
        with page.expect_download() as exported:
            assessment.get_by_role("button", name="Download action plan").click()
        exported_plan = Path(exported.value.path()).read_text(encoding="utf-8")
        assert "Old forum uses Primary email for recovery." in exported_plan
        assert "Replace it on these accounts too: Old forum." in exported_plan
        assessment.get_by_role("button", name="Remove Primary email").click()
        expect(assessment.locator("#assessment-links")).to_contain_text(
            "Choose a recovery account"
        )
        page.reload(wait_until="domcontentloaded")
        expect(assessment.get_by_role("button", name="Download action plan")).to_be_disabled()
        expect(assessment.locator("#assessment-accounts fieldset")).to_have_count(0)
        page.get_by_role("link", name="Open security command center").click()
        expect(page.get_by_role("heading", name="Your security command center")).to_be_visible()
        assessment.locator("#profile-import").set_input_files({"name":"profile.json","mimeType":"application/json","buffer":b'{"schemaVersion":1,"accounts":[{"id":"999999999","label":"Restored email","recovery":"","importance":"essential","mfa":"missing","password":"unknown"}]}'})
        assessment.locator("#profile-restore").click()
        expect(assessment.get_by_role("group", name="Restored email")).to_be_visible()
        label.fill("New account")
        add.click()
        expect(assessment.get_by_role("group", name="New account")).to_be_visible()
        assessment.locator("#twin-inspect-content").fill("http://example.test")
        assessment.locator("#twin-inspect-run").click()
        expect(assessment.locator("#twin-priorities")).to_contain_text("local content inspection")
        assessment.locator("#exposure-account").select_option(label="Restored email")
        assessment.locator("#exposure-add").click()
        expect(assessment.locator("#twin-priorities")).to_contain_text("reported exposure")
        key = "cybertwin.workspace.v1"
        assert page.evaluate("(key)=>localStorage.getItem(key)", key) is None
        assessment.locator("#workspace-remember").check()
        assert "Restored email" in page.evaluate("(key)=>localStorage.getItem(key)", key)
        assert "example.test" not in page.evaluate("(key)=>localStorage.getItem(key)", key)
        page.reload(wait_until="domcontentloaded")
        expect(assessment.get_by_role("group", name="Restored email")).to_be_visible()
        expect(assessment.locator("#twin-priorities")).to_contain_text("reported exposure")
        assessment.locator("#exposure-state").select_option("resolved")
        assessment.locator("#exposure-update").click()
        expect(assessment.locator("#twin-priorities")).not_to_contain_text("reported exposure")
        other = page.context.new_page()
        other.goto(url, wait_until="domcontentloaded")
        expect(other.locator("#assessment-accounts fieldset")).to_have_count(2)
        page.once("dialog", lambda dialog: dialog.accept())
        assessment.locator("#workspace-delete").click()
        expect(other.locator("#assessment-accounts fieldset")).to_have_count(0)
        assert page.evaluate("(key)=>localStorage.getItem(key)", key) is None
        other.close()
        page.reload(wait_until="domcontentloaded")
        expect(assessment.locator("#assessment-accounts fieldset")).to_have_count(0)
        page.get_by_role("link", name="Open content inspector", exact=True).click()
        expect(page.get_by_role("heading", name="Suspicious content inspection")).to_be_visible()
        page.locator("#content").fill("http://example.test")
        page.locator("#run").click()
        expect(page.locator("#result")).to_contain_text("indicators-found")
        page.go_back(wait_until="domcontentloaded")
        page.get_by_role("link", name="Open inference reports", exact=True).click()
        expect(page.get_by_role("heading", name="Experimental media inference reports")).to_be_visible()
        page.locator("#report").set_input_files({"name":"invalid.json","mimeType":"application/json","buffer":b'{}'})
        expect(page.locator("#result")).to_contain_text("Invalid or unsupported report")
        page.go_back(wait_until="domcontentloaded")
        page.get_by_role("link", name="Open recovery workspace", exact=True).click()
        expect(page.get_by_role("heading", name="Recovery dependency editor")).to_be_visible()
        page.get_by_label("Alias", exact=True).fill("Test email")
        page.get_by_label("Criticality", exact=True).select_option("essential")
        page.get_by_label("MFA", exact=True).select_option("none")
        page.get_by_role("button", name="Add / update account").click()
        expect(page.locator("#results")).to_contain_text("urgent", ignore_case=True)
        page.get_by_role("link", name="Advanced JSON lab").click()
        expect(page.get_by_role("heading", name="Recovery risk lab")).to_be_visible()
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", help="Test an existing CyberTwin deployment")
    args = parser.parse_args()
    if args.url:
        verify_demo(args.url)
    else:
        handler = partial(SimpleHTTPRequestHandler, directory="_site")
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                verify_demo(f"http://127.0.0.1:{server.server_port}/#demo")
            finally:
                server.shutdown()
                worker.join()
    print("CyberTwin browser checks passed.")
