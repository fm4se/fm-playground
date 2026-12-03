import re
from collections.abc import Iterable

UUID = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b")
ALLOY_TMP = re.compile(r"alloy_(?:heredoc|diff_left_|diff_right_)\d+\.als")
TMP_PATH = re.compile(r"/tmp/tmp\w+(?:\.\w+)?")
TMP_DFY = re.compile(r"\btmp\w+\.dfy\b")
HTML_TAG = re.compile(r"</?(?:span|i)\b[^>]*>")
DEFINE_FUN = re.compile(r"\(define-fun\s+([^\s()]+)")
VERDICTS = {"sat", "unsat", "unknown"}


def scrub(text: str, permalinks: Iterable[str] = ()) -> str:
    for permalink in permalinks:
        text = text.replace(permalink, "<permalink>")
        text = text.replace(permalink.replace("-", "_"), "<permalink>")
    text = UUID.sub("<uuid>", text)
    text = ALLOY_TMP.sub("<tmp>.als", text)
    text = TMP_PATH.sub("<tmp>", text)
    return TMP_DFY.sub("<tmp>", text)


def strip_html(text: str) -> str:
    return HTML_TAG.sub("", text)


def smt_shape(text: str) -> dict:
    lines = [line.strip() for line in strip_html(text).splitlines()]
    return {
        "verdicts": [line for line in lines if line in VERDICTS],
        "model_vars": sorted(set(DEFINE_FUN.findall(text))),
    }
