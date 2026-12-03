import os
import sys
import tempfile
from pathlib import Path

import pytest

# Force an isolated in-memory SQLite database before `config` initializes SQLAlchemy.
os.environ["SQLALCHEMY_DATABASE_URI"] = "sqlite:///:memory:"
os.environ.setdefault("APP_SECRET_KEY", "test-secret-key")

# Add the backend directory to the Python path
backend_dir = Path(__file__).parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))


def _wire_shared_app():
    """Set up the shared app once, before any test sends a request

    Flask refuses blueprint registration and new request hooks once an app has handled a
    request, and every test file shares config.app, so this cannot happen inside fixtures
    """
    from flask_login import LoginManager
    from flask_session import Session

    from config import app as flask_app
    from routes.authentication import authentication
    from routes.playground import routes
    from routes.test_login import register_test_login

    flask_app.config["SESSION_TYPE"] = "filesystem"
    flask_app.config["SESSION_FILE_DIR"] = tempfile.mkdtemp(prefix="fmp-test-sessions-")
    Session(flask_app)
    if not hasattr(flask_app, "login_manager"):
        login_manager = LoginManager()
        login_manager.init_app(flask_app)
        login_manager.user_loader(lambda user_id: None)
    if "routes" not in flask_app.blueprints:
        flask_app.register_blueprint(routes)
    if "authentication" not in flask_app.blueprints:
        flask_app.register_blueprint(authentication)
    if "test_login" not in flask_app.blueprints:
        register_test_login(flask_app, {"FMP_TEST_LOGIN": "true", "FLASK_ENV": "development"})


_wire_shared_app()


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


@pytest.fixture(scope="function")
def save_client(app):
    """Test client with the playground routes and a server-side session"""
    app.config["RATELIMIT_ENABLED"] = False
    return app.test_client()
