from z3_exec.model_iteration import get_next_model, iterate_models

ONE_MODEL = "(declare-const a Bool)\n(assert a)\n(check-sat)\n(get-model)\n"


def test_next_model_after_the_last_one_is_404(client):
    spec_id = iterate_models(ONE_MODEL)
    assert get_next_model(spec_id) is not None  # the only model, shown by model-iteration

    response = client.get("/smt/next/", params={"specId": spec_id, "p": "unused"})

    assert response.status_code == 404
    assert response.json() == {"detail": "No more models or cache exhausted"}


def test_get_next_model_returns_none_when_exhausted():
    spec_id = iterate_models(ONE_MODEL)
    get_next_model(spec_id)

    assert get_next_model(spec_id) is None
