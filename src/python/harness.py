"""Banc de test des exercices de code.

Utilisé à l'identique par le navigateur (Pyodide, dans un Web Worker) et par
tools/prepare.py (vérification des corrections avant publication).
Le code de l'utilisateur s'exécute dans un espace de noms neuf à chaque essai.
"""
import io
import json
import sys
import traceback

MAX_OUTPUT = 20000


def _no_input(*args, **kwargs):
    raise RuntimeError("input() n'est pas disponible ici : passez les valeurs en paramètres de fonction.")


def _format_exc(exc):
    lines = traceback.format_exception(type(exc), exc, exc.__traceback__)
    keep = [line for line in lines if "harness" not in line and "<exec>" not in line]
    return "".join(keep)[-4000:]


def _run(user_code, tests, out):
    result = {"error": None, "errorType": None, "results": []}
    namespace = {"__name__": "__exercice__", "input": _no_input}
    try:
        exec(compile(user_code, "<votre code>", "exec"), namespace)
    except BaseException as exc:  # SyntaxError, exception au chargement, exit()...
        result["error"] = _format_exc(exc)
        result["errorType"] = type(exc).__name__
        return result
    for test in tests:
        name = test.get("name", "test")
        try:
            exec(compile(test["code"], "<test : " + name + ">", "exec"), namespace)
            result["results"].append({"name": name, "ok": True})
        except AssertionError as exc:
            message = str(exc) or "le résultat obtenu n'est pas celui attendu"
            result["results"].append({"name": name, "ok": False, "message": message})
        except BaseException as exc:
            result["results"].append(
                {"name": name, "ok": False, "message": type(exc).__name__ + " : " + str(exc)}
            )
    return result


def run_exercise(user_code, tests_json):
    """Exécute le code puis chaque test ; renvoie un JSON (chaîne)."""
    tests = json.loads(tests_json)
    out = io.StringIO()
    old_stdout = sys.stdout
    sys.stdout = out
    try:
        result = _run(user_code, tests, out)
    finally:
        sys.stdout = old_stdout
    result["stdout"] = out.getvalue()[:MAX_OUTPUT]
    result["passed"] = result["error"] is None and all(r["ok"] for r in result["results"])
    return json.dumps(result)
