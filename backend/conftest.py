import os
import sys
from pathlib import Path

import pytest

# Force an isolated in-memory SQLite database before `config` initializes SQLAlchemy.
os.environ["SQLALCHEMY_DATABASE_URI"] = "sqlite:///:memory:"
os.environ.setdefault("APP_SECRET_KEY", "test-secret-key")

# Add the backend directory to the Python path
backend_dir = Path(__file__).parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))


@pytest.fixture(scope="function")
def app():
    """Create and configure a test Flask application instance."""
    from config import app as flask_app
    from config import db, limiter

    # Configure the app for testing
    flask_app.config["TESTING"] = True
    flask_app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    previous_limiter_enabled = limiter.enabled
    limiter.enabled = False

    # Create the database and tables
    with flask_app.app_context():
        assert str(db.engine.url) == "sqlite:///:memory:"
        db.create_all()
        try:
            yield flask_app
        finally:
            db.session.remove()
            db.drop_all()
            limiter.enabled = previous_limiter_enabled


@pytest.fixture(scope="function")
def client(app):
    """Create a test client for the Flask application."""
    return app.test_client()


@pytest.fixture(scope="function")
def db_session(app):
    """Create a database session for testing."""
    from config import db

    with app.app_context():
        yield db.session
