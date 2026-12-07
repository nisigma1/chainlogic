"""Create the local source handoff. Outputs and runtime data are never inputs."""
import argparse
import os
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PATTERNS = (
    "README.md", "START_HERE.md", "AGENTS.md", ".env.example", ".gitignore", ".github/workflows/ci.yml",
    "package.json", "package-lock.json", "tsconfig.json", "Start-ChainLogic.cmd",
    "start-chainlogic.sh", "src/*.ts", "dist/*.js", "dist/*.map", "dist/*.d.ts",
    "vendor/*.js", "vendor/*.ts", "vendor/LICENSE*", "public/*.html", "public/*.css",
    "public/*.js", "public/chainlogic-logo.png", "public/vendor/*", "fixtures/raporti-*.txt", "fixtures/raporti-*.pdf", "tests/*.mjs",
    "tests/*.js", "tools/*.py", "tools/*.mjs", "tools/*.compose.yaml", "tools/*.Dockerfile", ".codex/config.toml",
    ".codex/agents/chainlogic_*.toml", "docs/*.md", "docs/*.json", "docs/buildmap/*",
    "docs/adoption/*.md", "evidence/current/*.txt", "evidence/current/*.json", "evidence/current/*.md",
    "evidence/live-local/*.md", "evidence/live-local/*.json", "evidence/live-local/*.txt", "evidence/live-local/*.mjs",
    "evidence/browser-current/*/browser-checks.json", "evidence/browser-current/*/retained-v1.json", "evidence/browser-current/*/receipt-regression.json", "evidence/browser-current/*/browser-dom-checks.json",
)


def package(target):
    members = sorted({p for pattern in PATTERNS for p in ROOT.glob(pattern)})
    for path in members:
        if not path.is_file() or path.is_symlink() or path.resolve() != path:
            raise ValueError(f"Unexpected package member: {path.name}")
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as tmp:
        staged = Path(tmp.name)
    try:
        with ZipFile(staged, "w", ZIP_DEFLATED) as archive:
            for path in members:
                archive.write(path, path.relative_to(ROOT).as_posix())
        with ZipFile(staged) as archive:
            if archive.testzip() or "dist/main.js" not in archive.namelist():
                raise ValueError("Build or archive verification failed")
        os.replace(staged, target)
    finally:
        staged.unlink(missing_ok=True)
    print(f"{len(members)} files: {target}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "docs/submission/ChainLogic-source.zip")
    package(parser.parse_args().output.resolve())
