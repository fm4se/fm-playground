import os

from flask_caching import Cache
from flask_compress import Compress
from flask_cors import CORS
from flask_login import LoginManager
from flask_session import Session

from config import app
from db.models import User
from db.tables import create_tables
from routes.authentication import authentication
from routes.playground import routes
from routes.test_login import register_test_login

Session(app)
app.app_context().push()
# Configure CORS to allow frontend origin(s) to send/receive cookies
allowed_origins = os.getenv("CORS_ALLOWED_ORIGINS", "*")
if allowed_origins == "*":
    CORS(app, supports_credentials=True)
else:
    origins = [o.strip() for o in allowed_origins.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}}, supports_credentials=True)
cache = Cache(app)
Compress(app)
create_tables()  # safe when several gunicorn workers start at once
app.register_blueprint(routes)
app.register_blueprint(authentication)
register_test_login(app, os.environ)  # only with FMP_TEST_LOGIN=true in development
login_manager = LoginManager()
login_manager.init_app(app)


@login_manager.user_loader
def load_user(user_id):
    """
    This callback is used to reload the user object from the user ID stored in the session.
    It should take the unicode ID of a user, and return the corresponding user object.
    """
    return User.get(user_id)


if __name__ == "__main__":
    app.run(port=8000)
