from sqlalchemy import text

from config import db

# Any fixed number works, as long as every worker uses the same one
TABLE_CREATION_LOCK_ID = 0x464D50


def create_tables() -> None:
    """Create missing tables; call inside an app context."""
    if db.engine.dialect.name != "postgresql":
        db.create_all()
        return
    with db.engine.begin() as connection:
        # Held until this transaction ends- until the tables are committed.
        connection.execute(
            text("SELECT pg_advisory_xact_lock(:lock_id)"), {"lock_id": TABLE_CREATION_LOCK_ID}
        )
        db.metadata.create_all(bind=connection)
