import re
from pathlib import Path

E2E_DIR = Path(__file__).resolve().parents[1]
CI_FILE = E2E_DIR.parent / ".github" / "workflows" / "ci.yml"
COMPOSE_FILE = E2E_DIR / "compose.e2e.yml"


def compose_build_services() -> set:
    """Services of compose.e2e.yml that have a build: section."""
    services, current = set(), None
    for line in COMPOSE_FILE.read_text(encoding="utf-8").splitlines():
        service = re.fullmatch(r"  ([a-z0-9-]+):", line)
        if service:
            current = service.group(1)
        elif current and line.strip() == "build:":
            services.add(current)
    return services


def ci_bake_targets() -> set:
    text = CI_FILE.read_text(encoding="utf-8")
    lists = re.findall(r'targets="(?:\$targets )?([a-z0-9 -]+)"', text)
    return {target for names in lists for target in names.split()}


def test_ci_builds_every_image_of_the_test_stack():
    assert ci_bake_targets() == compose_build_services()
