#!/usr/bin/env python3
"""Import the user-supplied IELTS Excel bank into split JSON under public/data/.

Usage:
    python3 scripts/import-content.py [source_dir]

source_dir defaults to ~/workspace/user/files and must contain the five
workbooks named in FILES below. The script validates counts, unique IDs and
answer-in-options and fails loudly (exit 1) on any mismatch, so a changed
bank cannot silently produce wrong data.
"""
import collections
import json
import pathlib
import sys

import openpyxl

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from phonetics import convert_explanation, convert_phonetic  # noqa: E402

FILES = {
    "vocabulary": "1-IELTS-Vocabulary-A1-C2__1__5_3o1n.xlsx",
    "grammar": "2-IELTS-Grammar-A1-C2__1__7_ze8c.xlsx",
    "writing": "3-IELTS-Writing-Tasks__1__8_95d7.xlsx",
    "grammar_tests": "4-IELTS-Grammar-Tests-A1-C2__1__9_d8r2.xlsx",
    "vocab_tests": "5-IELTS-Vocab-Tests-A1-C2__1__6_n8w0.xlsx",
}

IELTS_TRACK = "Cambridge Vocabulary for IELTS"
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "IELTS"]

EXPECTED = {
    "vocabulary_levels": {"A1": 700, "A2": 619, "B1": 651, "B2": 762,
                          "C1": 717, "C2": 667, "IELTS": 351},
    "grammar_levels": {"A2": 17, "B1": 51, "B2": 53, "C1": 19},
    "grammar_categories": 20,
    "grammar_test_levels": {"A2": 60, "B1": 120, "B2": 140, "C1": 100},
    "grammar_test_types": {"mcq": 180, "gap_fill": 140, "error_correction": 100},
    "vocab_test_levels": {"A1": 150, "A2": 150, "B1": 180, "B2": 200,
                          "C1": 200, "C2": 160, "IELTS": 120},
    "writing_tasks": {"Task 1 Academic": 30, "Task 1 General": 15, "Task 2": 60},
    "writing_types": 14,
    "writing_phrases": 96,
    "band_descriptors": 5,
}

errors = []


def check(label, actual, expected):
    if actual != expected:
        errors.append(f"{label}: expected {expected!r}, got {actual!r}")


def sheet_rows(path, sheet):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    if sheet not in wb.sheetnames:
        errors.append(f"{path.name}: sheet {sheet!r} missing (have {wb.sheetnames})")
        return []
    it = wb[sheet].iter_rows(values_only=True)
    header = next(it)
    return [dict(zip(header, row)) for row in it if any(v is not None for v in row)]


def s(value):
    return "" if value is None else str(value).strip()


def level_of(raw):
    raw = s(raw)
    return "IELTS" if raw == IELTS_TRACK else raw


def unique_ids(label, rows):
    ids = [s(r["id"]) for r in rows]
    dupes = [i for i, n in collections.Counter(ids).items() if n > 1]
    if dupes:
        errors.append(f"{label}: duplicate ids {dupes[:10]}")
    if any(not i for i in ids):
        errors.append(f"{label}: empty id present")


def options_of(row):
    raw = s(row.get("options"))
    return [o.strip() for o in raw.split("|") if o.strip()] if raw else []


def main():
    source_dir = pathlib.Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 \
        else pathlib.Path.home() / "workspace/user/files"
    out_dir = pathlib.Path(__file__).resolve().parent.parent / "public/data"
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {k: source_dir / name for k, name in FILES.items()}
    for k, p in paths.items():
        if not p.exists():
            errors.append(f"missing source file for {k}: {p}")
    if errors:
        fail()

    # ---- Vocabulary -------------------------------------------------------
    vocab_rows = sheet_rows(paths["vocabulary"], "vocabulary")
    unique_ids("vocabulary", vocab_rows)
    words = [s(r["word"]).lower() for r in vocab_rows]
    check("vocabulary unique words", len(set(words)), len(words))
    vocab_by_level = collections.defaultdict(list)
    for r in vocab_rows:
        level = level_of(r["level"])
        if level not in LEVELS:
            errors.append(f"vocabulary id={r['id']}: unknown level {r['level']!r}")
            continue
        vocab_by_level[level].append({
            "id": f"v-{s(r['id'])}",
            "sourceId": s(r["id"]),
            "level": level,
            "unit": int(r["unit"]),
            "unitTitleEn": s(r["unit_title_en"]),
            "unitTitleFa": s(r["unit_title_fa"]),
            "word": s(r["word"]),
            "phonetic": convert_phonetic(s(r["word"]), s(r["phonetic"])),
            "meaningFa": s(r["meaning_fa"]),
            "pos": s(r["pos"]),
            "exampleEn": s(r["example"]),
            "exampleFa": s(r["example_fa"]),
        })
    check("vocabulary levels",
          {l: len(vocab_by_level[l]) for l in LEVELS},
          EXPECTED["vocabulary_levels"])

    # ---- Grammar cards ----------------------------------------------------
    grammar_rows = sheet_rows(paths["grammar"], "grammar_cards")
    unique_ids("grammar_cards", grammar_rows)
    grammar = []
    for r in grammar_rows:
        examples = []
        for line in s(r["examples"]).splitlines():
            line = line.strip()
            if not line:
                continue
            if " — " not in line:
                errors.append(f"grammar {r['id']}: example without ' — ': {line[:60]}")
                continue
            en, fa = line.rsplit(" — ", 1)
            examples.append({"en": en.strip(), "fa": fa.strip()})
        if len(examples) != 3:
            errors.append(f"grammar {r['id']}: expected 3 examples, got {len(examples)}")
        grammar.append({
            "id": f"g-{s(r['id'])}",
            "sourceId": s(r["id"]),
            "category": s(r["category"]),
            "categoryFa": s(r["category_fa"]),
            "title": s(r["title"]),
            "titleFa": s(r["title_fa"]),
            "level": level_of(r["level"]),
            "band": s(r["band"]),
            "ruleFa": s(r["rule_fa"]),
            "formula": s(r["formula"]),
            "examples": examples,
            "ieltsNoteFa": s(r["ielts_note_fa"]),
            "commonError": s(r["common_error"]),
            "correction": s(r["correction"]),
        })
    check("grammar levels",
          dict(collections.Counter(c["level"] for c in grammar)),
          EXPECTED["grammar_levels"])
    check("grammar categories",
          len({c["category"] for c in grammar}), EXPECTED["grammar_categories"])

    # ---- Writing ----------------------------------------------------------
    prompt_rows = sheet_rows(paths["writing"], "writing_prompts")
    type_rows = sheet_rows(paths["writing"], "writing_types")
    phrase_rows = sheet_rows(paths["writing"], "writing_phrases")
    band_rows = sheet_rows(paths["writing"], "band_descriptors")
    unique_ids("writing_prompts", prompt_rows)
    check("writing tasks",
          dict(collections.Counter(s(r["task"]) for r in prompt_rows)),
          EXPECTED["writing_tasks"])
    check("writing types", len(type_rows), EXPECTED["writing_types"])
    check("writing phrases", len(phrase_rows), EXPECTED["writing_phrases"])
    check("band descriptors", len(band_rows), EXPECTED["band_descriptors"])

    writing = {
        "prompts": [{
            "id": f"w-{s(r['id'])}",
            "sourceId": s(r["id"]),
            "task": s(r["task"]),
            "type": s(r["type"]),
            "topic": s(r["topic"]),
            "promptEn": s(r["prompt"]),
            "dataOrBullets": "" if s(r["data_or_bullets"]) == "[]" else s(r["data_or_bullets"]),
            "minWords": int(r["min_words"]),
            "timeMinutes": int(r["time_minutes"]),
        } for r in prompt_rows],
        "types": [{
            "task": s(r["task"]),
            "type": s(r["type"]),
            "typeFa": s(r["type_fa"]),
            "descriptionFa": s(r["description_fa"]),
            "structure": [l.strip() for l in s(r["structure"]).splitlines() if l.strip()],
            "keyPhrases": [l.strip() for l in s(r["key_phrases"]).splitlines() if l.strip()],
        } for r in type_rows],
        "phrases": [{
            "function": s(r["function"]),
            "functionFa": s(r["function_fa"]),
            "phrase": s(r["phrase"]),
            "meaningFa": s(r["meaning_fa"]),
            "example": s(r["example"]),
        } for r in phrase_rows],
        # Source header 'task' actually holds the Task Achievement descriptor.
        "bandDescriptors": [{
            "band": s(r["band"]),
            "taskAchievement": s(r["task"]),
            "coherenceCohesion": s(r["coherence_cohesion"]),
            "lexicalResource": s(r["lexical_resource"]),
            "grammar": s(r["grammar"]),
        } for r in band_rows],
    }

    # ---- Grammar tests ------------------------------------------------------
    gt_rows = sheet_rows(paths["grammar_tests"], "grammar_tests")
    unique_ids("grammar_tests", gt_rows)
    grammar_tests = []
    for r in gt_rows:
        options = options_of(r)
        answer = s(r["answer"])
        qtype = s(r["type"])
        if qtype == "error_correction":
            if options:
                errors.append(f"grammar test {r['id']}: error_correction must have no options")
            if not answer:
                errors.append(f"grammar test {r['id']}: empty answer")
            correct_index = -1
        else:
            if len(options) != 4:
                errors.append(f"grammar test {r['id']}: expected 4 options, got {len(options)}")
            if answer not in options:
                errors.append(f"grammar test {r['id']}: answer not in options")
            correct_index = options.index(answer) if answer in options else -1
        grammar_tests.append({
            "id": f"gt-{s(r['id'])}",
            "sourceId": s(r["id"]),
            "type": qtype,
            "level": level_of(r["level"]),
            "topic": s(r["grammar_topic"]),
            "prompt": s(r["question"]),
            "promptDir": "ltr",
            "options": options,
            "correctIndex": correct_index,
            "answerText": answer if qtype == "error_correction" else "",
            "typed": qtype == "error_correction",
            "explanationFa": s(r["explanation_fa"]),
            "sourceRef": s(r["grammar_topic"]),
        })
    check("grammar test levels",
          dict(collections.Counter(q["level"] for q in grammar_tests)),
          EXPECTED["grammar_test_levels"])
    check("grammar test types",
          dict(collections.Counter(q["type"] for q in grammar_tests)),
          EXPECTED["grammar_test_types"])

    # ---- Vocab tests --------------------------------------------------------
    vt_rows = sheet_rows(paths["vocab_tests"], "vocab_tests")
    unique_ids("vocab_tests", vt_rows)
    vocab_tests_by_level = collections.defaultdict(list)
    for r in vt_rows:
        options = options_of(r)
        answer = s(r["answer"])
        if len(options) != 4:
            errors.append(f"vocab test {r['id']}: expected 4 options, got {len(options)}")
        if answer not in options:
            errors.append(f"vocab test {r['id']}: answer not in options")
        level = level_of(r["level"])
        vocab_tests_by_level[level].append({
            "id": f"vt-{s(r['id'])}",
            "sourceId": s(r["id"]),
            "type": s(r["type"]),
            "typeFa": s(r["type_fa"]),
            "level": level,
            "unit": s(r["unit"]),
            "word": s(r["word"]),
            "phonetic": convert_phonetic(s(r["word"]), s(r["phonetic"])),
            "prompt": s(r["question"]),
            "promptDir": "ltr",
            "options": options,
            "correctIndex": options.index(answer) if answer in options else -1,
            "answerText": "",
            "typed": False,
            "explanationFa": convert_explanation(s(r["word"]), s(r["phonetic"]), s(r["explanation_fa"])),
            "sourceRef": s(r["word"]),
        })
    check("vocab test levels",
          {l: len(vocab_tests_by_level[l]) for l in LEVELS},
          EXPECTED["vocab_test_levels"])

    if errors:
        fail()

    # ---- Emit ---------------------------------------------------------------
    def emit(name, payload):
        path = out_dir / name
        path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
                        encoding="utf-8")
        return path.stat().st_size

    sizes = {}
    for level in LEVELS:
        sizes[f"vocabulary-{level.lower()}.json"] = emit(
            f"vocabulary-{level.lower()}.json", vocab_by_level[level])
        sizes[f"vocab-tests-{level.lower()}.json"] = emit(
            f"vocab-tests-{level.lower()}.json", vocab_tests_by_level[level])
    sizes["grammar-cards.json"] = emit("grammar-cards.json", grammar)
    sizes["grammar-tests.json"] = emit("grammar-tests.json", grammar_tests)
    sizes["writing.json"] = emit("writing.json", writing)

    manifest = {
        "version": 1,
        "source": "User-supplied IELTS Excel bank (5 workbooks); structure follows "
                  "Cambridge IELTS materials per the files' own descriptions. "
                  "No official Cambridge endorsement is claimed.",
        "phoneticNote": "Phonetics converted to American English (en-US) IPA "
                        "at import (rhotic, /oʊ/, BATH /æ/, yod-dropping, no "
                        "length marks); see scripts/phonetics.py.",
        "counts": {
            "vocabulary": {l: len(vocab_by_level[l]) for l in LEVELS},
            "vocabularyTotal": sum(len(v) for v in vocab_by_level.values()),
            "grammarCards": len(grammar),
            "grammarCardLevels": dict(collections.Counter(c["level"] for c in grammar)),
            "grammarCategories": sorted({c["category"] for c in grammar}),
            "vocabTests": {l: len(vocab_tests_by_level[l]) for l in LEVELS},
            "vocabTestsTotal": sum(len(v) for v in vocab_tests_by_level.values()),
            "grammarTests": len(grammar_tests),
            "grammarTestLevels": dict(collections.Counter(q["level"] for q in grammar_tests)),
            "writingPrompts": len(writing["prompts"]),
            "writingTypes": len(writing["types"]),
            "writingPhrases": len(writing["phrases"]),
            "bandDescriptors": len(writing["bandDescriptors"]),
        },
        "files": sizes,
    }
    sizes["manifest.json"] = emit("manifest.json", manifest)
    total = sum(sizes.values())
    print(f"OK: vocabulary {manifest['counts']['vocabularyTotal']}, "
          f"grammar cards {len(grammar)}, vocab tests {manifest['counts']['vocabTestsTotal']}, "
          f"grammar tests {len(grammar_tests)}, writing prompts {len(writing['prompts'])}")
    for name, size in sorted(sizes.items()):
        print(f"  {name}: {size / 1024:.1f} KB")
    print(f"  total data: {total / 1024:.1f} KB")


def fail():
    print("IMPORT FAILED:", file=sys.stderr)
    for e in errors:
        print(f"  - {e}", file=sys.stderr)
    sys.exit(1)


if __name__ == "__main__":
    main()
