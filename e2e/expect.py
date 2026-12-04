import json
from pathlib import Path

EXPECTED_DIR = Path(__file__).resolve().parent / "expected"


def _format(value) -> str:
    return json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def check_expected(tool: str, case: str, actual, update: bool, base: Path = EXPECTED_DIR) -> None:
    path = base / tool / f"{case}.json"
    if update:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(_format(actual).encode("utf-8"))
        return
    if not path.exists():
        raise AssertionError(f"no expected result for {tool}/{case}; run with --update-expected")
    expected = json.loads(path.read_text(encoding="utf-8"))
    actual = json.loads(_format(actual))
    assert actual == expected
