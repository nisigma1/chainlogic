"""Start or stop the official Compellio Registry and Anvil images on a local Docker engine."""
import argparse
import hashlib
import json
import os
import re
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path


COMPOSE = Path(__file__).with_name("compellio-local.compose.yaml")
SOURCE = "https://raw.githubusercontent.com/compellio/DCAP.Web/dc69ca8c039cb1aa25df2ff994fb4dd8e96e0883/docker-compose.yml"
SOURCE_SHA256 = "e8b585184701e29f711c473db3f721af8ef58cd6cb6449737638316a93dde145"
LOCAL_IMAGE = "chainlogic-local/compellio-registry:v0.0.7-address-fix"

def configured_port(name, default):
    value = os.environ.get(name, str(default))
    if not re.fullmatch(r"[0-9]{4,5}", value) or not 1024 <= int(value) <= 65535:
        raise SystemExit(f"{name} duhet të jetë nga 1024 deri në 65535.")
    return int(value)


def docker_cli():
    docker = shutil.which("docker")
    if not docker and os.name == "nt":
        for base in (
            Path(os.environ["LOCALAPPDATA"]) / "Programs/DockerDesktop",
            Path(os.environ["ProgramFiles"]) / "Docker/Docker",
        ):
            path = base / "resources/bin/docker.exe"
            if path.is_file():
                docker = str(path)
                break
    if not docker:
        raise SystemExit("Kërkohet Docker me kontejnerë Linux dhe Compose. Shih README.")
    context = subprocess.check_output([docker, "context", "show"], text=True).strip()
    config = json.loads(subprocess.check_output([docker, "context", "inspect", context]))
    endpoint = config[0]["Endpoints"]["docker"]["Host"]
    if not endpoint.startswith(("unix:///", "npipe:////./pipe/")):
        raise SystemExit("Refusing a nonlocal Docker engine.")
    return [docker, "--host", endpoint]


def ensure_linux_engine(docker, allow_start):
    def engine_type():
        try:
            info = subprocess.run(docker + ["version", "--format", "{{.Server.Os}}"],
                                  capture_output=True, text=True, timeout=4)
            return info.stdout.strip() if info.returncode == 0 else ""
        except subprocess.TimeoutExpired:
            return ""

    engine = engine_type()
    if not engine and allow_start and os.name == "nt" and docker[-1].lower() == "npipe:////./pipe/dockerdesktoplinuxengine":
        print("Po niset Docker Desktop për ChainLogic…", flush=True)
        try:
            subprocess.run([docker[0], "desktop", "start", "--timeout", "60"], timeout=65)
        except subprocess.TimeoutExpired:
            raise SystemExit("Docker Desktop nuk u bë gati në kohë. Hape dhe provo përsëri.")
        # The Desktop CLI may report success before the Linux engine accepts requests.
        deadline = time.monotonic() + 30
        while not engine and time.monotonic() < deadline:
            engine = engine_type()
            if not engine:
                time.sleep(1)
    if not engine:
        raise SystemExit("Docker nuk përgjigjet. Hap Docker Desktop ose motorin lokal të Docker-it dhe provo përsëri.")
    if engine != "linux":
        raise SystemExit("ChainLogic kërkon kontejnerë Linux. Zgjidh mënyrën Linux në Docker Desktop.")


def test_signer():
    # This is the publicly documented, disposable Anvil account, only for chain 31337.
    cache = COMPOSE.parent.parent / ".local" / "compellio" / (SOURCE_SHA256 + ".yaml")
    if cache.is_file():
        source = cache.read_bytes()
    else:
        with urllib.request.urlopen(SOURCE, timeout=30) as response:
            source = response.read(80_000)
    if hashlib.sha256(source).hexdigest() != SOURCE_SHA256:
        raise SystemExit("Upstream compose checksum mismatch")
    if not cache.exists():
        cache.parent.mkdir(parents=True, exist_ok=True)
        # Readers always see a complete copy, including during concurrent starts.
        with tempfile.TemporaryDirectory(prefix="source-", dir=cache.parent) as stage:
            complete = Path(stage) / "source.yaml"
            complete.write_bytes(source)
            os.replace(complete, cache)
    return re.search(rb"DCAP__PrivateKey:\s*[\"']?(0x[0-9a-fA-F]{64})", source)[1].decode()


def ready(registry, rpc):
    req = urllib.request.Request(rpc, b'{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}',
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=2) as response:
        if json.load(response).get("result") != "0x7a69":
            raise RuntimeError("Unsupported local chain")
    # A version query on a nonexistent synthetic TAR should reach the actual controller.
    probe = registry + "/api/v1/TAR/version/urn:tar:eip155.31337:0x" + "0" * 40 + ":1"
    try:
        with urllib.request.urlopen(probe, timeout=2):
            raise RuntimeError("Unexpected response to empty-reference probe")
    except urllib.error.HTTPError as exc:
        if exc.code != 404:
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stop", action="store_true", help="Stop only these test containers and preserve their volumes")
    parser.add_argument("--check", action="store_true", help="Check the existing local services without starting containers")
    args = parser.parse_args()
    if args.stop and args.check:
        parser.error("--stop and --check are mutually exclusive")
    registry_port = configured_port("CHAINLOGIC_REGISTRY_PORT", 16060)
    rpc_port = configured_port("CHAINLOGIC_RPC_PORT", 18545)
    if registry_port == rpc_port:
        parser.error("Registry dhe Anvil kërkojnë porta të ndryshme.")
    registry = f"http://127.0.0.1:{registry_port}"
    rpc = f"http://127.0.0.1:{rpc_port}"
    docker = docker_cli()
    ensure_linux_engine(docker, allow_start=not (args.stop or args.check))
    env = dict(os.environ, CHAINLOGIC_LOCAL_ONLY_SIGNER="not-used-for-inspection")
    # Both images are public. Keep this invocation independent of personal registry logins.
    with tempfile.TemporaryDirectory(prefix="chainlogic-docker-cli-") as config_dir:
        plugin_dirs = [str(Path(docker[0]).parent.parent / "cli-plugins")] if os.name == "nt" else []
        (Path(config_dir) / "config.json").write_text(json.dumps({"cliPluginsExtraDirs": plugin_dirs}))
        env["DOCKER_CONFIG"] = config_dir
        env.pop("DOCKER_CONTEXT", None)
        # Reuse the legacy project only for the directory that originally created it.
        legacy = subprocess.run(docker + ["inspect", "--format",
            '{{index .Config.Labels "com.docker.compose.project.working_dir"}}',
            "chainlogic-local-registry-registry-1"], env=env, capture_output=True, text=True)
        compose_dir = COMPOSE.parent.resolve()
        legacy_dir = legacy.stdout.strip() if legacy.returncode == 0 else ""
        namespace = "chainlogic-local-registry" if legacy_dir and Path(legacy_dir).resolve() == compose_dir else (
            "chainlogic-live-" + hashlib.sha256(os.fsencode(os.path.normcase(compose_dir))).hexdigest()[:12])
        command = docker + ["compose", "-p", namespace, "-f", str(COMPOSE)]
        if args.stop:
            raise SystemExit(subprocess.run(command + ["stop"], env=env).returncode)
        ps = subprocess.run(command + ["ps", "--status", "running", "--services"], env=env, capture_output=True, text=True)
        if ps.returncode:
            raise SystemExit("Docker Compose nuk përgjigjet. Hap Docker Desktop me kontejnerë Linux.")
        running = set(ps.stdout.splitlines())
        recipe = COMPOSE.with_name("compellio-registry.Dockerfile").read_bytes()
        label = "org.chainlogic.registry-recipe"
        digest = hashlib.sha256(recipe).hexdigest()
        for service, port, internal_port in [("registry", registry_port, 8080), ("ethereum", rpc_port, 8545)]:
            if service in running:
                mapping = subprocess.run(command + ["port", service, str(internal_port)], env=env, capture_output=True, text=True)
                if mapping.returncode or mapping.stdout.strip() != f"127.0.0.1:{port}":
                    raise SystemExit(f"Porta e {service} nuk përputhet me konfigurimin lokal.")
            else:
                with socket.socket() as listener:
                    try:
                        listener.bind(("127.0.0.1", port))
                    except OSError as error:
                        raise SystemExit(f"Porta {port} është e zënë nga një proces tjetër. Ai proces mbetet aktiv.") from error
        if "registry" in running:
            container = subprocess.check_output(command + ["ps", "-q", "registry"], env=env, text=True).strip()
            image = subprocess.check_output(docker + ["inspect", "--format", "{{.Image}}", container], env=env, text=True).strip()
            recipe_label = subprocess.check_output(docker + ["image", "inspect", "--format",
                '{{index .Config.Labels "' + label + '"}}', image], env=env, text=True).strip()
            if recipe_label != digest:
                raise SystemExit("Registry aktiv nuk përputhet me recetën e kandidatit. Ai mbetet aktiv.")
        if args.check and not {"registry", "ethereum"} <= running:
            raise SystemExit("Aplikacioni është aktiv, por mungon Registry ose Anvil.")
        if not args.check and not {"registry", "ethereum"} <= running:
            env["CHAINLOGIC_LOCAL_ONLY_SIGNER"] = test_signer()
            existing = subprocess.run(docker + ["image", "inspect", "--format",
                '{{index .Config.Labels "' + label + '"}}', LOCAL_IMAGE], env=env, capture_output=True, text=True)
            if existing.returncode or existing.stdout.strip() != digest:
                # A Dockerfile-only context excludes private files and DBs from the build.
                build = subprocess.run(docker + ["build", "--label", f"{label}={digest}", "-t", LOCAL_IMAGE, "-"],
                                       env=env, input=recipe)
                if build.returncode:
                    raise SystemExit(build.returncode)
            result = subprocess.run(command + ["up", "-d", "--no-recreate"], env=env)
            if result.returncode:
                raise SystemExit(result.returncode)
    deadline = time.monotonic() + 60
    while True:
        try:
            ready(registry, rpc)
            break
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if time.monotonic() >= deadline:
                raise SystemExit("Services started but the local Registry and RPC readiness checks did not pass.")
            time.sleep(0.5)
    print(f"Registry {registry}   RPC {rpc}   Chain ID 31337")


if __name__ == "__main__":
    main()
