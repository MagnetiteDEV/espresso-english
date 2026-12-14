#!/usr/bin/env python3
"""Validate converted American phonetics against the CMU Pronouncing
Dictionary (via the `pronouncing` pip package). Validation oracle only:
not a runtime or import dependency.

Usage: python3 scripts/check_phonetics_cmu.py [--examples N]
Reads public/data/vocabulary-*.json (already converted), compares segment
sequences ignoring stress, syllable dots and length marks, and reports the
mismatch rate over entries CMU covers. For words with several CMU variants
(read/live/wind) the closest variant is used.
"""
import glob
import json
import pathlib
import re
import sys

try:
    import pronouncing
except ImportError:
    print("pronouncing not installed; pip install pronouncing", file=sys.stderr)
    sys.exit(2)

ARPABET = {
    "AA": ["ɑ"], "AE": ["æ"], "AO": ["ɔ"], "AW": ["aʊ"], "AY": ["aɪ"],
    "B": ["b"], "CH": ["tʃ"], "D": ["d"], "DH": ["ð"], "EH": ["ɛ"],
    "EY": ["eɪ"], "F": ["f"], "G": ["ɡ"], "HH": ["h"], "IH": ["ɪ"],
    "IY": ["i"], "JH": ["dʒ"], "K": ["k"], "L": ["l"], "M": ["m"],
    "N": ["n"], "NG": ["ŋ"], "OW": ["oʊ"], "OY": ["ɔɪ"], "P": ["p"],
    "R": ["r"], "S": ["s"], "SH": ["ʃ"], "T": ["t"], "TH": ["θ"],
    "UH": ["ʊ"], "UW": ["u"], "V": ["v"], "W": ["w"], "Y": ["j"],
    "Z": ["z"], "ZH": ["ʒ"],
}
MULTI = ["tʃ", "dʒ", "aɪ", "aʊ", "ɔɪ", "eɪ", "oʊ"]


def arpabet_segments(phones):
    out = []
    for ph in phones.split():
        base, stress = ph[:2], ph[2:]
        if base == "AH":
            out.append("ʌ" if stress in ("1", "2") else "ə")
        elif base == "ER":
            out.extend(["ɝ"] if stress in ("1", "2") else ["ə", "r"])
        else:
            out.extend(ARPABET[base])
    return out


def ipa_segments(phonetic):
    # Syllable dots are boundaries: /drɔ.ɪŋ/ is ɔ + ɪ, not the diphthong ɔɪ.
    s = phonetic.strip("/").replace("ˈ", "").replace("ˌ", "")
    s = s.replace("ː", "").replace("ɹ", "r")
    out = []
    for syllable in s.split("."):
        i = 0
        while i < len(syllable):
            for m in MULTI:
                if syllable.startswith(m, i):
                    out.append(m)
                    i += len(m)
                    break
            else:
                if syllable[i] != " ":
                    out.append(syllable[i])
                i += 1
    # Syllabic consonants: source /dʒʌŋɡl/ == CMU /dʒʌŋɡəl/. Insert ə
    # before l/n/m when preceded by a consonant and not followed by a vowel.
    vowels = {"aɪ", "aʊ", "ɔɪ", "eɪ", "oʊ", "a", "e", "i", "o", "u",
              "æ", "ɑ", "ɔ", "ɛ", "ɪ", "ʊ", "ʌ", "ə", "ɝ"}
    norm = []
    for idx, seg in enumerate(out):
        if (seg == "l" and norm and norm[-1] not in vowels
                and (idx + 1 == len(out) or out[idx + 1] not in vowels)) or (
                seg == "n" and norm and norm[-1] in "ʃʒsztdkɡfvθð"
                and (idx + 1 == len(out) or out[idx + 1] not in vowels)):
            norm.append("ə")
        norm.append(seg)
    return norm


def edit_distance(a, b):
    dp = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, dp[0] = dp[0], i
        for j, y in enumerate(b, 1):
            cur = dp[j]
            dp[j] = min(dp[j] + 1, dp[j - 1] + 1, prev + (x != y))
            prev = cur
    return dp[-1]


def main():
    examples = 40
    if "--examples" in sys.argv:
        examples = int(sys.argv[sys.argv.index("--examples") + 1])
    root = pathlib.Path(__file__).resolve().parent.parent
    vocab = []
    for f in sorted(glob.glob(str(root / "public/data/vocabulary-*.json"))):
        vocab.extend(json.loads(pathlib.Path(f).read_text(encoding="utf-8")))

    covered = matched = 0
    mismatches = []
    for entry in vocab:
        word_tokens = entry["word"].strip().lower().split()
        phon_tokens = entry["phonetic"].strip("/").split()
        if len(word_tokens) != len(phon_tokens):
            continue
        for word, phon in zip(word_tokens, phon_tokens):
            word = re.sub(r"[^a-z']", "", word)
            variants = [v for v in pronouncing.phones_for_word(word)
                        if all(ph[:2] in ARPABET or ph[:2] in ("AH", "ER")
                               for ph in v.split())]
            if not variants:
                continue
            covered += 1
            ours = ipa_segments(phon)
            best = min((arpabet_segments(v) for v in variants),
                       key=lambda seg: edit_distance(ours, seg))
            if ours == best:
                matched += 1
            else:
                mismatches.append((word, phon, "".join(best),
                                   edit_distance(ours, best)))
    print(f"vocabulary entries: {len(vocab)}")
    print(f"CMU-covered word tokens: {covered}")
    print(f"exact segment matches: {matched} ({matched / covered:.1%})")
    print(f"mismatches: {len(mismatches)} ({len(mismatches) / covered:.1%})")
    for word, ours, cmu, dist in mismatches[:examples]:
        print(f"  {word}: ours {ours}  cmu /{cmu}/  (edit {dist})")


if __name__ == "__main__":
    main()
