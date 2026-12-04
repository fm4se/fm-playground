from normalize import scrub, smt_shape, strip_html


def test_scrub_replaces_permalink_forms():
    text = "tint-clerk-angled-ripple-py/module_.py and tint_clerk_angled_ripple.java"

    assert scrub(text, ["tint-clerk-angled-ripple"]) == (
        "<permalink>-py/module_.py and <permalink>.java"
    )


def test_scrub_replaces_uuid_and_temp_paths():
    assert scrub("id 4888cccc-fbad-4fea-ad83-2fedd2e3529e") == "id <uuid>"
    assert scrub("/tmp/tmp4u__wsqj.dfy(9,11): Error") == "<tmp>(9,11): Error"
    assert scrub("errors detected in tmp4u__wsqj.dfy") == "errors detected in <tmp>"
    assert scrub("file /tmp/tmprnvbhckx: line 2") == "file <tmp>: line 2"
    assert scrub("in /tmp/alloy_heredoc4547312078857112839.als at") == "in /tmp/<tmp>.als at"
    assert scrub("in /tmp/alloy_diff_right_17292790487425646531.als at") == "in /tmp/<tmp>.als at"


def test_scrub_keeps_line_numbers():
    text = "at line 2 column 1: lines < 4 5 >, redundant [3]"

    assert scrub(text) == text


def test_strip_html():
    assert strip_html("<i style='color: red;'>x</i>") == "x"
    assert strip_html("<span style='color: orange;'>warn</span>\nsat") == "warn\nsat"


def test_smt_shape():
    result = (
        "<span style='color: orange;'>No logic specified.</span>\nsat\n(\n"
        "  (define-fun y () Int\n    2)\n  (define-fun x () Int\n    6)\n)\n"
    )

    assert smt_shape(result) == {"verdicts": ["sat"], "model_vars": ["x", "y"]}


def test_smt_shape_unsat_and_errors():
    assert smt_shape("unsat\n") == {"verdicts": ["unsat"], "model_vars": []}
    assert smt_shape('(error "line 3")\n') == {"verdicts": [], "model_vars": []}
