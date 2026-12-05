#!/usr/bin/env python3
"""Prépare et vérifie le contenu avant publication.

Ce que fait le script :
- valide content/topics.json, les leçons (en-tête YAML), les lots de questions et les examens ;
- exécute la correction de chaque exercice de code avec ses tests (elle doit réussir)
  et le code de départ (il doit échouer), avec le même banc de test que le navigateur ;
- génère content/index.json et sw-manifest.js (fichiers disponibles hors ligne) ;
- --check : échoue si les fichiers générés ne sont pas à jour (utilisé par la CI) ;
- --dist DOSSIER : copie le site prêt à publier dans DOSSIER.

Utilisation : python tools/prepare.py [--check] [--skip-exec] [--dist _site]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
HARNESS_DIR = ROOT / "src" / "python"
PRECACHE_DIRS = ["src", "content", "icons"]
PRECACHE_ROOT_FILES = ["index.html", "manifest.webmanifest"]
DIST_EXTRA = ["sw.js", "sw-manifest.js"]
PRIORITIES = {"très haute", "haute", "moyenne", "basse"}
QUESTION_KINDS = {"single", "multiple", "code"}
EXAM_KINDS = {"ecrit1", "ecrit2", "oral1", "oral2"}
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")

RUNNER = r"""
import json, sys
sys.path.insert(0, sys.argv[1])
from harness import run_exercise
data = json.loads(sys.stdin.read())
sys.stdout.write("\n@@RESULT@@" + run_exercise(data["code"], json.dumps(data["tests"])))
"""


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []

    def err(self, where: str, message: str) -> None:
        self.errors.append(f"{where} : {message}")


def rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def read_json(path: Path, rep: Report):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        rep.err(rel(path), f"JSON illisible ({exc})")
        return None


def parse_front_matter(text: str):
    m = re.match(r"^﻿?---\r?\n(.*?)\r?\n---[ \t]*\r?\n", text, re.S)
    if not m:
        return None, text
    meta: dict = {}
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        key, _, value = line.partition(":")
        value = value.strip()
        if value.lower() in ("true", "false"):
            parsed: object = value.lower() == "true"
        elif re.fullmatch(r"-?\d+", value):
            parsed = int(value)
        else:
            parsed = value.strip('"').strip("'")
        meta[key.strip()] = parsed
    return meta, text[m.end():]


def check_topics(rep: Report) -> dict:
    path = CONTENT / "topics.json"
    data = read_json(path, rep)
    topics: dict = {}
    if not isinstance(data, dict) or not isinstance(data.get("topics"), list):
        rep.err(rel(path), "objet {\"topics\": [...]} attendu")
        return topics
    for t in data["topics"]:
        tid = t.get("id")
        where = f"{rel(path)} [{tid}]"
        if not isinstance(tid, str) or not ID_RE.match(tid):
            rep.err(where, "id invalide")
            continue
        if tid in topics:
            rep.err(where, "id en double")
        for field in ("title", "short", "description"):
            if not isinstance(t.get(field), str) or not t[field].strip():
                rep.err(where, f"champ « {field} » manquant")
        if t.get("priority") not in PRIORITIES:
            rep.err(where, f"priorité inconnue : {t.get('priority')}")
        if not isinstance(t.get("order"), int):
            rep.err(where, "order doit être un entier")
        if not isinstance(t.get("programme"), list) or not all(isinstance(p, str) for p in t["programme"]):
            rep.err(where, "programme doit être une liste de textes")
        topics[tid] = t
    return topics


def check_lessons(rep: Report, topic_ids: set) -> list:
    lessons = []
    seen = set()
    for path in sorted((CONTENT / "lessons").glob("*.md")):
        text = path.read_text(encoding="utf-8")
        meta, body = parse_front_matter(text)
        where = rel(path)
        if meta is None:
            rep.err(where, "en-tête YAML (---) manquant")
            continue
        lid = meta.get("id")
        if not isinstance(lid, str) or not ID_RE.match(lid):
            rep.err(where, "id invalide")
            continue
        if lid in seen:
            rep.err(where, f"id en double : {lid}")
        seen.add(lid)
        if meta.get("topicId") not in topic_ids:
            rep.err(where, f"topicId inconnu : {meta.get('topicId')}")
        if not isinstance(meta.get("title"), str) or not meta["title"]:
            rep.err(where, "title manquant")
        if not isinstance(meta.get("order"), int):
            rep.err(where, "order doit être un entier")
        if not isinstance(meta.get("validated"), bool):
            rep.err(where, "validated doit valoir true ou false")
        in_code = False
        for n, line in enumerate(body.splitlines(), 1):
            if line.lstrip().startswith("```"):
                in_code = not in_code
            elif not in_code and re.match(r"^# ", line):
                rep.err(where, f"ligne {n} : pas de titre de niveau 1 (la page a déjà son h1), utilisez ##")
        if in_code:
            rep.err(where, "bloc de code ``` non fermé")
        words = len(re.findall(r"\w+", body))
        lessons.append(
            {
                "id": lid,
                "topicId": meta.get("topicId"),
                "title": meta.get("title"),
                "file": f"lessons/{path.name}",
                "order": meta.get("order", 0),
                "validated": bool(meta.get("validated")),
                "minutes": max(3, round(words / 180)),
            }
        )
    lessons.sort(key=lambda l: (l["order"], l["id"]))
    return lessons


def check_question(rep: Report, where: str, q: dict) -> None:
    kind = q.get("kind")
    if kind not in QUESTION_KINDS:
        rep.err(where, f"kind inconnu : {kind}")
        return
    for field in ("prompt", "explanation"):
        if not isinstance(q.get(field), str) or not q[field].strip():
            rep.err(where, f"champ « {field} » manquant")
    if q.get("difficulty") not in (1, 2, 3):
        rep.err(where, "difficulty doit valoir 1, 2 ou 3")
    if not isinstance(q.get("validated"), bool):
        rep.err(where, "validated doit valoir true ou false")
    if not isinstance(q.get("tags", []), list):
        rep.err(where, "tags doit être une liste")
    if kind in ("single", "multiple"):
        choices = q.get("choices")
        if not isinstance(choices, list) or len(choices) < 2:
            rep.err(where, "au moins deux choix attendus")
            return
        ids = [c.get("id") for c in choices]
        if len(set(ids)) != len(ids) or not all(isinstance(i, str) and i for i in ids):
            rep.err(where, "identifiants de choix invalides ou en double")
        if not all(isinstance(c.get("text"), str) and c["text"].strip() for c in choices):
            rep.err(where, "texte de choix manquant")
        n_ok = sum(1 for c in choices if c.get("correct") is True)
        if kind == "single" and n_ok != 1:
            rep.err(where, f"choix unique : exactement une bonne réponse attendue (trouvé {n_ok})")
        if kind == "multiple" and n_ok < 1:
            rep.err(where, "choix multiple : au moins une bonne réponse attendue")
    else:
        for field in ("title", "starter", "solution"):
            if not isinstance(q.get(field), str) or not q[field].strip():
                rep.err(where, f"exercice : champ « {field} » manquant")
        tests = q.get("tests")
        if not isinstance(tests, list) or not tests:
            rep.err(where, "exercice : au moins un test attendu")
        elif not all(isinstance(t.get("name"), str) and isinstance(t.get("code"), str) for t in tests):
            rep.err(where, "exercice : chaque test a un name et un code")


def check_questions(rep: Report, topic_ids: set):
    files = []
    questions = []
    seen = set()
    for path in sorted((CONTENT / "questions").glob("*.json")):
        data = read_json(path, rep)
        where_file = rel(path)
        if not isinstance(data, dict) or not isinstance(data.get("questions"), list):
            rep.err(where_file, "objet {\"topicId\": ..., \"questions\": [...]} attendu")
            continue
        if data.get("topicId") not in topic_ids:
            rep.err(where_file, f"topicId inconnu : {data.get('topicId')}")
        files.append(f"questions/{path.name}")
        for q in data["questions"]:
            qid = q.get("id")
            where = f"{where_file} [{qid}]"
            if not isinstance(qid, str) or not ID_RE.match(qid):
                rep.err(where, "id invalide")
                continue
            if qid in seen:
                rep.err(where, "id en double")
            seen.add(qid)
            topic = q.get("topicId", data.get("topicId"))
            if topic not in topic_ids:
                rep.err(where, f"topicId inconnu : {topic}")
            check_question(rep, where, q)
            questions.append({**q, "topicId": topic, "_file": where_file})
    return files, questions


def run_code(code: str, tests: list) -> dict:
    proc = subprocess.run(
        [sys.executable, "-I", "-c", RUNNER, str(HARNESS_DIR)],
        input=json.dumps({"code": code, "tests": tests}),
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=30,
    )
    marker = "\n@@RESULT@@"
    if marker not in proc.stdout:
        return {"passed": False, "error": proc.stderr or "aucun résultat", "results": []}
    return json.loads(proc.stdout.split(marker, 1)[1])


def run_exercises(rep: Report, questions: list) -> int:
    count = 0
    for q in questions:
        if q.get("kind") != "code" or not q.get("tests"):
            continue
        where = f"{q['_file']} [{q['id']}]"
        try:
            good = run_code(q["solution"], q["tests"])
            if not good.get("passed"):
                failed = [r["name"] + " : " + r.get("message", "") for r in good.get("results", []) if not r["ok"]]
                rep.err(where, f"la correction ne passe pas les tests ({good.get('error') or '; '.join(failed)})")
            starter = run_code(q["starter"], q["tests"])
            if starter.get("passed"):
                rep.err(where, "le code de départ passe déjà tous les tests (exercice sans intérêt)")
        except subprocess.TimeoutExpired:
            rep.err(where, "exécution trop longue (plus de 30 s)")
        count += 1
    return count


def check_exams(rep: Report) -> list:
    metas = []
    seen = set()
    for path in sorted((CONTENT / "exams").glob("*.json")):
        exam = read_json(path, rep)
        where = rel(path)
        if not isinstance(exam, dict):
            continue
        eid = exam.get("id")
        if not isinstance(eid, str) or not ID_RE.match(eid) or eid in seen:
            rep.err(where, "id invalide ou en double")
            continue
        seen.add(eid)
        if exam.get("kind") not in EXAM_KINDS:
            rep.err(where, f"kind inconnu : {exam.get('kind')}")
        for field in ("title", "intro"):
            if not isinstance(exam.get(field), str) or not exam[field].strip():
                rep.err(where, f"champ « {field} » manquant")
        phases = exam.get("phases")
        if not isinstance(phases, list) or not phases or not all(isinstance(p.get("label"), str) and isinstance(p.get("min"), int) and p["min"] > 0 for p in phases):
            rep.err(where, "phases invalides")
        elif exam.get("durationMin") != sum(p["min"] for p in phases):
            rep.err(where, "durationMin doit être la somme des durées des phases")
        if not isinstance(exam.get("validated"), bool):
            rep.err(where, "validated doit valoir true ou false")
        qids = set()
        n = 0
        for part in exam.get("parts", []):
            if not isinstance(part.get("title"), str):
                rep.err(where, "partie sans titre")
            for q in part.get("questions", []):
                qid = q.get("id")
                if not isinstance(qid, str) or not ID_RE.match(qid) or qid in qids:
                    rep.err(where, f"question {qid} : id invalide ou en double")
                qids.add(qid)
                if not isinstance(q.get("points"), (int, float)) or q["points"] <= 0:
                    rep.err(where, f"question {qid} : points > 0 attendus")
                for field in ("prompt", "corrige"):
                    if not isinstance(q.get(field), str) or not q[field].strip():
                        rep.err(where, f"question {qid} : champ « {field} » manquant")
                n += 1
        if n == 0:
            rep.err(where, "aucune question")
        metas.append(
            {
                "id": eid,
                "title": exam.get("title"),
                "kind": exam.get("kind"),
                "file": f"exams/{path.name}",
                "durationMin": exam.get("durationMin"),
                "questionCount": n,
                "validated": bool(exam.get("validated")),
            }
        )
    order = {"ecrit1": 0, "ecrit2": 1, "oral1": 2, "oral2": 3}
    metas.sort(key=lambda m: (order.get(m["kind"], 9), m["id"]))
    return metas


def precache_files() -> list[str]:
    files = list(PRECACHE_ROOT_FILES)
    for d in PRECACHE_DIRS:
        for p in sorted((ROOT / d).rglob("*")):
            if p.is_file() and not p.name.startswith("."):
                files.append(rel(p))
    return sorted(set(files))


def normalized(data: bytes) -> bytes:
    return data.replace(b"\r\n", b"\n")


def build_sw_manifest(files: list[str], overrides: dict[str, bytes]) -> str:
    h = hashlib.sha256()
    for f in files:
        h.update(f.encode())
        h.update(normalized(overrides.get(f) or (ROOT / f).read_bytes()))
    h.update(normalized((ROOT / "sw.js").read_bytes()))
    payload = {"version": h.hexdigest()[:12], "files": ["./", *files]}
    return (
        "/* Fichier généré par tools/prepare.py : ne pas modifier à la main. */\n"
        f"self.__PRECACHE = {json.dumps(payload, ensure_ascii=False, indent=1)};\n"
    )


def write_or_check(path: Path, text: str, check: bool, stale: list) -> None:
    current = path.read_text(encoding="utf-8").replace("\r\n", "\n") if path.exists() else None
    if current == text:
        return
    if check:
        stale.append(rel(path))
    else:
        path.write_text(text, encoding="utf-8", newline="\n")


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="échoue si les fichiers générés ne sont pas à jour")
    parser.add_argument("--skip-exec", action="store_true", help="ne pas exécuter les exercices de code")
    parser.add_argument("--dist", metavar="DOSSIER", help="copie le site prêt à publier")
    args = parser.parse_args()

    rep = Report()
    topics = check_topics(rep)
    topic_ids = set(topics)
    lessons = check_lessons(rep, topic_ids)
    question_files, questions = check_questions(rep, topic_ids)
    exams = check_exams(rep)
    n_exec = 0 if args.skip_exec else run_exercises(rep, questions)

    for t in topic_ids:
        if not any(l["topicId"] == t for l in lessons):
            rep.err("content", f"le thème « {t} » n'a aucune leçon")

    if rep.errors:
        print(f"{len(rep.errors)} problème(s) dans le contenu :", file=sys.stderr)
        for e in rep.errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    index = {"lessons": lessons, "questionFiles": question_files, "exams": exams}
    index_text = json.dumps(index, ensure_ascii=False, indent=2) + "\n"
    index_path = CONTENT / "index.json"
    stale: list[str] = []
    write_or_check(index_path, index_text, args.check, stale)

    files = precache_files()
    if "content/index.json" not in files:
        files = sorted([*files, "content/index.json"])
    manifest_text = build_sw_manifest(files, {"content/index.json": index_text.encode("utf-8")})
    write_or_check(ROOT / "sw-manifest.js", manifest_text, args.check, stale)

    if stale:
        print("Fichiers générés pas à jour : " + ", ".join(stale) + ". Lancez : python tools/prepare.py", file=sys.stderr)
        return 1

    n_qcm = sum(1 for q in questions if q["kind"] != "code")
    n_code = len(questions) - n_qcm
    n_ok = sum(1 for q in questions if q.get("validated")) + sum(1 for l in lessons if l["validated"])
    print(
        f"Contenu valide : {len(topics)} thèmes, {len(lessons)} leçons, {n_qcm} QCM, {n_code} exercices "
        f"({n_exec} corrections exécutées et vérifiées), {len(exams)} examens blancs. "
        f"Éléments relus (validated) : {n_ok}. Fichiers hors ligne : {len(files)}."
    )

    if args.dist:
        dist = (ROOT / args.dist).resolve()
        if dist == ROOT or ROOT not in dist.parents:
            print("--dist doit désigner un sous-dossier du projet.", file=sys.stderr)
            return 1
        if dist.exists():
            shutil.rmtree(dist)
        for f in [*files, *DIST_EXTRA]:
            target = dist / f
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / f, target)
        (dist / ".nojekyll").write_text("", encoding="utf-8")
        print(f"Site copié dans {rel(dist)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
