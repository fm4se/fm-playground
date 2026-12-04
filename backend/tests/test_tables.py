from sqlalchemy import inspect

from db.tables import TABLE_CREATION_LOCK_ID, create_tables


def test_create_tables_creates_every_table(app):
    from config import db

    db.drop_all()

    create_tables()

    assert set(inspect(db.engine).get_table_names()) >= {"users", "code", "data", "data_details"}


def test_create_tables_is_idempotent(app):
    # Every gunicorn worker calls it at start
    from config import db

    create_tables()
    create_tables()

    assert "data" in inspect(db.engine).get_table_names()


def test_table_creation_lock_id_is_a_fixed_bigint():
    # All workers must agree on the advisory lock and Postgres takes a signed 64-bit key.
    assert isinstance(TABLE_CREATION_LOCK_ID, int)
    assert -(2**63) <= TABLE_CREATION_LOCK_ID < 2**63
