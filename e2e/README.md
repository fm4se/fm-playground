# End-to-end suite

## Running it

```
cd e2e
poetry install
npm ci --prefix node
poetry run python run.py              # build, start, wait until healthy, test, stop
poetry run python run.py --keep       # leave the stack running afterwards to debug
poetry run python run.py --no-build   # reuse the images from the last build
poetry run python run.py -k health    # only tests matching a pytest -k expression
```
