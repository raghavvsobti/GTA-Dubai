"""Text preparation of the voice pipeline: what the engine reads for a line of the game. Run: python -m unittest tests.test_voice_prep"""
import sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'pipeline' / 'voice'))
from prep import ar_number, en_number, hi_number, prepare  # noqa: E402


class Prep(unittest.TestCase):
    def test_numbers_in_words(self):
        assert en_number(25) == 'twenty-five' and en_number(8500) == 'eight thousand five hundred' and en_number(100000) == 'one hundred thousand' and en_number(214) == 'two hundred and fourteen'
        assert hi_number(25) == 'पच्चीस' and hi_number(8500) == 'आठ हज़ार पाँच सौ' and hi_number(100000) == 'एक लाख' and hi_number(2019) == 'दो हज़ार उन्नीस'
        assert ar_number(25) == 'خمسة وعشرين' and ar_number(8500) == 'ثمانية آلاف وخمسمئة' and ar_number(100000) == 'مئة ألف' and ar_number(2000) == 'ألفين' and ar_number(214) == 'مئتين وأربعة عشر'

    def test_money_units_and_letters(self):
        assert prepare('AED 8,500 a month, the first three months are a trial.', 'en')[0] == 'Eight thousand five hundred dirhams a month, the first three months are a trial.'
        assert prepare('The law says AED 20,000 to 100,000, prison, or both.', 'en')[0] == 'The law says twenty thousand to one hundred thousand dirhams, prison, or both.'
        assert prepare('Reach 30 km/h. Brake fully when the examiner calls "Stop".', 'en')[0] == 'Reach thirty kilometres an hour. Brake fully when the examiner calls Stop.'
        assert prepare('This is a game, not an official RTA test.', 'en')[0] == 'This is a game, not an official R T A test.'
        assert prepare('Please admire the car. 2019, one owner.', 'en')[0] == 'Please admire the car. Twenty nineteen, one owner.'
        assert prepare('30 किमी/घंटा तक पहुँचें।', 'hi')[0] == 'तीस किलोमीटर प्रति घंटा तक पहुँचें।'
        assert prepare('Emirates ID दीजिए।', 'hi') == ('एमिरेट्स आई डी दीजिए।', [])
        assert prepare('اصل إلى 30 كم/س.', 'ar')[0] == 'اصل إلى ثلاثين كيلومتر في الساعة.'
        assert prepare('والمانجو بـ 25.', 'ar')[0] == 'والمانجو بخمسة وعشرين.'

    def test_the_name_of_the_player_is_left_out(self):
        assert prepare('{name}! Welcome to Dubai.', 'en') == ('Welcome to Dubai.', [])
        assert prepare('Drive like Salma sits beside you. Good night, {name}.', 'en')[0] == 'Drive like Salma sits beside you. Good night.'
        assert prepare('Welcome. Booking for {name}, ten nights.', 'en')[0] == 'Welcome. Booking, ten nights.'
        assert prepare('ليلة سعيدة يا {name}.', 'ar') == ('ليلة سعيدة.', [])
        assert prepare('शुभ रात्रि, {name}।', 'hi') == ('शुभ रात्रि।', [])
        # no rule fits: the name still goes, and the line is marked for a person to read
        assert prepare('I told {name} about it.', 'en') == ('I told about it.', ['name'])

    def test_marks_what_it_cannot_read(self):
        assert prepare('Qwerty चलिए।', 'hi')[1] == ['latin:Qwerty']
        assert prepare('Plain text.', 'en') == ('Plain text.', [])

    def test_street_names_and_distances_of_the_navigation(self):
        say = lambda t, l='en': prepare(t, l)[0]
        assert say('Onto E311.') == 'Onto E three eleven.' and say('Onto D54.') == 'Onto D fifty-four.' and say('Onto E102.') == 'Onto E one oh two.'
        assert say('إلى E11.', 'ar') == 'إلى إي أحد عشر.' and say('إلى D54.', 'ar') == 'إلى دي أربعة وخمسين.'
        assert say('Onto Sheikh Zayed Road (north).') == 'Onto Sheikh Zaayid Road.'
        assert say('Onto Dubai - Al Ain Road.') == 'Onto Dubai Al Ayn Road.' and say('إلى طريق دبي-حتا.', 'ar') == 'إلى طريق دبي حتا.'
        assert say('Onto 2nd December Street.') == 'Onto second December Street.' and say('Onto 21st Street.') == 'Onto twenty-first Street.'
        assert say('Onto 15a street.') == 'Onto fifteen A street.' and say('Onto 318 Street.') == 'Onto three eighteen Street.'
        assert say('AED 8,500 a month.') == 'Eight thousand five hundred dirhams a month.'  # "500 a" is no street
        assert say('In 1.5 kilometres, turn right.') == 'In one and a half kilometres, turn right.'
        assert say('بعد 1.5 كيلومتر، انعطف يميناً.', 'ar') == 'بعد كيلومتر ونصف، انعطف يميناً.' and say('1.5 किलोमीटर बाद, दाएँ मुड़ें।', 'hi') == 'डेढ़ किलोमीटर बाद, दाएँ मुड़ें।'

if __name__ == '__main__':
    unittest.main()
