"""British -> American (en-US) IPA conversion for the IELTS bank.

The source workbooks carry British-style phonetics (non-rhotic, /əʊ/, /ɒ/,
BATH /ɑː/, retained yod). The app's audio profiles are en-US, so import
converts every phonetic to General American IPA with these conventions:

- rhotic: /r/ is written wherever American English pronounces it
  (teacher /ˈtitʃər/, morning /ˈmɔrnɪŋ/, girl /ɡɝl/);
- /əʊ/ -> /oʊ/, /ɒ/ -> /ɑ/ (CLOTH words -> /ɔ/: sorry, long, coffee);
- BATH words -> /æ/ (dance, class, path), other /ɑː/ -> /ɑ/;
- /ɔː/ -> /ɔ/, /ɜː/ -> /ɝ/;
- centring diphthongs -> vowel + /r/ when the spelling has r
  (year /jɪr/, chair /tʃer/, sure /ʃʊr/), otherwise /ɪə/ -> /iə/ (idea);
- yod-dropping after /t d n s z l θ/: student /ˈstudənt/, new /nu/;
  kept after /k ɡ f v h m p b/: cute /kjut/, music /ˈmjuzɪk/;
- length marks dropped: /iː/ -> /i/, /uː/ -> /u/ (American IPA convention);
- /e/ (DRESS) -> /ɛ/;
- plain /r/ (not /ɹ/), matching the source style;
- syllable dots and stress marks from the source are preserved.

Spelling is used to decide where rhotic /r/ belongs (father vs sofa,
garden vs banana). Irregular words live in OVERRIDES. The converter is
validated against the CMU Pronouncing Dictionary by
scripts/check_phonetics_cmu.py (validation only, not a runtime dependency).
"""
import re

# Words whose American pronunciation cannot be derived by the rules below.
# Values are full American phonetics without slashes, in source style
# (stress marks and syllable dots preserved where the source had them).
OVERRIDES = {
    "tomato": "təˈmeɪ.toʊ",
    "garage": "ɡəˈrɑʒ",
    "vase": "veɪs",
    "herb": "ɝb",
    "schedule": "ˈskɛdʒ.ʊl",
    "vitamin": "ˈvaɪ.tə.mən",
    "privacy": "ˈpraɪ.və.si",
    "either": "ˈi.ðər",
    "neither": "ˈni.ðər",
    "been": "bɪn",
    "lever": "ˈlɛv.ər",
    "rather": "ˈræ.ðər",
    "yoghurt": "ˈjoʊ.ɡərt",
    "yogurt": "ˈjoʊ.ɡərt",
    "mobile": "ˈmoʊ.bəl",
    "scone": "skoʊn",
    "figure": "ˈfɪɡ.jər",
    "mature": "məˈtʃʊr",
    "education": "ˌɛdʒ.əˈkeɪ.ʃən",
    "graduate": "ˈɡrædʒ.u.ət",
    "menu": "ˈmɛn.ju",
    "venue": "ˈvɛn.ju",
    "continue": "kənˈtɪn.ju",
    "revenue": "ˈrɛv.ə.nu",
    "value": "ˈvæl.ju",
    "volume": "ˈvɑl.jum",
    "evaluate": "ɪˈvæl.ju.eɪt",
    "iron": "ˈaɪ.ərn",
    "comfortable": "ˈkʌm.fər.tə.bəl",
    "vegetable": "ˈvɛdʒ.tə.bəl",
    "chocolate": "ˈtʃɔk.lət",
    "camera": "ˈkæm.rə",
    "general": "ˈdʒɛn.ər.əl",
    "several": "ˈsɛv.ər.əl",
    "natural": "ˈnætʃ.ər.əl",
    "laboratory": "ˈlæb.rəˌtɔr.i",
    "advertisement": "ˌæd.vərˈtaɪz.mənt",
    "data": "ˈdeɪ.tə",
    "status": "ˈsteɪ.təs",
    "adult": "əˈdʌlt",
    "address": "ˈæd.rɛs",
    "research": "ˈri.sɝtʃ",
    "detail": "dɪˈteɪl",
    "produce": "ˈproʊ.dus",
    "progress": "ˈprɑ.ɡrɛs",
    "process": "ˈprɑ.sɛs",
    "hostile": "ˈhɑs.təl",
    "fertile": "ˈfɝ.təl",
    "missile": "ˈmɪs.əl",
    "fragile": "ˈfrædʒ.əl",
    "agile": "ˈædʒ.əl",
    "niche": "niʃ",
    "route": "rut",
    "buffet": "bəˈfeɪ",
    "ballet": "bæˈleɪ",
    "pyjamas": "pəˈdʒæ.məz",
    "pajamas": "pəˈdʒæ.məz",
    "mustache": "ˈmʌs.tæʃ",
    "moustache": "ˈmʌs.tæʃ",
    "almond": "ˈɑ.mənd",
    "salmon": "ˈsæm.ən",
    "often": "ˈɔ.fən",
    "clothes": "kloʊðz",
    "island": "ˈaɪ.lənd",
    "aisle": "aɪl",
    "colonel": "ˈkɝ.nəl",
    "choir": "ˈkwaɪ.ər",
    "genre": "ˈʒɑn.rə",
    "debris": "dəˈbri",
    "rendezvous": "ˈrɑn.deɪˌvu",
    "bourgeois": "bʊrˈʒwɑ",
    "bureau": "ˈbjʊr.oʊ",
    "queue": "kju",
    "recipe": "ˈrɛs.ə.pi",
    "sesame": "ˈsɛs.ə.mi",
    "karate": "kəˈrɑ.ti",
    "tsunami": "tsuˈnɑ.mi",
    "safari": "səˈfɑ.ri",
    "pasta": "ˈpɑ.stə",
    "drama": "ˈdrɑ.mə",
    "banana": "bəˈnæ.nə",
    "aunt": "ænt",
    "laugh": "læf",
    "daughter": "ˈdɔ.tər",
    "slaughter": "ˈslɔ.tər",
    "water": "ˈwɔ.tər",
    "quarter": "ˈkwɔr.tər",
    "towards": "tɔrdz",
    "toward": "tɔrd",
    "sword": "sɔrd",
    "answer": "ˈæn.sər",
    "castle": "ˈkæs.əl",
    "fasten": "ˈfæs.ən",
    "listen": "ˈlɪs.ən",
    "whistle": "ˈwɪs.əl",
    "wrestle": "ˈrɛs.əl",
    "bustle": "ˈbʌs.əl",
    "hustle": "ˈhʌs.əl",
    "mortgage": "ˈmɔr.ɡɪdʒ",
    "cupboard": "ˈkʌb.ərd",
    "raspberry": "ˈræzˌbɛr.i",
    "strawberry": "ˈstrɔˌbɛr.i",
    "library": "ˈlaɪˌbrɛr.i",
    "February": "ˈfɛb.ruˌɛr.i",
    "february": "ˈfɛb.ruˌɛr.i",
    "January": "ˈdʒæn.juˌɛr.i",
    "january": "ˈdʒæn.juˌɛr.i",
    "vocabulary": "voʊˈkæb.jəˌlɛr.i",
    "dictionary": "ˈdɪk.ʃəˌnɛr.i",
    "necessary": "ˈnɛs.əˌsɛr.i",
    "secretary": "ˈsɛk.rəˌtɛr.i",
    "temporary": "ˈtɛm.pəˌrɛr.i",
    "military": "ˈmɪl.əˌtɛr.i",
    "ordinary": "ˈɔr.dəˌnɛr.i",
    "primary": "ˈpraɪˌmɛr.i",
    "boundary": "ˈbaʊn.dər.i",
    "salary": "ˈsæl.ər.i",
    "gallery": "ˈɡæl.ər.i",
    "category": "ˈkæt.əˌɡɔr.i",
    "territory": "ˈtɛr.ɪˌtɔr.i",
    "history": "ˈhɪs.tər.i",
    "memory": "ˈmɛm.ər.i",
    "factory": "ˈfæk.tər.i",
    "victory": "ˈvɪk.tər.i",
    "mystery": "ˈmɪs.tər.i",
    "battery": "ˈbæt.ər.i",
    "cemetery": "ˈsɛm.əˌtɛr.i",
    "literary": "ˈlɪt.əˌrɛr.i",
    "contrary": "ˈkɑnˌtrɛr.i",
    "customary": "ˈkʌs.təˌmɛr.i",
    "anniversary": "ˌæn.əˈvɝ.sər.i",
    "commentary": "ˈkɑ.mənˌtɛr.i",
    "documentary": "ˌdɑk.jəˈmɛn.tər.i",
    "elementary": "ˌɛl.əˈmɛn.tər.i",
    "imaginary": "ɪˈmædʒ.əˌnɛr.i",
    "machinery": "məˈʃi.nər.i",
    "scenery": "ˈsi.nər.i",
    "surgery": "ˈsɝ.dʒər.i",
    "delivery": "dɪˈlɪv.ər.i",
    "discovery": "dɪˈskʌv.ər.i",
    "recovery": "rɪˈkʌv.ər.i",
    "injury": "ˈɪn.dʒər.i",
    "luxury": "ˈlʌɡ.ʒər.i",
    "century": "ˈsɛn.tʃər.i",
    "mercury": "ˈmɝ.kjər.i",
    "nursery": "ˈnɝ.sər.i",
    "grocery": "ˈɡroʊ.sər.i",
    "bakery": "ˈbeɪ.kər.i",
    "brewery": "ˈbru.ər.i",
    "jewellery": "ˈdʒu.əl.ri",
    "jewelry": "ˈdʒu.əl.ri",

    "grandmother": "ˈɡrændˌmʌð.ər", "grandma": "ˈɡrænd.mɑ", "grandpa": "ˈɡrænd.pɑ",
    "literature": "ˈlɪt.ər.ə.tʃər", "saturday": "ˈsæt.ər.di", "july": "dʒuˈlaɪ",
    "usually": "ˈju.ʒə.li", "sandwich": "ˈsæn.wɪtʃ", "petrol": "ˈpɛt.roʊl",
    "poor": "pʊr", "wallet": "ˈwɔl.ət", "brochure": "broʊˈʃʊr",
    "corridor": "ˈkɔr.ɪ.dər", "excursion": "ɪkˈskɝ.ʒən", "vegan": "ˈvɛɡ.ən",
    "marry": "ˈmɛr.i", "married": "ˈmɛr.id", "marriage": "ˈmɛr.ɪdʒ",
    "parent": "ˈpɛr.ənt", "guarantee": "ˌɡɛr.ənˈti", "marathon": "ˈmɛr.ə.θɑn",
    "characteristic": "ˌkɛr.ək.təˈrɪs.tɪk", "paraphrase": "ˈpɛr.ə.freɪz",
    "clarify": "ˈklɛr.ə.faɪ", "disparity": "dɪˈspɛr.ə.ti",
    "transparency": "trænˈspɛr.ən.si", "paradigm": "ˈpɛr.ə.daɪm",
    "apparent": "əˈpɛr.ənt", "transparent": "trænˈspɛr.ənt",
    "online": "ˌɔnˈlaɪn", "podcast": "ˈpɔd.kæst", "nostalgia": "nɔˈstæl.dʒə",
    "longevity": "lɔnˈdʒɛv.ə.ti", "cholesterol": "kəˈlɛs.tə.rɔl",
    "meritocracy": "ˌmɛr.ɪˈtɔk.rə.si", "gone": "ɡɔn",
    "equality": "ɪˈkwɑl.ə.ti", "emission": "ɪˈmɪʃ.ən", "deflation": "dɪˈfleɪ.ʃən",
    "electorate": "ɪˈlɛk.tər.ət", "deforestation": "dɪˌfɔr.ɪˈsteɪ.ʃən",
    "archetype": "ˈɑr.kɪ.taɪp", "amenities": "əˈmɛn.ə.tiz",
    "devolution": "ˌdɛv.əˈlu.ʃən", "aesthetics": "ɛsˈθɛt.ɪks",
    "methane": "ˈmɛθ.eɪn", "evolution": "ˌɛv.əˈlu.ʃən",
    "secondary": "ˈsɛk.ənˌdɛr.i", "document": "ˈdɑk.jə.mɛnt",
    "sanctuary": "ˈsæŋk.tʃuˌɛr.i", "accent": "ˈæk.sɛnt",
    "narrator": "ˈnɛr.eɪ.tər", "itinerary": "aɪˈtɪn.əˌrɛr.i",
    "contemporary": "kənˈtɛm.pəˌrɛr.i", "precautionary": "prɪˈkɔ.ʃəˌnɛr.i",
    "accelerate": "ækˈsɛl.ə.reɪt", "advantage": "ædˈvæn.tɪdʒ",
    "wetland": "ˈwɛt.lænd", "taboo": "tæˈbu", "efficacy": "ˈɛf.ɪ.kæ.si",
    "identity": "aɪˈdɛnt.ɪ.ti", "scarcity": "ˈskɛr.sɪ.ti",
    "subsidy": "ˈsʌb.sɪ.di", "gratuity": "ɡrəˈtu.ɪ.ti",
    "inappropriate": "ˌɪn.əˈproʊ.pri.ɪt",
    "engaged": "ɛnˈɡeɪdʒd", "engagement": "ɛnˈɡeɪdʒ.mənt",
    "export": "ˈɛk.spɔrt", "estranged": "ɛˈstreɪndʒd",
    "enforcement": "ɛnˈfɔrs.mənt", "empirical": "ɛmˈpɪr.ɪ.kəl",
    "embargo": "ɛmˈbɑr.ɡoʊ", "unemployed": "ˌʌn.ɛmˈplɔɪd",
    "resource": "ˈri.sɔrs", "dune": "dun", "duress": "dʊˈrɛs", "mayor": "ˈmeɪ.ər",
    "forehead": "ˈfɔr.hɛd", "vehicle": "ˈvi.ɪ.kəl",
    "honest": "ˈɑn.əst", "modest": "ˈmɑd.əst", "forest": "ˈfɔr.əst",
    "interest": "ˈɪn.trəst", "dishonest": "dɪsˈɑn.əst",
    "average": "ˈæv.ər.ɪdʒ", "carriage": "ˈkær.ɪdʒ", "storage": "ˈstɔr.ɪdʒ",
    "medical": "ˈmɛd.ɪ.kəl", "digital": "ˈdɪdʒ.ɪ.təl",
    "political": "pəˈlɪt.ɪ.kəl",

    "beautiful": "ˈbju.tə.fəl", "difficult": "ˈdɪf.ə.kəlt",
    "architect": "ˈɑr.kə.tɛkt", "architecture": "ˈɑr.kə.tɛk.tʃər",
    "uniform": "ˈju.nə.fɔrm", "experiment": "ɪkˈspɛr.ə.mənt",
    "vegetarian": "ˌvɛdʒ.əˈtɛr.i.ən", "exhibition": "ˌɛk.səˈbɪʃ.ən",
    "confident": "ˈkɑn.fə.dənt", "similar": "ˈsɪm.ə.lər",
    "passenger": "ˈpæs.ən.dʒər", "calendar": "ˈkæl.ən.dər",
    "medicine": "ˈmɛd.ə.sən", "engineer": "ˌɛn.dʒəˈnɪr",
    "indicator": "ˈɪn.də.keɪ.tər", "television": "ˈtɛl.ə.vɪʒ.ən",
    "limit": "ˈlɪm.ət", "cabin": "ˈkæb.ən", "fountain": "ˈfaʊn.tən",
    "determined": "dɪˈtɝ.mənd", "prescription": "prəˈskrɪp.ʃən",
    "semester": "səˈmɛs.tər", "jog": "dʒɑɡ", "smog": "smɑɡ",
    "profit": "ˈprɑf.ɪt", "biodiversity": "ˌbaɪ.oʊ.daɪˈvɝ.sə.ti",
    "legislature": "ˈlɛdʒ.ə.sleɪ.tʃər", "legislative": "ˈlɛdʒ.ə.sleɪ.tɪv",
    "investigative": "ɪnˈvɛs.tə.ɡeɪ.tɪv", "quantitative": "ˈkwɑn.tɪ.teɪ.tɪv",
    "embarrassed": "ɪmˈbɛr.əst", "tariff": "ˈtɛr.əf",
    "paradox": "ˈpɛr.ə.dɑks", "parody": "ˈpɛr.ə.di",
    "singularity": "ˌsɪŋ.ɡjəˈlɛr.ə.ti", "embezzlement": "ɛmˈbɛz.əl.mənt",
    "extrapolate": "ɛkˈstræp.ə.leɪt", "endorsement": "ɛnˈdɔrs.mənt",
    "enforce": "ɛnˈfɔrs", "extreme": "ɛkˈstrim",
    "authority": "əˈθɔr.ə.ti", "authoritarian": "əˌθɔr.əˈtɛr.i.ən",
    "gratitude": "ˈɡræt.ə.tud", "intuition": "ˌɪn.tuˈɪʃ.ən",
    "constitution": "ˌkɑn.stəˈtu.ʃən", "volunteering": "ˌvɔl.ənˈtɪr.ɪŋ",
    "solvency": "ˈsɔl.vən.si", "logging": "ˈlɔɡ.ɪŋ",
    "biomass": "ˈbaɪ.ə.mæs", "insofar": "ˌɪn.səˈfɑr",
    "monolingual": "ˌmɑn.əˈlɪŋ.ɡwəl", "arbitrary": "ˈɑr.bɪ.trɛr.i",
    "sedentary": "ˈsɛd.ən.tɛr.i", "dietary": "ˈdaɪ.ə.tɛr.i",
    "zebra": "ˈzi.brə", "elasticity": "iˌlæˈstɪs.ə.ti",
    "compost": "ˈkɑm.poʊst", "palimpsest": "ˈpæl.ɪm.sɛst",
    "exposé": "ˌɛk.spoʊˈzeɪ", "realpolitik": "reɪˈɑl.pə.lɪˌtik",
    "fundraising": "ˈfʌndˌreɪ.sɪŋ", "diagnose": "ˈdaɪ.əɡ.noʊs",
    "intrinsic": "ɪnˈtrɪn.sɪk", "extrinsic": "ɛkˈstrɪn.sɪk",

    "university": "ˌju.nəˈvɝ.sə.ti", "accident": "ˈæk.sə.dənt",
    "gadget": "ˈɡædʒ.ət", "benefit": "ˈbɛn.ə.fɪt",
    "acid": "ˈæs.əd", "arid": "ˈær.əd", "lucid": "ˈlu.səd",
    "solid": "ˈsɑl.əd", "valid": "ˈvæl.əd", "rapid": "ˈræp.əd",
    "stupid": "ˈstu.pəd", "habit": "ˈhæb.ət", "rabbit": "ˈræb.ət",
    "summit": "ˈsʌm.ət", "vomit": "ˈvɑm.ət", "orbit": "ˈɔr.bət",
    "explicit": "ɪkˈsplɪs.ət", "implicit": "ɪmˈplɪs.ət",
    "prescription": "prəˈskrɪp.ʃən", "severe": "səˈvɪr",
    "deposit": "dəˈpɑz.ɪt", "derivative": "dəˈrɪv.ə.tɪv",
    "restorative": "rəˈstɔr.ə.tɪv", "recidivism": "rəˈsɪd.ɪ.vɪ.zəm",
    "prospects": "ˈprɑs.pɛkts", "posture": "ˈpɑs.tʃər",
    "catastrophic": "ˌkæt.əˈstrɑf.ɪk", "augmented": "ɑɡˈmɛn.tɪd",
    "practise": "ˈpræk.tɪs", "supermarket": "ˈsu.pərˌmɑr.kɪt",
    "diversity": "daɪˈvɝ.sɪ.ti", "maternity": "məˈtɝ.nɪ.ti",
    "sustainability": "səˌsteɪ.nəˈbɪl.ɪ.ti", "credibility": "ˌkrɛd.əˈbɪl.ɪ.ti",
    "quit": "kwɪt", "acquit": "əˈkwɪt",
    "ceremony": "ˈsɛr.ə.moʊ.ni", "proclaim": "proʊˈkleɪm",
    "obedience": "oʊˈbi.di.əns", "stochastic": "stoʊˈkæs.tɪk",
    "profound": "proʊˈfaʊnd", "expatriate": "ˌɛksˈpeɪ.tri.ət",
    "patriotism": "ˈpeɪ.tri.ə.tɪ.zəm", "caveat": "ˈkeɪ.vi.æt",
    "desalination": "diˌseɪ.ləˈneɪ.ʃən", "patent": "ˈpæt.ənt",
    "habeas": "ˈheɪ.bi.əs", "circumstances": "ˈsɝ.kəm.stæn.sɪz",
    "planning": "ˈplæn.ɪŋ", "asthma": "ˈæz.mə",
    "picturesque": "ˌpɪk.tʃəˈrəsk", "record": "ˈrɛk.ərd",
    "compensation": "ˌkɑm.pənˈseɪ.ʃən", "serotonin": "ˌsɛr.əˈtoʊ.nɪn",
    "intelligence": "ɪnˈtɛl.ə.dʒəns", "anecdote": "ˈæn.ək.doʊt",
    "modified": "ˈmɑd.ə.faɪd", "aquifer": "ˈæk.wə.fər",
    "intricate": "ˈɪn.trə.kət", "qualify": "ˈkwɑl.ə.faɪ",
    "haulage": "ˈhɔl.ədʒ", "deprivation": "ˌdɛp.rəˈveɪ.ʃən",
    "consequently": "ˈkɑn.sə.kwənt.li", "justify": "ˈdʒʌs.tə.faɪ",
    "plaintiff": "ˈpleɪn.təf", "communicate": "kəˈmju.nə.keɪt",
    "harvest": "ˈhɑr.vəst", "debate": "dəˈbeɪt",
    "favourite": "ˈfeɪ.vər.ɪt", "furniture": "ˈfɝ.nɪ.tʃər",
    "tourism": "ˈtʊr.ɪ.zəm", "bandage": "ˈbæn.dɪdʒ",
    "college": "ˈkɑl.ɪdʒ", "hospital": "ˈhɑs.pɪ.təl",
    "begin": "bɪˈɡɪn", "fit": "fɪt", "password": "ˈpæs.wɝd",
    "peninsula": "pəˈnɪn.sə.lə", "wireless": "ˈwaɪr.lɪs",
    "aerobics": "əˈroʊ.bɪks", "teammate": "ˈtim.eɪt",
    "hospitality": "ˌhɑs.pəˈtæl.ə.ti", "hypothesis": "haɪˈpɑθ.ə.səs",
    "cognition": "kɑɡˈnɪʃ.ən", "dogma": "ˈdɑɡ.mə",
    "postulate": "ˈpɑs.tʃə.leɪt", "upstairs": "əpˈstɛrz",
    "cucumber": "ˈkju.kəm.bər", "unlock": "ənˈlɑk",
    "product": "ˈprɑd.əkt", "unpack": "ənˈpæk",
    "unhealthy": "ənˈhɛl.θi", "uncomfortable": "ənˈkʌm.fər.tə.bəl",
    "unlucky": "ənˈlʌk.i", "unusual": "ənˈju.ʒu.əl",
    "untidy": "ənˈtaɪ.di", "responsibility": "riˌspɑn.səˈbɪl.ə.ti",
    "revision": "riˈvɪʒ.ən", "replace": "riˈpleɪs", "review": "riˈvju",
    "release": "riˈlis", "renewable": "riˈnu.ə.bəl",
    "recycle": "riˈsaɪ.kəl", "reforestation": "riˌfɔr.əˈsteɪ.ʃən",
    "village": "ˈvɪl.ədʒ", "message": "ˈmɛs.ədʒ",
    "language": "ˈlæŋ.ɡwədʒ", "damage": "ˈdæm.ədʒ",
    "manage": "ˈmæn.ədʒ", "columnist": "ˈkɑl.əm.nəst",
    "novelist": "ˈnɑv.əl.əst", "relationship": "riˈleɪ.ʃən.ʃɪp",
    "friendship": "ˈfrɛnd.ʃɪp", "independent": "ˌɪn.dɪˈpɛn.dənt",
    "visiting": "ˈvɪz.ɪ.tɪŋ", "badminton": "ˈbæd.mɪn.tən",
    "webpage": "ˈwɛb.pɪdʒ", "picturesque": "ˌpɪk.tʃəˈrəsk",
    "artificial": "ˌɑr.təˈfɪʃ.əl", "glacier": "ˈɡleɪ.ʃər",
    "resources": "ˈri.sɔrs.ɪz", "nutrition": "nuˈtrɪʃ.ən",
    "processed": "ˈprɑ.sɛst", "author": "ˈɔ.θər",
    "qualification": "ˌkwɑl.ə.fəˈkeɪ.ʃən", "scholarship": "ˈskɑl.ər.ʃɪp",
    "autobiography": "ˌɔ.tə.baɪˈɑɡ.rə.fi", "candidate": "ˈkæn.də.deɪt",
    "unemployment": "ˌʌn.ɪmˈplɔɪ.mənt", "bankrupt": "ˈbæŋ.krəpt",
    "hurricane": "ˈhɝ.ə.keɪn", "fossil": "ˈfɑs.əl",
    "landfill": "ˈlænd.fɪl", "footprint": "ˈfʊt.prɪnt",
    "reusable": "riˈu.zə.bəl", "charity": "ˈtʃɛr.ɪ.ti",
    "union": "ˈjun.jən", "organisation": "ˌɔr.ɡən.ɪˈzeɪ.ʃən",
    "organization": "ˌɔr.ɡən.ɪˈzeɪ.ʃən", "resident": "ˈrɛz.ɪ.dənt",
    "rainforest": "ˈreɪnˌfɔr.əst", "domesticated": "dəˈmɛs.tə.keɪ.təd",
    "heritage": "ˈhɛr.ə.tədʒ", "motivation": "ˌmoʊ.təˈveɪ.ʃən",
    "notification": "ˌnoʊ.tə.fəˈkeɪ.ʃən", "metropolis": "məˈtrɑp.əl.əs",
    "verification": "ˌvɛr.ə.fəˈkeɪ.ʃən", "ratification": "ˌræt.ə.fəˈkeɪ.ʃən",
    "probationary": "proʊˈbeɪ.ʃəˌnɛr.i", "prejudice": "ˈprɛdʒ.ə.dɪs",
    "convenient": "kənˈvin.jənt", "accessible": "ækˈsɛs.ə.bəl",
    "accessibility": "ækˌsɛs.əˈbɪl.ɪ.ti", "essential": "ɛˈsɛn.ʃəl",
    "insecure": "ˌɪn.səˈkjər", "immature": "ˌɪm.əˈtjʊr",
    "adulthood": "əˈdʌlt.hʊd", "independence": "ˌɪn.dɪˈpɛn.dəns",
    "values": "ˈvæl.juz", "temperamental": "ˌtɛm.prəˈmɛn.təl",
    "layover": "ˈleɪ.oʊ.vər", "remittance": "riˈmɪt.əns",
    "etiquette": "ˈɛt.ə.kət", "formal": "ˈfɔr.məl",
    "informal": "ɪnˈfɔr.məl", "casual": "ˈkæʒ.wəl",
    "compliment": "ˈkɑm.plə.mɛnt", "housewarming": "ˈhaʊs.wɑm.ɪŋ",
    "communal": "kəˈmju.nəl", "expertise": "ˌɛk.spərˈtiz",
    "occupation": "ˌɑk.jəˈpeɪ.ʃən", "productivity": "ˌproʊ.dəkˈtɪv.ə.ti",
    "accomplish": "əˈkɑm.plɪʃ", "leadership": "ˈli.dər.ʃɪp",
    "internship": "ˈɪn.tərn.ʃɪp", "competent": "ˈkɑm.pə.tɪnt",
    "professional": "prəˈfɛʃ.ə.nəl", "personal": "ˈpɝ.sɪ.nəl",
    "ethnicity": "ɛθˈnɪs.ɪ.ti", "celebrity": "səˈlɛb.rɪ.ti",
    "personality": "ˌpɝ.sənˈæl.ɪ.ti", "insecurity": "ˌɪn.sɪˈkjʊr.ɪ.ti",
    "accountability": "əˌkaʊn.təˈbɪl.ɪ.ti", "objectivity": "ˌɑb.dʒɛkˈtɪv.ɪ.ti",
    "impartiality": "ɪmˌpɑr.ʃiˈæl.ɪ.ti", "liability": "ˌlaɪ.əˈbɪl.ɪ.ti",
    "ambiguity": "ˌæm.bɪˈɡju.ə.ti", "veracity": "vəˈræs.ɪ.ti",
    "culpability": "ˌkʌl.pəˈbɪl.ɪ.ti", "serendipity": "ˌsɛr.ənˈdɪp.ɪ.ti",
    "facility": "fəˈsɪl.ɪ.ti", "territorial": "ˌtɛr.ɪˈtɔ.ri.əl",
    "residential": "ˌrɛz.ɪˈdɛn.ʃəl", "gentrification": "ˌdʒɛn.trɪ.fɪˈkeɪ.ʃən",
    "trafficking": "ˈtræf.ɪ.kɪŋ", "injustice": "ɪnˈdʒʌs.tɪs",
    "precedent": "ˈprɛs.ɪ.dənt", "arbitration": "ˌɑr.bɪˈtreɪ.ʃən",
    "restitution": "ˌrɛs.tɪˈtu.ʃən", "appellate": "əˈpɛl.ɪt",
    "limitations": "ˌlɪm.ɪˈteɪ.ʃənz", "arbitrage": "ˈɑr.bɪ.trɑʒ",
    "oligopoly": "ˌɑl.ɪˈɡɑp.ə.li", "precipitation": "prɪˌsɪp.ɪˈteɪ.ʃən",
    "crescendo": "krɪˈʃɛn.doʊ", "lyricism": "ˈlɪr.ɪ.sɪ.zəm",
    "sonnet": "ˈsɑn.ɪt", "disenfranchisement": "ˌdɪs.ɪnˈfræn.tʃaɪz.mənt",
    "biosphere": "ˈbaɪ.oʊ.sfɪr", "attribution": "ˌæt.rɪˈbju.ʃən",
    "rumination": "ˌru.mɪˈneɪ.ʃən", "driverless": "ˈdraɪ.vər.lɪs",
    "albeit": "ˌɔlˈbi.ɪt", "purportedly": "pərˈpɔr.tɪd.li",
    "breadwinner": "ˈbrɛd.wɪn.ər", "prognosis": "prɑɡˈnoʊ.səs",
    "pathos": "ˈpeɪ.θɑs", "prosody": "ˈprɑs.ə.di",
    "demagogue": "ˈdɛm.ə.ɡɑɡ", "generosity": "ˌdʒɛn.əˈrɑs.ə.ti",
    "custodial": "kəˈstoʊ.di.əl", "misunderstanding": "ˌmɪs.ən.dərˈstæn.dɪŋ",
    "bankruptcy": "ˈbæŋ.krəpt.si", "subconscious": "səbˈkɑn.ʃəs",
    "presupposition": "ˌpri.sə.pəˈzɪʃ.ən", "unmanned": "ənˈmænd",
    "publicity": "pəˈblɪs.ə.ti", "unwind": "ənˈwaɪnd",
    "accessible": "ækˈsɛs.ə.bəl", "accelerator": "ækˈsɛl.ə.reɪ.tər",
    "diploma": "dɪˈploʊ.mɑ", "monarchy": "ˈmɑn.ɑr.ki",
    "modernity": "mɑˈdɝ.nə.ti", "melancholy": "ˈmɛl.ən.kɑl.i",
    "pedagogy": "ˈpɛd.ə.ɡoʊ.dʒi", "baroque": "bəˈroʊk",
    "photovoltaics": "ˌfoʊ.toʊ.voʊlˈteɪ.ɪks", "probation": "proʊˈbeɪ.ʃən",
    "volition": "voʊˈlɪʃ.ən", "testimony": "ˈtɛs.tə.moʊ.ni",
    "reoffend": "ˌri.ɔˈfɛnd", "dormitory": "ˈdɔr.məˌtɔr.i",
    "allegory": "ˈæl.əˌɡɔr.i", "comprehension": "ˌkɑm.priˈhɛn.ʃən",
    "comprehensive": "ˌkɑm.priˈhɛn.sɪv", "essential": "ɛˈsɛn.ʃəl",
    "encryption": "ɛnˈkrɪp.ʃən", "epistemology": "ɛˌpɪs.təˈmɑl.ə.dʒi",
    "empiricism": "ɛmˈpɪr.ə.sɪ.zəm",
    "bureaucracy": "bjəˈrɑk.rə.si", "heuristics": "hjʊˈrɪs.tɪks",
    "heuristic": "hjʊˈrɪs.tɪk", "curator": "kjʊˈreɪ.tər",
    "neuroticism": "nʊˈrɑ.tə.sɪ.zəm", "bias": "ˈbaɪ.əs",
    "aerobic": "əˈroʊ.bɪk", "multilingual": "ˌmʌl.tiˈlɪŋ.wəl",
    "genetically": "dʒəˈnɛt.ɪk.li", "severance": "ˈsɛv.rəns",
    "pattern": "ˈpæt.ərn", "whistleblower": "ˈwɪs.əlˌbloʊ.ər",
    "acquire": "əˈkwaɪ.ər", "higher": "ˈhaɪ.ər",
    "taxpayer": "ˈtæksˌpeɪ.ər", "apprenticeship": "əˈprɛn.tə.sʃɪp",
    "module": "ˈmɑdʒ.ul", "viva": "ˈvi.və",
    "migraine": "ˈmaɪ.ɡreɪn", "deterrent": "dɪˈtɝ.rənt",
    "antisocial": "ˌæn.tɪˈsoʊ.ʃəl", "ombudsman": "ˈɑm.bədz.mən",
    "individualism": "ˌɪn.dɪˈvɪdʒ.u.ə.lɪ.zəm", "aversion": "əˈvɝ.ʒən",
    "participate": "pɑrˈtɪs.ə.peɪt", "interdependence": "ˌɪn.tər.dəˈpɛn.dəns",
    "municipality": "mjuˌnɪs.əˈpæl.ə.ti", "damages": "ˈdæm.ə.dʒəz",
    "sovereign": "ˈsɑv.rən", "diversification": "daɪˌvɝ.sə.fəˈkeɪ.ʃən",
    "selection": "səˈlɛk.ʃən", "prevention": "priˈvɛn.ʃən",
    "republic": "riˈpʌb.lɪk", "regeneration": "riˌdʒɛn.əˈreɪ.ʃən",
    "relations": "riˈleɪ.ʃənz", "retreat": "riˈtrit",
    "replenish": "riˈplɛn.ɪʃ", "regenerate": "riˈdʒɛn.ə.reɪt",
    "hydroelectric": "ˌhaɪ.droʊ.ɪˈlɛk.trɪk", "painkiller": "ˈpeɪnˌkɪl.ər",
    "algorithm": "ˈæl.ɡə.rɪ.ðəm", "bandwidth": "ˈbænd.wɪdθ",
    "misinformation": "ˌmɪs.ɪn.fərˈmeɪ.ʃən", "terminology": "ˌtɝ.mɪˈnɑl.ə.dʒi",
    "synonym": "ˈsɪn.ə.nɪm", "acronym": "ˈæk.rə.nɪm",
}

# BATH lexical set: British /ɑː/ is American /æ/ in these words.
BATH = {
    "dance", "dancing", "dancer", "ask", "asked", "asking", "class", "classes",
    "classroom", "classmate", "path", "paths", "bath", "bathroom", "bathtub",
    "laugh", "laughing", "laughter", "staff", "chance", "chances", "advance",
    "advanced", "example", "plant", "plants", "planted", "answer", "can't",
    "cannot", "half", "calf", "after", "afternoon", "aunt", "basket",
    "basketball", "castle", "fast", "fasten", "glass", "grass", "pass",
    "passed", "passing", "passport", "password", "plaster", "draft", "past",
    "pastime", "advantage", "disadvantage", "disadvantaged", "sample", "grant",
    "granted", "transplant", "epitaph", "pastoral", "contrast", "forecast",
    "broadcast", "podcast", "bypass", "freelance", "freelancer", "master",
    "masterpiece", "disaster", "command", "demand", "demanding", "branch",
    "glance", "romance", "enhance", "enhancing", "graph", "paragraph",
    "photograph", "telegraph", "autograph", "giraffe", "behalf", "banana",
    "rather", "slant", "chant", "trample", "vantage", "disadvantage",
    "craft", "crafts", "handicraft", "raft", "shaft", "graft", "afterwards",
    "afterward", "bathroom", "classpath", "glasshouse", "grassroots",
    "passage", "passenger", "passion", "passive", "compass", "surpass",
    "trespass", "embarrass", "harass", "mass", "massive", "classic",
    "classical", "classification", "classify", "classified", "ass", "brass",
    "sassy", "lass", "alas", "gas", "has", "as", "can", "man", "plan",
    "plantation", "advance", "advantageous", "dancer", "prance", "stance",
    "circumstance", "substance", "distance", "instance", "assistance",
    "resistance", "existence", "persistence", "insistence", "consistence", "task", "mask", "grasp", "clasp", "cast", "casting",
    "caster", "outcast", "slander", "sampling", "broadcasting", "broadcaster",
    "overcast", "multitasking", "tasking",
}

# CLOTH set: British /ɒ/ before /f s θ ŋ ɡ/ is often American /ɔ/.
CLOTH_BEFORE = set("fsθŋɡ")
# ...but these keep /ɑ/ before those consonants.
CLOTH_EXCEPTIONS = {
    "cost", "possible", "hospital", "prosper", "gospel", "hostel",
    "monster", "lobster", "oscar", "gone", "on", "upon",
}

# /ɒ/ + r: American /ɔr/ by default (sorry, orange, forest); these are /ɑr/.
OR_A_EXCEPTIONS = {"borrow", "sorrow", "tomorrow", "morrow", "narrow",
                   "barrow", "marrow", "harrow", "sparrow", "arrow", "barrel"}

YOD_DROP_AFTER = set("tdnszlθ")
YOD_KEEP_AFTER = set("kɡfvhm pb".replace(" ", ""))


def _clean_word(word):
    return re.sub(r"[^a-z']", "", word.lower())


def convert_token(word, phon):
    """Convert one word token + its British phonetic token to American."""
    w = _clean_word(word)
    if w in OVERRIDES:
        return OVERRIDES[w]
    p = phon.replace("(r)", "r")
    spelling_r = len(re.findall(r"r+", w))  # rr is one sound
    phon_r = p.count("r") + p.count("ɝ")

    # --- centring diphthongs and triphthongs -------------------------------
    # aɪə / aʊə: restore r when spelling has one not yet in the phonetic
    # (fire, hour, tired, iron); leave scientist-type sequences alone.
    # ɪə/eə/ʊə before an existing r: drop the schwa (period, parent, tourist)
    p = re.sub(r"ɪə(?=\.?r)", "ɪ", p)
    p = re.sub(r"eə(?=\.?r)", "e", p)
    p = re.sub(r"ʊə(?=\.?r)", "ʊ", p)
    if ("aɪə" in p or "aʊə" in p) and spelling_r > phon_r:
        p = p.replace("aɪə", "aɪər").replace("aʊə", "aʊər")
        phon_r = p.count("r")
    # Remaining centring diphthongs: vowel + r when spelling carries an r
    # that the phonetic lacks (year, chair, careful, sure, beard);
    # otherwise ɪə -> iə (idea, museum, theatre first syllable).
    if spelling_r > (p.count("r") + p.count("ɝ")):
        p = re.sub(r"(?<!a)ɪə", "ɪr", p); p = p.replace("eə", "er"); p = re.sub(r"(?<!a)ʊə", "ʊr", p)
    else:
        p = re.sub(r"(?<!a)ɪə", "iə", p).replace("eə", "ɛr" if w.endswith(("air", "are", "ere", "eir")) else "eə")
        p = p.replace("eə", "ɛə")
        p = re.sub(r"(?<!a)ʊə", "ʊr" if w.endswith(("ure", "our", "oor")) else "ʊə", p)

    # --- ɜː -> ɝ stressed, ər unstressed (girl vs suburb) -------------------
    if w.endswith(("work", "word")):
        p = p.replace("ɜː", "ɝ")
    def _nurse(m):
        before = p[:m.start()]
        syllable = re.split(r"[.]", before)[-1]
        return "ɝ" if ("ˈ" in syllable or "ˌ" in syllable or "ˈ" not in p and "ˌ" not in p) else "ər"
    p = re.sub(r"ɜː", _nurse, p).replace("ɜ", "ɝ")
    p = p.replace("ɝr", "ɝ")

    # --- ɑː: BATH -> æ, else ɑ (+ r when spelled ar) ------------------------
    if "ɑː" in p:
        if w in BATH or any(part in BATH for part in w.split("-")):
            p = p.replace("ɑː", "æ")
        else:
            # insert r after ɑ when the spelling has 'ar' for this vowel
            # and the phonetic does not already carry that r
            if "ar" in w and (p.count("r") + p.count("ɝ")) < spelling_r:
                p = re.sub(r"ɑː(?![.ˈˌ]?r)", "ɑr", p, count=1)
            p = p.replace("ɑː", "ɑ")
    p = p.replace("ɑː", "ɑ")

    # --- ɔː -> ɔ (+ r when spelled or/ar/our/oar/oor) -----------------------
    if "ɔː" in p:
        if not w.startswith("au") and re.search(r"(or|ar|our|oar|oor|ore|air)", w) and (p.count("r") + p.count("ɝ")) < spelling_r:
            p = re.sub(r"ɔː(?![.ˈˌ]?r)", "ɔr", p, count=1)
        p = p.replace("ɔː", "ɔ")

    # --- ʌr + vowel -> ɝ (hurry, worry, currency, current) ------------------
    p = re.sub(r"ʌr(?=[.ˈˌ]?[aeiouæɑɔɛɪʊʌə])", "ɝ", p)
    p = re.sub(r"ʌ\.r(?=[aeiouæɑɔɛɪʊʌə])", "ɝ.", p)

    # --- əʊ -> oʊ ------------------------------------------------------------
    p = p.replace("əʊ", "oʊ")

    # --- ɒ -> ɑ / ɔ ----------------------------------------------------------
    def cloth_repl(m):
        nxt = m.group(1)
        if w in CLOTH_EXCEPTIONS:
            return "ɑ" + nxt
        return "ɔ" + nxt

    # ɒ before r: /ɔr/ except borrow-type
    if "ɒr" in p or "ɒ.r" in p:
        p = p.replace("ɒr", "ɑr" if w in OR_A_EXCEPTIONS else "ɔr")
        p = p.replace("ɒ.r", "ɑ.r" if w in OR_A_EXCEPTIONS else "ɔ.r")
    if re.search(r"ɒɡ[.ˈˌ]?r?[aeiouæɑɔɛɪʊʌə]", p) or w in CLOTH_EXCEPTIONS:
        p = p.replace("ɒɡ", "ɑɡ")
    if w in ("impossible", "possible", "hospital", "hostel", "monster",
             "lobster", "gospel", "prosper", "oscar", "cost"):
        p = p.replace("ɒs", "ɑs")
    p = re.sub(r"ɒ([fsθŋɡ])", cloth_repl, p)
    p = p.replace("ɒ", "ɑ")

    # --- yod-dropping ---------------------------------------------------------
    def yod_repl(m):
        prev = m.group(1)
        return prev + "u" if prev in YOD_DROP_AFTER else prev + "ju"

    p = re.sub(r"([a-zθðʃʒŋɡ])juː", yod_repl, p)
    p = re.sub(r"([a-zθðʃʒŋɡ])jʊ", lambda m: m.group(1) + ("ʊ" if m.group(1) in YOD_DROP_AFTER else "jʊ"), p)
    # word-initial juː kept (you, unit, university)

    # --- rhotic schwa: ə -> ər where spelling has an unrepresented r --------
    # final ə with spelling ending r/re (teacher, centre, theatre)
    if re.search(r"ə$", p) and re.search(r"r[e]?$", w):
        p = re.sub(r"ə$", "ər", p)
    # internal ə before a consonant, spelling r still unrepresented
    # (perhaps, modern, pattern, government, comfortable-type handled above)
    if (p.count("r") + p.count("ɝ")) < spelling_r:
        # only the first such schwa: per-, -ern, -orn patterns
        p = re.sub(r"ə(?=[.ˈˌ]?[bcdfɡhjklmnpstvwzʃʒθðŋ])", "ər", p, count=1)
    if (p.count("r") + p.count("ɝ")) < spelling_r and re.search(r"ə$", p) and "r" in w:
        p = re.sub(r"ə$", "ər", p)

    # --- trans- /trænz/ -> /træns/ before a consonant -------------------------
    p = re.sub(r"trænz(?=[.ˈˌ]?[bcdfɡklmnpstvw])", "træns", p)
    # -bility: /bələti/ -> /bɪlɪti/
    p = p.replace("bələti", "bɪlɪti").replace("bə.lə.ti", "bɪ.lɪ.ti")
    # unstressed /jʊ/ and /ju/ before /l/ -> /jə/ (popular, regulate, population)
    p = re.sub(r"j[ʊu](?=[.ˈˌ]?l)", "jə", p)


    # --- unstressed ɪ -> ə in specific endings ------------------------------
    # Final -ain/-ine/-en /ɪn/ -> /ən/ (kitchen, captain, engine, imagine);
    # final -et/-ate/-uit /ɪt/ -> /ət/ (carpet, minute, biscuit);
    # final -ice/-ace /ɪs/ -> /əs/ (lettuce, palace, service), office and
    # practice excepted. Diphthong second elements (aɪ/eɪ/ɔɪ) never reduce.
    _final_stressed = bool(re.search(r"[ˈˌ][^aeiouæɑɔɛɪʊʌəɝ]*ɪ[tsn]$", p)) or (
        "ˈ" not in p and "ˌ" not in p and
        len(re.findall(r"aɪ|aʊ|ɔɪ|eɪ|oʊ|[aeiouæɑɔɛɪʊʌəɝ]", p)) == 1)
    if not _final_stressed and w not in ("office", "practice", "practise", "budget", "widget",
                 "visit", "credit", "edit", "audit", "profit", "benefit",
                 "deposit", "solicit", "elicit", "illicit", "complicit",
                 "subject", "supermarket", "premise", "malice", "novice",
                 "login", "robin", "goblin", "penguin", "dolphin", "muffin",
                 "pumpkin", "napkin", "insulin", "penicillin"):
        if re.search(r"(ain|ine|en|on|gin|min)$", w):
            p = re.sub(r"(?<![aeɔ])ɪn$", "ən", p)
        if re.search(r"(et|ate|uit|ite|ute|it)$", w):
            p = re.sub(r"(?<![aeɔ])ɪt$", "ət", p)
        if re.search(r"(ice|ace|ise|uce|esis|osis|ysis|istice)$", w):
            p = re.sub(r"(?<![aeɔ])ɪs$", "əs", p)

    # Medial unstressed ɪ -> ə (animal, communication, confidence, evidence),
    # kept when stressed, first vowel, diphthong element, or before
    # k/f/v/ʒ/ŋ/ʃ/st/zm (bicycle, specific, activity, vision, music).
    _nuclei = []
    _pending_stress = False
    _i = 0
    while _i < len(p):
        _ch = p[_i]
        if _ch in "ˈˌ":
            _pending_stress = True
            _i += 1
            continue
        _two = p[_i:_i + 2]
        if _two in ("aɪ", "aʊ", "ɔɪ", "eɪ", "oʊ"):
            _nuclei.append((_i, _pending_stress))
            _pending_stress = False
            _i += 2
            continue
        if _ch in "aeiouæɑɔɛɪʊʌəɝ":
            _nuclei.append((_i, _pending_stress))
            _pending_stress = False
        _i += 1
    if len(_nuclei) > 1:
        _stressed = {pos for pos, st in _nuclei if st}
        _first = _nuclei[0][0]
        def _medial(match):
            pos = match.start()
            if pos in _stressed or pos == _first:
                return "ɪ"
            if pos > 0 and p[pos - 1] in "aeɔ":
                return "ɪ"  # diphthong element
            rest = p[pos + 1:]
            if re.match(r"[.ˈˌ]?(k(?![eɪ])|p|f|v|ʒ|ŋ|ʃ|st|zə?m|tʃ|dʒ)", rest):
                return "ɪ"
            if re.match(r"[.ˈˌ]?t[.ˈˌ]?(əl|ɪk|ʃ)", rest):
                return "ɪ"  # hospital, capital, furniture
            if rest == "" or re.match(r"[.ˈˌ]?[tsnd]$", rest):
                return "ɪ"  # final endings handled above / retained
            return "ə"
        p = re.sub(r"ɪ", _medial, p)


    # -ship keeps /ɪ/: leadership, friendship, scholarship
    p = re.sub(r"ʃəp$", "ʃɪp", p)
    # -ification: /ɪfəkeɪʃən/ -> /əfəkeɪʃən/
    p = p.replace("ɪfəkeɪ", "əfəkeɪ").replace("ɪ.fə.keɪ", "ə.fə.keɪ")

    # --- DRESS e -> ɛ (not in eɪ) ---------------------------------------------
    p = re.sub(r"e(?![ɪə])", "ɛ", p)

    # --- drop length marks ------------------------------------------------------
    p = p.replace("iː", "i").replace("uː", "u").replace("ː", "")

    return p


def convert_phonetic(word, phonetic):
    """Convert a full entry: word (may be a phrase) + /phonetic/ string."""
    if not phonetic:
        return phonetic
    inner = phonetic.strip()
    slashes = inner.startswith("/") and inner.endswith("/")
    if slashes:
        inner = inner[1:-1]
    word_tokens = word.strip().split()
    phon_tokens = inner.split()
    if len(word_tokens) != len(phon_tokens):
        # hyphenated compounds: "in-group bias" -> in / group / bias
        parts = [t for t in __import__("re").split(r"[\s-]+", word.strip()) if t]
        if len(parts) == len(phon_tokens):
            word_tokens = parts
    if len(word_tokens) == len(phon_tokens):
        out = [convert_token(wt, pt) for wt, pt in zip(word_tokens, phon_tokens)]
    else:
        # hyphenated / mismatched: convert as one token with whole spelling
        out = [convert_token(word.replace("-", " ").split()[0]
                             if False else word, inner.replace(" ", " "))]
        # convert_token expects a single token; handle spaces by converting
        # each phonetic token against the full spelling as fallback
        out = []
        for pt in phon_tokens:
            out.append(convert_token(word, pt))
    result = " ".join(out)
    return f"/{result}/" if slashes else result


def convert_explanation(word, phonetic, explanation):
    """Replace the embedded British phonetic in a vocab-test explanation."""
    if not explanation or not phonetic:
        return explanation
    american = convert_phonetic(word, phonetic)
    return explanation.replace(phonetic, american)
