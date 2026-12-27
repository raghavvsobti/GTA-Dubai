"""Turns a line of the game into the text a voice engine reads: numbers in words, units and
abbreviations spoken out, the name of the player left out, punctuation that makes pauses.

prepare(text, lang) returns (text, flags). A flag names something a person should look at,
for example a Latin word in a Hindi line that has no entry in HI_WORDS.
"""
import re

# ---------------------------------------------------------------- numbers

EN_ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
EN_TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')


def en_number(n: int) -> str:
    if n < 20: return EN_ONES[n]
    if n < 100: return EN_TENS[n // 10] + ('-' + EN_ONES[n % 10] if n % 10 else '')
    if n < 1000: return EN_ONES[n // 100] + ' hundred' + (' and ' + en_number(n % 100) if n % 100 else '')
    if n < 1_000_000: return en_number(n // 1000) + ' thousand' + ((' and ' if n % 1000 < 100 else ' ') + en_number(n % 1000) if n % 1000 else '')
    return en_number(n // 1_000_000) + ' million' + (' ' + en_number(n % 1_000_000) if n % 1_000_000 else '')


def en_year(n: int) -> str:
    if 2000 <= n < 2010: return en_number(n)
    return en_number(n // 100) + ' ' + ('hundred' if n % 100 == 0 else ('oh ' if n % 100 < 10 else '') + en_number(n % 100))


HI_0_99 = ('शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस '
           'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस '
           'चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ '
           'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी '
           'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे').split()
assert len(HI_0_99) == 100


def hi_number(n: int) -> str:
    if n < 100: return HI_0_99[n]
    if n < 1000: return HI_0_99[n // 100] + ' सौ' + (' ' + hi_number(n % 100) if n % 100 else '')
    if n < 100_000: return hi_number(n // 1000) + ' हज़ार' + (' ' + hi_number(n % 1000) if n % 1000 else '')
    if n < 10_000_000: return hi_number(n // 100_000) + ' लाख' + (' ' + hi_number(n % 100_000) if n % 100_000 else '')
    return hi_number(n // 10_000_000) + ' करोड़' + (' ' + hi_number(n % 10_000_000) if n % 10_000_000 else '')


# The forms people say when they count, as heard in every Arabic country: tens end in -een.
AR_ONES = ['صفر', 'واحد', 'اثنين', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثني عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر']
AR_TENS = ['', '', 'عشرين', 'ثلاثين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'ثمانين', 'تسعين']
AR_HUNDREDS = ['', 'مئة', 'مئتين', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة']


def ar_number(n: int) -> str:
    if n < 20: return AR_ONES[n]
    if n < 100: return (AR_ONES[n % 10] + ' و' if n % 10 else '') + AR_TENS[n // 10]
    if n < 1000: return AR_HUNDREDS[n // 100] + (' و' + ar_number(n % 100) if n % 100 else '')
    if n < 1_000_000:
        k, r = divmod(n, 1000)
        head = 'ألف' if k == 1 else 'ألفين' if k == 2 else ar_number(k) + ' آلاف' if k <= 10 else ar_number(k) + ' ألف'
        return head + (' و' + ar_number(r) if r else '')
    k, r = divmod(n, 1_000_000)
    return ('مليون' if k == 1 else 'مليونين' if k == 2 else ar_number(k) + ' مليون') + (' و' + ar_number(r) if r else '')


EN_NTH = {'one': 'first', 'two': 'second', 'three': 'third', 'five': 'fifth', 'eight': 'eighth', 'nine': 'ninth', 'twelve': 'twelfth'}


def en_nth(n: int) -> str:
    """2 gives second, 20 twentieth, 21 twenty-first."""
    head, sep, last = en_number(n).rpartition('-')
    return head + sep + (EN_NTH.get(last) or (last[:-1] + 'ieth' if last.endswith('y') else last + 'th'))


def en_road(n: str) -> str:
    """The number of a road as people say it: E11 eleven, E311 three eleven, E102 one oh two."""
    if len(n) < 3: return en_number(int(n))
    rest = int(n[1:])
    return EN_ONES[int(n[0])] + ' ' + ('hundred' if rest == 0 else 'oh ' + EN_ONES[rest] if rest < 10 else en_number(rest))


NUMBER = {'en': en_number, 'ar': ar_number, 'hi': hi_number}
POINT = {'en': ' point ', 'ar': ' فاصلة ', 'hi': ' दशमलव '}


def numbers(text: str, lang: str) -> str:
    say = NUMBER[lang]

    def one(m: re.Match) -> str:
        raw = m.group(0)
        whole, _, frac = raw.replace(',', '').partition('.')
        n = int(whole)
        if lang == 'en' and ',' not in raw and not frac and 1900 <= n <= 2099: return en_year(n)
        return say(n) + (POINT[lang] + ' '.join(say(int(d)) for d in frac) if frac else '')
    # 3,000 and 8,500 are one number. A comma or a full stop followed by a space ends the number.
    return re.sub(r'\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?', one, text)


# ---------------------------------------------------------------- words

# English: letters spoken one by one, and names of places and people in a spelling the engine reads the way people here say them.
EN_WORDS = {
    'RTA': 'R T A', 'HR': 'H R', 'ID': 'I D', 'SMS': 'S M S', 'UAE': 'U A E', 'AC': 'A C', 'DIFC': 'D I F C', 'JBR': 'J B R', 'JVC': 'J V C', 'GPS': 'G P S', 'ATM': 'A T M', 'SUV': 'S U V',
    'Arjun': 'Arjoon', 'Yousuf': 'Yoosuf', 'Saif': 'Sife', 'Quoz': 'Kooz', 'Qusais': 'Koosays', 'Deira': 'Dayra', 'Fahidi': 'Faheedy', 'Khalifa': 'Kaleefa', 'Burj': 'Boorj',
    'Ejari': 'Ejahry', 'Salik': 'Sahlik', 'Souk': 'Sook', 'Shindagha': 'Shindaga', 'Hadid': 'Hadeed', 'Jumeirah': 'Joomayra', 'Satwa': 'Sutwa', 'Mankhool': 'Mankool',
    'Karama': 'Karahma', 'karama': 'Karahma',
    # Words of the street names. Each spelling was checked against the sounds espeak-ng makes of it, not against an ear.
    'Zayed': 'Zaayid', 'Nahyan': 'Nahyaan', 'Qudra': 'Koodra', 'Quds': 'Koods', 'Khail': 'Kyle', 'Ain': 'Ayn', 'Ittihad': 'Ittihahd', 'Ettihad': 'Ettihahd', 'Abdulaziz': 'Abdul Azeez', 'Saud': 'Sa-ood',
    'Jumeira': 'Joomayra', 'Baniyas': 'Bani Yas', 'Shnas': 'Shinass', 'St': 'Street', 'Dhaid': 'Dyed', 'Hurair': 'Hoo-rair', 'Naif': 'Naayif', 'Urouba': 'Orooba', 'Gharbi': 'Garbee', 'Souq': 'Sook',
    'Shiekh': 'Sheikh', 'Raod': 'Road', 'Marrakech': 'Marrakesh', 'Maleha': 'Maleeha', 'Maliha': 'Maleeha', 'Tahnoun': 'Tahnoon', 'Ras': 'Rahss', 'Latifa': 'Lateefa', 'Ahmed': 'Ahmad', 'Battuta': 'Batuta',
    'Corniche': 'Corneesh', 'Riyadh': 'Riyahd', 'Jaber': 'Jahber', 'Hamar': 'Hamahr', 'Salah': 'Salahh', 'Sabah': 'Sabahh', 'Hatta': 'Hutta', 'Meydan': 'Maydahn', 'Barsha': 'Bursha', 'Garhoud': 'Garhood', 'Mirdif': 'Mirdiff', 'Suqeim': 'Sookaym', 'Umm': 'Oom', 'Oud': 'Ood', 'Lahbab': 'Lahbahb',
}
# Hindi lines keep the names of places in Latin letters. The engine reads Devanagari, so every such word needs an entry here.
HI_WORDS = {
    'RTA': 'आर टी ए', 'HR': 'एच आर', 'ID': 'आई डी', 'Cebu': 'सेबू', 'Sunny': 'सनी', 'SMS': 'एस एम एस', 'UAE': 'यू ए ई', 'AC': 'ए सी', 'DIFC': 'डी आई एफ़ सी', 'JBR': 'जे बी आर', 'JVC': 'जे वी सी', 'AED': 'दिरहम',
    'B': 'बी', 'D': 'डी', 'R': 'आर', 'P': 'पी', 'N': 'एन',
    'Al': 'अल', 'Airport': 'एयरपोर्ट', 'Ali': 'अली', 'Bay': 'बे', 'Burj': 'बुर्ज', 'Business': 'बिज़नेस', 'Deira': 'देरा', 'Downtown': 'डाउनटाउन', 'Dunes': 'ड्यून्स', 'Ejari': 'इजारी',
    'Emirates': 'एमिरेट्स', 'Freight': 'फ़्रेट', 'Jebel': 'जेबेल', 'Karama': 'करामा', 'Khalifa': 'ख़लीफ़ा', 'Marina': 'मरीना', 'Noor': 'नूर', 'Quoz': 'क़ूज़', 'Qusais': 'क़ुसैस',
    'Rigga': 'रिग्गा', 'Road': 'रोड', 'Salik': 'सालिक', 'Terminal': 'टर्मिनल', 'Dubai': 'दुबई', 'Driving': 'ड्राइविंग', 'Institute': 'इंस्टीट्यूट', 'Street': 'स्ट्रीट', 'Sheikh': 'शेख़', 'Zayed': 'ज़ायद',
    'Jumeirah': 'जुमैरा', 'Village': 'विलेज', 'Circle': 'सर्कल', 'Global': 'ग्लोबल', 'Hatta': 'हत्ता', 'Satwa': 'सतवा', 'Mankhool': 'मनख़ूल', 'Barsha': 'बरशा', 'South': 'साउथ', 'Safa': 'सफ़ा', 'Park': 'पार्क',
    'Mall': 'मॉल', 'Metro': 'मेट्रो', 'Creek': 'क्रीक', 'Bur': 'बर', 'Oud': 'ऊद', 'Metha': 'मेथा', 'Umm': 'उम्म', 'Hurair': 'हुरैर', 'Suqeim': 'सुक़ैम', 'Silicon': 'सिलिकॉन', 'Oasis': 'ओएसिस',
    'Internet': 'इंटरनेट', 'City': 'सिटी', 'Palm': 'पाम', 'Garhoud': 'गरहूद', 'Mirdif': 'मिरदिफ़', 'Seef': 'सीफ़', 'Fahidi': 'फ़हीदी', 'Souk': 'सूक', 'Gold': 'गोल्ड', 'Frame': 'फ़्रेम', 'Beach': 'बीच',
    'Kite': 'काइट', 'Market': 'मार्केट', 'Expo': 'एक्सपो', 'Sports': 'स्पोर्ट्स', 'Arabian': 'अरेबियन', 'Ranches': 'रैंचेज़', 'International': 'इंटरनेशनल', 'Meydan': 'मेदान', 'Lahbab': 'लहबाब',
}
# Arabic lines have Latin letters only for the gears.
AR_WORDS = {'B': 'بي', 'D': 'دي', 'R': 'آر', 'P': 'بي', 'N': 'إن', 'AED': 'درهم', 'E': 'إي'}
WORDS = {'en': EN_WORDS, 'ar': AR_WORDS, 'hi': HI_WORDS}


def words(text: str, lang: str, flags: list[str]) -> str:
    table = WORDS[lang]

    def one(m: re.Match) -> str:
        w = m.group(0)
        if w in table: return table[w]
        if lang != 'en': flags.append('latin:' + w)
        return w
    return re.sub(r"[A-Za-z][A-Za-z']*", one, text)


# ---------------------------------------------------------------- the name of the player

# One clip has to fit every player, so the line is spoken without the name. The text on the screen keeps it.
NAME = {
    'en': [(r'^\{name\}[!,.?]\s*', ''), (r',\s*\{name\}(?=[.!?])', ''), (r'\s+for \{name\}(?=,)', ''), (r'\bAnd \{name\}\?', 'And next to me?')],
    'ar': [(r'^\{name\}[!،.؟?]\s*', ''), (r'\s+يا \{name\}', ''), (r'\s+باسم \{name\}', ''), (r'أما \{name\}؟', 'أما مَن بجانبي؟')],
    'hi': [(r'^\{name\}[!,।?]\s*', ''), (r',\s*\{name\}(?=[।!?])', ''), (r'\{name\} के नाम\s*', ''), (r'और \{name\}\?', 'और मेरे बगल में?')],
}


def name(text: str, lang: str, flags: list[str]) -> str:
    if '{name}' not in text: return text
    for pattern, to in NAME[lang]: text = re.sub(pattern, to, text)
    if '{name}' in text:  # no rule fits: the name goes, and somebody should read the result
        flags.append('name')
        text = re.sub(r'\s*\{name\}\s*', ' ', text)
    text = re.sub(r'\s+([,.!?،؟।])', r'\1', text).strip()
    return text[:1].upper() + text[1:] if lang == 'en' else text


# ---------------------------------------------------------------- one line

NUM = r'(?:\d{1,3}(?:,\d{3})+|\d+)'

def prepare(text: str, lang: str) -> tuple[str, list[str]]:
    flags: list[str] = []
    t = name(text, lang, flags)
    t = t.replace('“', '"').replace('”', '"').replace('’', "'").replace('‘', "'").replace('…', '.')
    t = re.sub(r'\s*[–—]\s*', ', ', t)
    # Street names of the map: "(north)" is a note for the eye, a hyphen between two places is not spoken, E311 is said letter and number.
    t = re.sub(r'\s*\([^)]*\)', '', t)
    t = re.sub(r'\s+-\s+|(?<=[\u0621-\u064a])-(?=[\u0621-\u064a])', ' ', t)
    if lang == 'ar': t = re.sub(r'(?<![A-Za-z])([ED])\s?(\d{1,3})(?![\dA-Za-z])', r'\1 \2', t)
    elif lang == 'en':
        t = re.sub(r'(?<![A-Za-z])([ED])\s?(\d{1,3})(?![\dA-Za-z])', lambda m: m.group(1) + ' ' + en_road(m.group(2)), t)
        t = re.sub(r'\b(\d{1,2})(?:st|nd|rd|th)\b', lambda m: en_nth(int(m.group(1))), t)
        t = re.sub(r'\b(\d{1,3}) ?([a-d]?)(?= (?:[Ss]treet|[Rr]oad)\b)', lambda m: (en_road(m.group(1)) if len(m.group(1)) == 3 else m.group(1)) + (' ' + m.group(2).upper() if m.group(2) else ''), t)
        t = re.sub(r'\b(\d+)([A-D])\b', r'\1 \2', t)
        t = re.sub(r'\b1\.5 kilometres', 'one and a half kilometres', t)
    if lang == 'ar': t = re.sub(r'1\.5 كيلومتر', 'كيلومتر ونصف', t)
    if lang == 'hi': t = re.sub(r'1\.5 किलोमीटर', 'डेढ़ किलोमीटर', t)
    if lang == 'en':
        t = re.sub(r'AED\s*(' + NUM + r'(?:\s+to\s+' + NUM + r')?)', r'\1 dirhams', t)
        t = re.sub(r'(\d)\s*km/h', r'\1 kilometres an hour', t)
        t = re.sub(r'(\d)\s*km\b', r'\1 kilometres', t)
        t = re.sub(r'(\d)\s*%', r'\1 percent', t)
    elif lang == 'hi':
        t = re.sub(r'AED\s*(' + NUM + r')', r'\1 दिरहम', t)
        t = re.sub(r'किमी\s*/\s*घंटा|km/h', 'किलोमीटर प्रति घंटा', t)
        t = re.sub(r'(\d)\s*(?:किमी|km\b)', r'\1 किलोमीटर', t)
        t = re.sub(r'(\d)\s*%', r'\1 प्रतिशत', t)
    else:
        t = re.sub(r'AED\s*(' + NUM + r')', r'\1 درهم', t)
        t = re.sub(r'كم\s*/\s*س|km/h', 'كيلومتر في الساعة', t)
        t = re.sub(r'(\d)\s*(?:كم(?![\u0621-\u064a])|km\b)', r'\1 كيلومتر', t)
        t = re.sub(r'(\d)\s*%', r'\1 بالمئة', t)
        t = re.sub(r'ـ\s*(?=\d)', '', t)  # "بـ 25" is one word when spoken
    t = numbers(t, lang)
    t = words(t, lang, flags)
    t = t.replace('"', '')
    t = re.sub(r'\s*/\s*', ' ', t)
    t = re.sub(r'\s+', ' ', t).strip()
    if lang == 'en': t = re.sub(r'(^|[.!?] )([a-z])', lambda m: m.group(1) + m.group(2).upper(), t)
    if re.search(r'\d', t): flags.append('digit')
    if re.search(r'[{}]', t): flags.append('brace')
    return t, flags


if __name__ == '__main__':
    import json, sys
    data = json.load(open(sys.argv[1], encoding='utf-8'))
    for l in [q for q in data['story'] if q['spoken']] + data['coach']:
        for lang in ('en', 'ar', 'hi'):
            out, flags = prepare(l['text'][lang], lang)
            if out != l['text'][lang] or flags: print(lang, flags or '', '|', l['text'][lang], '=>', out)
