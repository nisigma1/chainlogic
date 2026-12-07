"""Rehearse the verification workspace with synthetic data and the actual HTTP API."""
# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright==1.65.2", "pillow==13.0.0", "imageio-ffmpeg==0.8.1"]
# ///
import argparse
from datetime import datetime, timezone
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import tempfile
from time import perf_counter
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
def run(live, video, out, restart_app, registration_only, pdf, port):
    if live:
        expect.set_options(timeout=30000)
    mode = "live" if live else "demo"
    output = out.resolve() / mode
    output.mkdir(parents=True, exist_ok=True)
    checks, errors, times = [], [], []
    report = {"mode": mode, "scope": "browser registration and handover" if registration_only else "full browser rehearsal",
              "proof": "Compellio v0.0.7 with local patch / Anvil 31337" if live else "Simulator",
              "complete": False, "checks": checks, "browserErrors": errors, "sceneSeconds": times,
              "startedAt": datetime.now(timezone.utc).isoformat(),
              "node": subprocess.check_output(["node", "-v"], text=True).strip()}
    cmd = ["node", "tests/browser-fixture.mjs", *(["--live"] if live else [])]
    if port:
        cmd.append(f"--fixture-port={port}")
    storage = tempfile.TemporaryDirectory(prefix="chainlogic-browser-restart-")
    if restart_app:
        cmd.append("--fixture-dir="+storage.name)

    def launch(resume=False):
        return subprocess.Popen(cmd+(["--resume"] if resume else []), cwd=ROOT, stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, text=True, encoding="utf-8")

    def stop(proc):
        if proc.poll() is None:
            try:
                proc.stdin.write("stop\n")
                proc.stdin.flush()
                proc.wait(timeout=12)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                proc.terminate()
                proc.wait(timeout=8)

    proc = launch()
    try:
        info = json.loads(proc.stdout.readline())
        base = info["origin"]
        if port:
            assert base==f"http://127.0.0.1:{port}",base
        report["origin"]=base
        def toggle(command):
            proc.stdin.write(command+"\n")
            proc.stdin.flush()
            assert json.loads(proc.stdout.readline()) == {"ack": command}

        extension = "pdf" if pdf else "txt"
        name = f"raporti.{extension}"
        mime_type = "application/pdf" if pdf else "text/plain"
        original = ROOT/f"fixtures/raporti-v1.{extension}"
        first = original.read_bytes()
        changed = first.replace(b"100 EUR",b"900 EUR")
        assert sum(a != b for a,b in zip(first,changed))==1
        second = (ROOT/f"fixtures/raporti-v2.{extension}").read_bytes()
        report["documentFormat"] = extension
        with sync_playwright() as p:
            chrome = os.environ.get("CHROMIUM_PATH")
            if not chrome and os.name=="nt":
                installed = Path(os.environ["ProgramFiles"])/"Google/Chrome/Application/chrome.exe"
                if installed.is_file():
                    chrome = str(installed)
            browser = p.chromium.launch(executable_path=chrome, headless=True, slow_mo=150 if video else 0)
            report["browser"] = browser.version
            viewport = {"width":1440,"height":790} if video else {"width":1366,"height":768}
            def login_page(context, page, url, role, path="/"):
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.goto(url+path)
                assert not context.request.get(url+"/api/session").json()["authenticated"]
                expect(page.locator("#loginView")).to_be_visible()
                if role=="operator" and not (output/"login.png").exists():
                    sample_writes = []
                    def sample_request(request):
                        if request.method != "GET":
                            sample_writes.append(request.url)
                    page.on("request", sample_request)
                    sample = page.locator("#shembull")
                    result = sample.get_by_role("status")
                    sample_button = sample.get_by_role("button", name="Kontrollo kopjen")
                    expect(result).to_be_hidden()
                    sample_button.press("Enter")
                    expect(result.locator("strong")).to_have_text("Përputhet")
                    sample.get_by_role("radio", name="Kopja e ndryshuar 900 €").check()
                    expect(result).to_be_hidden()
                    sample_button.click()
                    expect(result.locator("strong")).to_have_text("Nuk përputhet")
                    sample.get_by_role("radio", name="Raporti i ri v2 120 €").check()
                    expect(sample.get_by_role("link", name="Shkarko kopjen e zgjedhur")).to_have_attribute(
                        "href", "/examples/raporti-v2.pdf"
                    )
                    sample_button.click()
                    expect(result.locator("strong")).to_have_text("Nuk përputhet")
                    expect(result).to_contain_text("Dëftesa v1")
                    sample.get_by_role("radio", name="Origjinali 100 €").check()
                    page.route("**/examples/raporti-v1.pdf", lambda route: route.fulfill(
                        status=200, content_type="application/pdf", body=(ROOT/"fixtures/raporti-ndryshuar.pdf").read_bytes()
                    ))
                    sample_button.click()
                    expect(result.locator("strong")).to_have_text("Nuk përputhet")
                    page.unroute("**/examples/raporti-v1.pdf")
                    page.route("**/examples/raporti-v1.pdf", lambda route: route.abort())
                    sample_button.click()
                    expect(result.locator("strong")).to_have_text("Nuk mund të kontrollohet")
                    page.unroute("**/examples/raporti-v1.pdf")
                    sample_button.click()
                    expect(result.locator("strong")).to_have_text("Përputhet")
                    assert not sample_writes
                    report["publicExample"] = {
                        "original": "Përputhet", "changed": "Nuk përputhet", "v2AgainstV1": "Nuk përputhet",
                        "changedBytesAtOriginalUrl": "Nuk përputhet", "networkFailure": "Nuk mund të kontrollohet",
                        "writes": 0,
                    }
                    page.remove_listener("request", sample_request)
                    page.screenshot(path=str(output/"login.png"),full_page=True)
                    page.set_viewport_size({"width":320,"height":740})
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    assert page.locator("#loginIntro").bounding_box()["y"] < page.locator("#loginForm").bounding_box()["y"]
                    page.screenshot(path=str(output/"login-mobile.png"),full_page=True)
                    page.set_viewport_size(viewport)
                page.locator("#email").fill(role+"@chainlogic.test")
                page.locator("#password").fill(info["password"])
                page.locator("#togglePassword").press("Enter")
                expect(page.locator("#password")).to_have_attribute("type","text")
                page.locator("#togglePassword").press("Enter")
                expect(page.locator("#password")).to_have_attribute("type","password")
                page.get_by_role("button",name="Hyr në projekt").click()
                expect(page.locator("#workspace")).to_be_visible()
                expect(page.locator("#guestNavigation")).to_be_hidden()

            def recorder(context, page, name):
                if not video:
                    return None
                from browser_video import Capture
                return Capture(context,page,Path(storage.name),name)

            scenes=[]
            def scene(capture,title,note,action):
                if capture:
                    capture.start(title,note)
                start=perf_counter()
                outcome=action()
                times.append({"step":title,"seconds":round(perf_counter()-start,2)})
                if capture:
                    capture.finish()
                    scenes.append(capture.scenes[-1])
                return outcome

            def pick(page,selector,data,filename=name,mime=mime_type):
                with page.expect_file_chooser() as chooser:
                    page.locator(selector).click()
                chooser.value.set_files({"name":filename,"mimeType":mime,"buffer":data})

            operator=browser.new_context(viewport=viewport,permissions=["clipboard-read","clipboard-write"])
            health=operator.request.get(base+"/api/health")
            assert health.ok
            report["applicationBuild"]=health.json()["build"]
            operator_page=operator.new_page()
            login_page(operator,operator_page,base,"operator")
            expect(operator_page.locator("#operatorDocuments")).to_be_visible()
            expect(operator_page.locator("#verificationWorkspace")).to_be_hidden()
            operator_page.get_by_role("button",name="Verifikimi",exact=True).press("Enter")
            expect(operator_page.locator("#verificationWorkspace")).to_be_visible()
            expect(operator_page.locator("#openRegistration")).to_be_hidden()
            operator_page.get_by_role("button",name="Dokumentet",exact=True).press("Enter")
            expect(operator_page.locator("#operatorDocuments")).to_be_visible()
            operator_page.locator("#documentProject").select_option(info["project"])
            expect(operator_page.locator("#documentsStatus")).to_contain_text("ende nuk ka dokumente")
            logo=operator.request.get(base+"/chainlogic-logo.png")
            assert logo.ok and logo.headers["content-type"]=="image/png"
            assert logo.body()==(ROOT/"public/chainlogic-logo.png").read_bytes()
            expect(operator_page.locator(".brand-icon")).to_be_visible()
            assert "chainlogic-logo.png" in operator_page.locator(".brand-icon").evaluate("el => getComputedStyle(el).backgroundImage")
            report["logoSha256"]=hashlib.sha256(logo.body()).hexdigest()
            operator_video=recorder(operator,operator_page,"operator")

            def register(content, revision, document="new", title="Raporti sintetik", from_list=False,
                         filename=name, mime=mime_type):
                if from_list:
                    operator_page.get_by_role("button",name=f"Shto version · {title} · {document[:8]}",exact=True).click()
                else:
                    operator_page.get_by_role("button",name="Regjistro dokument",exact=True).click()
                expect(operator_page.locator("#submitRegistration")).to_be_enabled()
                expect(operator_page.locator("#registrationContext")).to_contain_text("Lumen")
                pick(operator_page,"#registrationFile",content,filename,mime)
                if document=="new":
                    expect(operator_page.locator("#registrationTitle")).to_have_value(filename.rsplit(".",1)[0])
                    operator_page.get_by_label("Titulli i dokumentit").fill(title)
                else:
                    expect(operator_page.locator("#registrationTitle")).to_be_hidden()
                    expect(operator_page.locator("#registrationContext")).to_contain_text(title)
                expect(operator_page.locator("#registrationFileName")).to_contain_text(f"{filename} ·")
                expect(operator_page.locator("#registrationVersionHint")).to_have_text(f"Versioni për regjistrim: v{revision}")
                if live and not registration_only and not video and document=="new" and revision==1 and not checks:
                    toggle("offline registry")
                    operator_page.get_by_role("button",name="Regjistro dokumentin").click()
                    expect(operator_page.locator("#registrationError")).to_contain_text("Registry nuk përgjigjet")
                    expect(operator_page.locator("#registrationRecovery")).to_be_hidden()
                    listing=operator.request.get(base+f"/api/projects/{info['project']}/documents").json()
                    assert not listing["documents"] and not listing["requiresReconciliation"]
                    toggle("online registry")
                    checks.append("A test proxy made Registry unavailable before the first write. No reservation or reconciliation block was left. The same form then registered v1.")
                operator_page.get_by_role("button",name="Regjistro dokumentin").click()
                try:
                    expect(operator_page.locator("#registrationStatus")).to_have_text(f"Versioni v{revision} u regjistrua.",timeout=50000)
                except AssertionError:
                    events=operator.request.get(base+f"/api/projects/{info['project']}/events").json()["events"]
                    report["lastRegistrationEvents"]=[{field:event[field] for field in ("action","revision","detail")}
                        for event in events if event["action"].startswith("submission_")][:3]
                    operator_page.screenshot(path=str(output/"registration-failure.png"),full_page=True)
                    raise
                operator_page.get_by_role("button",name="Kopjo kodin e konfirmimit").click()
                expect(operator_page.locator("#issuedDigestStatus")).to_have_text("Kodi u kopjua.")
                fingerprint=operator_page.evaluate("navigator.clipboard.readText()")
                with operator_page.expect_download() as captured_download:
                    operator_page.get_by_role("link",name="Ruaj dëftesën").click()
                download=captured_download.value
                assert download.suggested_filename.endswith(f"-v{revision}.json")
                data=download.path().read_bytes()
                receipt=json.loads(data)
                assert fingerprint==receipt["receiptDigest"] and len(fingerprint)==64
                assert receipt["receipt"]["manifest"]["fileSha256"]==hashlib.sha256(content).hexdigest()
                return receipt,fingerprint,data

            saved,pin,data=scene(operator_video,"Register and hand over v1",
                "The NGO registers the report, downloads its receipt and copies the code to share through a separate trusted channel.",
                lambda:register(first,1))
            (output/"retained-v1.json").write_bytes(data)
            operator_page.screenshot(path=str(output/"registered-v1.png"),full_page=True)
            checks.append("Operator signed in, opened Register document, chose the file, confirmed v1, copied the fingerprint and downloaded the receipt in Chrome")
            document=saved["receipt"]["manifest"]["documentId"]
            receipt_url=f"/api/documents/{document}/versions/1/receipt"
            saved_link=f"/r/{document}/1"
            expect(operator_page.locator("#versionLink")).to_have_attribute("href",saved_link)
            context=browser.new_context(viewport=viewport)
            page=context.new_page()
            login_page(context,page,base,"auditor")
            expect(page.locator("#openRegistration")).to_be_hidden()
            expect(page.locator("#operatorDocuments")).to_be_hidden()
            expect(page.locator("#workspaceViews")).to_be_hidden()
            expect(page.locator("#projectName")).to_be_visible()
            expect(page.locator("#originalInput")).to_have_count(0)
            page.screenshot(path=str(output/"auditor.png"),full_page=True)
            capture=recorder(context,page,"auditor")

            def pick_comparison(content,filename=name):
                if page.locator("#verificationResult").is_visible():
                    with page.expect_file_chooser() as chooser:
                        page.get_by_role("button",name="Kontrollo një kopje tjetër").press("Enter")
                    expect(page.locator("#verificationResult")).to_be_visible()
                    chooser.value.set_files({"name":filename,"mimeType":mime_type,"buffer":content})
                    expect(page.locator("#verificationResult")).to_be_hidden()
                    expect(page.locator("#verifyButton")).to_be_focused()
                else:
                    pick(page,"#candidateInput",content,filename)
            def verify(content,outcome):
                pick_comparison(content)
                page.locator("#verifyButton").click()
                expect(page.locator("#verificationResult."+outcome)).to_be_visible()
                expect(page.locator("#verifyForm")).to_be_hidden()
            def reference():
                pick(page,"#receiptInput",data,"deftesa-v1.json","application/json")
                expect(page.locator("#acceptedReceipt")).to_be_hidden()
                expect(page.locator("#candidateInput")).to_be_disabled()
                expect(page.locator("#trustedDigest")).to_have_value("")
                page.locator("#trustedDigest").fill(pin)
                expect(page.locator("#acceptedReceipt")).to_contain_text("Versioni v1")
                expect(page.locator("#acceptedReceipt")).to_contain_text("Raporti sintetik")
                expect(page.locator("#verificationResult")).to_be_hidden()
                expect(page.locator("#referenceInputs")).to_be_hidden()
                expect(page.locator("#candidateInput")).to_be_focused()
            def verify_received():
                reference()
                expect(page.locator("#verifyButton")).to_have_text("Kontrollo raportin")
                page.screenshot(path=str(output/"receipt-ready.png"),full_page=True)
                verify(first,"good")
                expect(page.locator(".result-context")).to_contain_text("v1 · Raporti sintetik")
                expect(page.locator("#verificationResult .facts")).to_contain_text(document)
            scene(capture,"Verify the received report","The separate code opens the v1 delivery reference. The auditor selects the received report and checks that it matches.",verify_received)
            page.screenshot(path=str(output/"match.png"),full_page=True)
            scene(capture,"Change one byte under the same filename","The example changes the amount from 100 EUR to 900 EUR. ChainLogic compares exact bytes.",lambda:verify(changed,"bad"))
            page.screenshot(path=str(output/"mismatch.png"),full_page=True)
            checks.append("Separate auditor session hid registration and verified the original using the separately copied fingerprint; one changed byte was refused")
            checks.append("The keyboard opens another file picker with the current verdict visible. Choosing a file clears the verdict and focuses Verify.")
            stale=operator.new_page()
            stale.goto(base)
            expect(stale.locator("#operatorDocuments")).to_be_visible()
            stale.locator("#documentProject").select_option(info["project"])
            stale_row=stale.locator("#documentsList > li").filter(has_text=document[:8])
            expect(stale_row).to_contain_text("v1 · I konfirmuar")
            operator_page.get_by_role("button",name="Mbyll").click()
            v2,pin_v2,data_v2=scene(operator_video,"Register v2 from the same screen","The operator chooses the existing report and registers the updated file.",
                lambda:register(second,2,document,from_list=True))
            assert v2["receipt"]["version"]==2 and v2["receipt"]["tarId"]==saved["receipt"]["tarId"]
            def reopen_v1():
                operator_page.get_by_role("button",name="Mbyll").click()
                operator_page.get_by_role("button",name=f"Shiko versionet · Raporti sintetik · {document[:8]}",exact=True).click()
                history=operator_page.locator("#historyVersions")
                expect(history.get_by_role("button",name=f"v2 · {name}",exact=True)).to_have_attribute("aria-pressed","true")
                history.get_by_role("button",name=f"v1 · {name}",exact=True).click()
                expect(operator_page.locator("#registrationStatus")).to_have_text("Versioni i konfirmuar · v1")
                expect(operator_page.locator("#historyContext")).to_have_text("Versioni më i fundit · v2")
                expect(operator_page.locator("#issuedDigest")).to_have_value(pin)
                expect(operator_page.locator("#versionLink")).to_have_attribute("href",saved_link)
                for label,wanted in [("Ruaj dëftesën",data),("Shkarko dokumentin",first)]:
                    with operator_page.expect_download() as result:
                        operator_page.get_by_role("link",name=label).click()
                    assert result.value.path().read_bytes()==wanted
            scene(operator_video,"Retrieve the original handover","After v2, the operator reopens v1 and downloads the exact original report and receipt.",reopen_v1)
            operator_page.screenshot(path=str(output/"version-history-v1.png"),full_page=True)
            checks.append("After reopening the operator dialog and selecting v1, its original file, receipt and fingerprint were unchanged after v2")
            scene(capture,"Verify v1 after registering v2","The auditor's original still matches the v1 reference received during handover.",lambda:verify(first,"good"))
            checks.append("Operator registered v2 from the screen; the auditor still verified v1 with the original fingerprint")
            for action in ("Shto version","Shiko versionet"):
                expect(stale_row).to_contain_text("v1 · I konfirmuar")
                stale.get_by_role("button",name=f"{action} · Raporti sintetik · {document[:8]}",exact=True).click()
                if action=="Shiko versionet":
                    expect(stale.locator("#historyContext")).to_have_text("Versioni më i fundit · v2")
                    stale.locator("#historyAddVersion").click()
                expect(stale.locator("#registrationVersionHint")).to_have_text("Versioni për regjistrim: v3")
                expect(stale.locator("#submitRegistration")).to_be_enabled()
                stale.locator("#closeRegistration").click()
            stale.close()
            checks.append("A tab still showing v1 opens a v3 draft both directly from the list and from the fetched history after v2 is registered.")
            def check_version_link():
                nonlocal page
                operator_page.locator("#deliveryReference summary").click()
                operator_page.wait_for_function("""() => {
                    const canvas = document.getElementById('versionQr');
                    return canvas.getContext('2d').getImageData(16, 16, 1, 1).data[3] === 255;
                }""")
                absolute_link=operator_page.locator("#versionLink").evaluate("link => link.href")
                assert absolute_link==base+saved_link
                assert pin not in absolute_link
                expect(operator_page.locator("#versionQr")).to_be_in_viewport(ratio=1)
                expect(operator_page.locator("#versionLink")).to_be_in_viewport(ratio=1)
                operator_page.screenshot(path=str(output/"version-qr.png"),full_page=True)
                operator_page.locator("#deliveryReference summary").click()
                main=page
                linked=browser.new_context(viewport={"width":320,"height":740})
                page=linked.new_page()
                try:
                    assert linked.request.get(base+receipt_url).status==401
                    login_page(linked,page,base,"auditor",path=saved_link)
                    expect(page.locator("#linkedVersionLabel")).to_have_text("Lidhja hap versionin v1")
                    expect(page.locator("#acceptedReceipt")).to_be_hidden()
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    pick(page,"#receiptInput",data_v2,"deftesa-v2.json","application/json")
                    page.locator("#trustedDigest").fill(pin_v2)
                    expect(page.locator("#receiptError")).to_contain_text("Dëftesa i përket një versioni tjetër")
                    expect(page.locator("#candidateInput")).to_be_disabled()
                    page.locator("#trustedDigest").fill("")
                    reference()
                    verify(first,"good")
                    verify(changed,"bad")
                    assert page.url==absolute_link
                    page.get_by_role("link",name="Hiqe lidhjen").click()
                    expect(page.locator("#linkedVersion")).to_be_hidden()
                    expect(page.locator("#trustedDigest")).to_have_value("")
                finally:
                    linked.close()
                    page=main
                checks.append("The same QR reference to v1 remained valid after v2, required login and a separately trusted receipt, refused v2's receipt, and flagged a changed file under the same name and URL.")
            def run_extended():
                nonlocal context,page,proc
                page.set_viewport_size({"width":320,"height":740})
                page.get_by_role("button",name="Ndrysho dëftesën",exact=True).click()
                expect(page.locator("#receiptInput")).to_be_focused()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(output/"reference-mobile.png"),full_page=True)
                page.set_viewport_size(viewport)
                pick(page,"#receiptInput",data,"deftesa-v1.json","application/json")
                expect(page.locator("#verifyButton")).to_be_disabled()
                expect(page.locator("#acceptedReceipt")).to_be_hidden()
                expect(page.locator("#verificationResult")).to_be_hidden()
                page.locator("#trustedDigest").fill("abc123")
                page.locator("#trustedDigest").press("Tab")
                expect(page.locator("#receiptError")).to_contain_text("64 shenja")
                expect(page.locator("#trustedDigest")).to_have_attribute("aria-invalid","true")
                page.locator("#trustedDigest").fill(pin_v2)
                expect(page.locator("#receiptError")).to_contain_text("Kodi i konfirmimit nuk përputhet")
                expect(page.locator("#candidateInput")).to_be_disabled()
                expect(page.locator("#verificationResult")).to_be_hidden()
                page.locator("#trustedDigest").fill("")
                pick(page,"#receiptInput",data_v2,"deftesa-v2.json","application/json")
                page.locator("#trustedDigest").fill(pin)
                expect(page.locator("#receiptError")).to_contain_text("Kodi i konfirmimit nuk përputhet")
                expect(page.locator("#acceptedReceipt")).to_be_hidden()
                expect(page.locator("#verificationResult")).to_be_hidden()
                pick(page,"#receiptInput",b"{","deftesa-e-pavlefshme.json","application/json")
                expect(page.locator("#receiptError")).to_contain_text("Dëftesa nuk lexohet")
                expect(page.locator("#verificationResult")).to_be_hidden()
                page.locator("#trustedDigest").fill("")
                reference()
                verify(first,"good")
                pick_comparison(changed)
                expect(page.locator("#verificationResult")).to_be_hidden()
                checks.append("The authorized title and v1 were shown before comparison. A partial code displayed a format error. A missing or wrong code, a substituted receipt and invalid JSON blocked verification. Changing the file cleared the verdict.")
                auditor_csrf=context.request.get(base+"/api/session").json()["csrf"]
                denied=context.request.post(base+f"/api/documents/{document}/versions?filename={name}&expectedRevision=2",
                    data=second,headers={"origin":base,"x-csrf-token":auditor_csrf,"content-type":"application/octet-stream","idempotency-key":str(uuid4())})
                assert denied.status==403 and p.request.new_context().get(base+receipt_url).status==401
                checks.append("Auditor write and anonymous export denied")
                toggle("offline rpc")
                scene(capture,"An unavailable proof stays unavailable","If the proof service cannot be read, the app reports that it cannot verify the file.",lambda:verify(first,"wait"))
                toggle("online rpc")
                if live:
                    toggle("offline registry")
                    verify(first,"wait")
                    toggle("online registry")
                page.get_by_role("button",name="Provo përsëri").click()
                expect(page.locator("#verificationResult.good")).to_be_visible()
                checks.append("Proof failures report unavailability. The retry succeeds after the service returns.")
                page.set_viewport_size({"width":390,"height":844})
                long_name="raporti-i-projektit-"+"shpenzimet-"*12+f".{extension}"
                pick_comparison(changed,long_name)
                page.locator("#verifyButton").click()
                expect(page.locator("#verificationResult.bad")).to_contain_text(long_name)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert page.locator("#verificationResult").evaluate("el => document.activeElement === el")
                page.screenshot(path=str(output/"auditor-mobile.png"),full_page=True)
                operator_page.set_viewport_size({"width":390,"height":844})
                operator_page.screenshot(path=str(output/"delivery-mobile.png"),full_page=True)
                page.set_viewport_size({"width":320,"height":740})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                operator_page.set_viewport_size({"width":320,"height":740})
                assert operator_page.locator("#registration").evaluate("el => el.scrollWidth <= el.clientWidth")
                assert operator_page.locator("#downloadReceipt").is_visible()
                checks.append("Auditor workspace fits at 390 and 320 px and focuses its verdict; operator delivery fits at 320 px")
                operator_page.locator("#historyAddVersion").click()
                expect(operator_page.locator("#registrationVersionHint")).to_have_text("Versioni për regjistrim: v3")
                expect(operator_page.locator("#registrationFile")).to_be_focused()
                operator_page.keyboard.press("Escape")
                duplicate,_,_=register(first,1)
                distinct_id=duplicate["receipt"]["manifest"]["documentId"]
                assert distinct_id!=document
                operator_page.get_by_role("button",name="Mbyll").click()
                rows=operator_page.locator("#documentsList > li")
                expect(rows).to_have_count(2)
                search=operator_page.get_by_role("searchbox",name="Kërko dokument")
                search.fill(name)
                expect(rows).to_have_count(2)
                search.fill("pa-rezultat")
                expect(operator_page.locator("#documentsStatus")).to_contain_text("Nuk u gjet")
                search.fill(document)
                expect(rows).to_have_count(1)
                expect(rows.first).to_contain_text(document[:8])
                search.clear()
                documents_url=f"**/api/projects/{info['project']}/documents"
                operator_page.route(documents_url,lambda route:route.abort())
                operator_page.get_by_role("button",name="Rifresko").click()
                expect(operator_page.locator("#documentsStatus")).to_contain_text("Provo përsëri")
                expect(rows).to_have_count(0)
                operator_page.unroute(documents_url)
                operator_page.get_by_role("button",name="Rifresko").click()
                expect(rows).to_have_count(2)
                assert operator_page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                operator_page.screenshot(path=str(output/"operator-mobile.png"),full_page=True)
                operator_page.set_viewport_size(viewport)
                operator_page.screenshot(path=str(output/"operator-documents.png"),full_page=True)
                checks.append("Operator can open the next version directly from history, distinguish identical titles and filenames, recover after a list request failure, and use the list at 320 px")
                if pdf:
                    from PIL import Image
                    png, jpeg = BytesIO(), BytesIO()
                    image = Image.new("RGB", (12, 12), "white")
                    image.save(png, format="PNG")
                    image.save(jpeg, format="JPEG")
                    for ext, payload, media in [
                        ("png", png.getvalue(), "image/png"),
                        ("jpg", jpeg.getvalue(), "image/jpeg"),
                        ("jpeg", jpeg.getvalue(), "image/jpeg"),
                        ("txt", b"synthetic document", "text/plain"),
                        ("csv", b"item,amount\nsynthetic,100\n", "text/csv"),
                        ("json", b'{"amount":100}', "application/json"),
                    ]:
                        register(payload,1,title=f"Format sintetik {ext}",filename=f"synthetic.{ext}",mime=media)
                        operator_page.get_by_role("button",name="Mbyll").click()
                    checks.append("The operator registered PDF, PNG, JPG, JPEG, TXT, CSV and JSON from the interface")
                # Let the real request finish, then drop only the browser response.
                # The recovery button must read the saved outcome even after reload.
                write_url=f"**/api/projects/{info['project']}/documents?*"
                lost=[]
                def lose_browser_reply(route):
                    response=route.fetch(timeout=50000)
                    assert response.status==201
                    lost.append(response.json())
                    route.abort()
                operator_page.route(write_url,lose_browser_reply)
                operator_page.get_by_role("button",name="Regjistro dokument",exact=True).click()
                expect(operator_page.locator("#submitRegistration")).to_be_enabled()
                operator_page.get_by_label("Titulli i dokumentit").fill("Raporti me përgjigje të humbur")
                pick(operator_page,"#registrationFile",first)
                operator_page.locator("#submitRegistration").evaluate("el => { el.click(); el.click(); }")
                expect(operator_page.locator("#registrationRecovery")).to_be_visible(timeout=55000)
                expect(operator_page.locator("#downloadReceipt")).to_be_hidden()
                assert len(lost)==1
                operator_page.reload()
                operator_page.locator("#documentProject").select_option(info["project"])
                operator_page.locator("#resumeRegistration").click()
                operator_page.locator("#recheckRegistration").click()
                expect(operator_page.locator("#registrationStatus")).to_have_text("Versioni v1 u konfirmua.")
                expected_href=f"/api/documents/{lost[0]['documentId']}/versions/1/receipt"
                expect(operator_page.locator("#downloadReceipt")).to_have_attribute("href",expected_href)
                assert len(lost)==1
                operator_page.unroute(write_url,lose_browser_reply)
                checks.append("A double click produced one registration; a lost browser reply recovered the same receipt read-only after reload")
                if restart_app:
                    context.close()
                    stop(proc)
                    assert proc.returncode==0
                    proc=launch(resume=True)
                    resumed=json.loads(proc.stdout.readline())
                    assert resumed["project"]==info["project"]
                    context=browser.new_context(viewport=viewport)
                    page=context.new_page()
                    login_page(context,page,resumed["origin"],"auditor")
                    reference()
                    verify(first,"good")
                    checks.append("New app process retained the same authenticated v1 reference")

            if not registration_only:
                check_version_link()
                run_extended()
            assert not errors,errors
            browser.close()
            stop(proc)
            if live and not registration_only:
                altered=Path(storage.name)/f"kopia-e-ndryshuar.{extension}"
                altered.write_bytes(changed)
                for specimen,exit_code,status in ((original,0,"verified"),(altered,1,"mismatch")):
                    cli=subprocess.run(["node","dist/cli.js","verify",str(specimen),str(output/"retained-v1.json"),
                        "--rpc",os.environ["CHAINLOGIC_RPC"],"--receipt-digest",pin],
                        cwd=ROOT,text=True,capture_output=True)
                    assert cli.returncode==exit_code and json.loads(cli.stdout)["status"]==status
                checks.append("With the app stopped, CLI verified the original and refused the changed file through RPC using the browser's retained reference.")
            if video:
                from browser_video import export_video
                destination=output/"ChainLogic-candidate.mp4"
                export_video(scenes,destination,Path(storage.name),mode,
                             "COMPELLIO v0.0.7 (LOCAL PATCH) / ANVIL 31337" if live else None)
                report["videoSha256"]=hashlib.sha256(destination.read_bytes()).hexdigest()
        report["complete"]=True
    finally:
        stop(proc)
        storage.cleanup()
        (output/"browser-checks.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print(f"{mode}: {len(checks)} checks passed")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live",action="store_true")
    parser.add_argument("--video",action="store_true")
    parser.add_argument("--restart-app",action="store_true")
    parser.add_argument("--registration-only",action="store_true")
    parser.add_argument("--pdf",action="store_true",help="Run the workflow with ordinary synthetic PDFs")
    parser.add_argument("--port",type=int,default=0,help="Use a specific free loopback port for the isolated browser fixture")
    parser.add_argument("--out",type=Path,default=ROOT/"evidence"/"browser-current")
    args=parser.parse_args()
    if args.registration_only and args.restart_app:
        parser.error("--registration-only and --restart-app cover different scopes")
    if args.port and not 1024<=args.port<=65535:
        parser.error("--port must be between 1024 and 65535")
    run(args.live,args.video,args.out,args.restart_app,args.registration_only,args.pdf,args.port)
