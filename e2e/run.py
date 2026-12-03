import argparse
import os
import subprocess
import sys
from pathlib import Path
from typing import IO, Optional

HERE = Path(__file__).resolve().parent
COMPOSE_FILE = HERE / "compose.e2e.yml"
PROJECT = "fmp-e2e"
LOG_DIR = HERE / "logs"
WAIT_TIMEOUT_S = "900"


def compose(*args: str, stdout: Optional[IO[str]] = None) -> int:
    """Run `docker compose` on the test stack and return its exit code."""
    command = ["docker", "compose", "-f", str(COMPOSE_FILE), "-p", PROJECT, *args]
    return subprocess.call(command, stdout=stdout)


def run_pytest(pytest_args: list) -> int:
    env = {**os.environ, "E2E_REQUIRE_STACK": "1"}
    return subprocess.call([sys.executable, "-m", "pytest", *pytest_args], cwd=HERE, env=env)


def save_logs() -> None:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_file = LOG_DIR / "compose.log"
    with open(log_file, "w", encoding="utf-8") as out:
        compose("logs", "--no-color", stdout=out)
    print(f"Service logs saved to {log_file}")


def parse_args(argv: Optional[list]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run the FM Playground end-to-end suite.")
    parser.add_argument("--keep", action="store_true", help="leave the stack running afterwards")
    parser.add_argument("--no-build", action="store_true", help="do not rebuild the images")
    parser.add_argument("-k", dest="k", help="only run tests matching this pytest expression")
    return parser.parse_args(argv)


def main(argv: Optional[list] = None) -> int:
    args = parse_args(argv)
    up = ["up", "-d", "--wait", "--wait-timeout", WAIT_TIMEOUT_S]
    if not args.no_build:
        up.append("--build")
    try:
        compose("down", "-v", "--remove-orphans")
        if compose(*up) != 0:
            print("The test stack did not start (or a service never became healthy).")
            save_logs()
            return 1
        result = run_pytest(["-k", args.k] if args.k else [])
        if result != 0:
            save_logs()
        return result
    except KeyboardInterrupt:
        return 130
    finally:
        if not args.keep:
            compose("down", "-v")


if __name__ == "__main__":
    sys.exit(main())
