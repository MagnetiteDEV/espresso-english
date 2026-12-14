"""Unit tests for the British -> American IPA converter (scripts/phonetics.py).

Run: python3 -m unittest scripts.test_phonetics  (from project root)
 or: python3 scripts/test_phonetics.py
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phonetics import convert_phonetic, convert_explanation  # noqa: E402


class TestAmericanPhonetics(unittest.TestCase):
    def check(self, word, british, american):
        self.assertEqual(convert_phonetic(word, british), american,
                         f"{word}: {british}")

    def test_goat_vowel(self):
        self.check("hello", "/həˈləʊ/", "/həˈloʊ/")
        self.check("sofa", "/ˈsəʊ.fə/", "/ˈsoʊ.fə/")  # no r: sofa has none

    def test_bath_set(self):
        self.check("dance", "/dɑːns/", "/dæns/")
        self.check("class", "/klɑːs/", "/klæs/")
        self.check("ask", "/ɑːsk/", "/æsk/")

    def test_rhoticity(self):
        self.check("father", "/ˈfɑː.ðə/", "/ˈfɑ.ðər/")
        self.check("teacher", "/ˈtiː.tʃə/", "/ˈti.tʃər/")
        self.check("garden", "/ˈɡɑː.dən/", "/ˈɡɑr.dən/")
        self.check("alarm clock", "/əˈlɑːm klɒk/", "/əˈlɑrm klɑk/")
        self.check("perhaps", "/pəˈhæps/", "/pərˈhæps/")
        self.check("modern", "/ˈmɒd.ən/", "/ˈmɑd.ərn/")

    def test_yod_dropping(self):
        self.check("student", "/ˈstjuː.dənt/", "/ˈstu.dənt/")
        self.check("new", "/njuː/", "/nu/")
        self.check("cute", "/kjuːt/", "/kjut/")       # keep after k
        self.check("music", "/ˈmjuː.zɪk/", "/ˈmju.zɪk/")  # keep after m

    def test_nurse_and_centring(self):
        self.check("girl", "/ɡɜːl/", "/ɡɝl/")
        self.check("year", "/jɪə/", "/jɪr/")
        self.check("chair", "/tʃeə/", "/tʃɛr/")  # DRESS vowel written /ɛ/
        self.check("sure", "/ʃʊə/", "/ʃʊr/")
        self.check("fire", "/faɪə/", "/faɪər/")
        self.check("hour", "/aʊə/", "/aʊər/")
        self.check("tired", "/taɪəd/", "/taɪərd/")
        self.check("scientist", "/ˈsaɪən.tɪst/", "/ˈsaɪən.tɪst/")  # no r
        self.check("idea", "/aɪˈdɪə/", "/aɪˈdiə/")  # no r in spelling

    def test_thought_and_lot(self):
        self.check("morning", "/ˈmɔː.nɪŋ/", "/ˈmɔr.nɪŋ/")
        self.check("daughter", "/ˈdɔː.tə/", "/ˈdɔ.tər/")  # no r after /ɔ/
        self.check("your", "/jɔː/", "/jɔr/")
        self.check("support", "/səˈpɔːt/", "/səˈpɔrt/")
        self.check("long", "/lɒŋ/", "/lɔŋ/")       # CLOTH set
        self.check("dog", "/dɒɡ/", "/dɔɡ/")
        self.check("coffee", "/ˈkɒf.i/", "/ˈkɔf.i/")
        self.check("possible", "/ˈpɒs.ə.bəl/", "/ˈpɑs.ə.bəl/")
        self.check("lost", "/lɒst/", "/lɔst/")
        self.check("cost", "/kɒst/", "/kɑst/")

    def test_or_exceptions(self):
        self.check("sorry", "/ˈsɒ.ri/", "/ˈsɔ.ri/")
        self.check("orange", "/ˈɒr.ɪndʒ/", "/ˈɔr.əndʒ/")  # CMU: AO R AH N JH
        self.check("tomorrow", "/təˈmɒ.rəʊ/", "/təˈmɑ.roʊ/")

    def test_phrases_and_hyphens(self):
        self.check("fire station", "/ˈfaɪə ˌsteɪ.ʃən/",
                   "/ˈfaɪər ˌsteɪ.ʃən/")
        self.check("good afternoon", "/ˌɡʊd ˌɑːf.təˈnuːn/",
                   "/ˌɡʊd ˌæf.tərˈnun/")

    def test_explanation_embedding(self):
        out = convert_explanation(
            "bitter", "/ˈbɪt.ə/",
            "bitter /ˈbɪt.ə/ یعنی «تلخ». مثال: Coffee can be bitter.")
        self.assertIn("/ˈbɪt.ər/", out)
        self.assertNotIn("/ˈbɪt.ə/", out)


if __name__ == "__main__":
    unittest.main(verbosity=2)
