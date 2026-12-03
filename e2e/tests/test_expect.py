import pytest

from expect import check_expected


def test_expect_writes_on_update(tmp_path):
    check_expected("z3", "case", {"b": 1, "a": ["ü"]}, update=True, base=tmp_path)

    written = (tmp_path / "z3" / "case.json").read_bytes()
    assert written == b'{\n  "a": [\n    "\xc3\xbc"\n  ],\n  "b": 1\n}\n'


def test_expect_passes_on_match(tmp_path):
    check_expected("z3", "case", {"a": 1}, update=True, base=tmp_path)

    check_expected("z3", "case", {"a": 1}, update=False, base=tmp_path)


def test_expect_fails_on_mismatch(tmp_path):
    check_expected("z3", "case", {"a": 1}, update=True, base=tmp_path)

    with pytest.raises(AssertionError):
        check_expected("z3", "case", {"a": 2}, update=False, base=tmp_path)


def test_expect_fails_when_file_missing(tmp_path):
    with pytest.raises(AssertionError, match="--update-expected"):
        check_expected("z3", "missing", {"a": 1}, update=False, base=tmp_path)


def test_expect_never_writes_without_flag(tmp_path):
    with pytest.raises(AssertionError):
        check_expected("z3", "case", {"a": 1}, update=False, base=tmp_path)

    assert not (tmp_path / "z3" / "case.json").exists()
