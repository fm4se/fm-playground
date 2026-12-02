import os
import re
import subprocess
import sys
import tempfile

LIMBOOLE_EXE = "lib/limbooleAPE.exe"


def run_limboole(code: str, check_sat: bool) -> str:
    tmp_file = tempfile.NamedTemporaryFile(mode="w", delete=False, suffix=".limboole")
    tmp_file.write(code)
    tmp_file.close()
    prefix = (
        ["sh", LIMBOOLE_EXE]
        if sys.platform.startswith(("linux", "darwin"))
        else [LIMBOOLE_EXE]
    )
    try:
        if check_sat:
            command = [*prefix, "-s", tmp_file.name]
        else:
            command = [*prefix, tmp_file.name]
        result = subprocess.run(command, capture_output=True, text=True, timeout=5)
        if result.returncode != 0:
            return prettify_error(result.stderr)
        return result.stdout
    except subprocess.TimeoutExpired:
        return "Timeout expired"
    finally:
        if os.path.exists(tmp_file.name):
            os.remove(tmp_file.name)


def prettify_error(stderr: str) -> str:
    modified_stderr = re.sub(r"^.*\.limboole:", "<stdin>:", stderr)
    return modified_stderr
