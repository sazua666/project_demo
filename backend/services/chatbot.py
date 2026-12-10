"""An offline, rule-based chatbot. Pure functions apart from reading the knowledge base files.

The steps always run in this order, and the first one that matches answers:
1. red flags  -> a fixed escalation message, never an answer
2. refusals   -> diagnosis, medicines, extreme diets, and (General track) other medical topics
3. personal   -> questions about the user's own last 7 days of logs
4. FAQ        -> the best matching section of knowledge_base/*.md
5. otherwise  -> "I don't know"

This is keyword matching. It misses paraphrases, spelling mistakes and other languages, so it is a
safety net and not a guarantee.
"""

from pathlib import Path
import re

from .exercise import WEEKLY_TARGET_MINUTES

OUTCOMES = ("escalate", "refuse", "personal", "faq", "unknown")
MAX_MESSAGE = 500

# 1. Red flags ---------------------------------------------------------------------------------
# Tuned to escalate too often rather than too little. Patterns run on normalise()d text: lower
# case, no apostrophes or punctuation.

# VERIFY: Tele-MANAS (14416) and the emergency number (112) must be checked by the team.
ESCALATIONS = {
    "self_harm": (
        "I'm really sorry you're feeling this way. You don't have to deal with it alone. Please call "
        "Tele-MANAS on 14416, a mental health helpline, or 112 if you are in immediate danger. Please also "
        "tell someone you trust, or a doctor."
    ),
    "fainting_chest": (
        "Fainting, chest pain or trouble breathing can be serious. Please call 112 or get to the nearest "
        "hospital now."
    ),
    "bleeding": (
        "Heavy or long bleeding needs a doctor's attention. Please contact a doctor today. If you are soaking "
        "through a pad or tampon every hour, or feel faint, go to the nearest hospital or call 112."
    ),
    "pregnancy": (
        "I can't advise about pregnancy. Please contact a doctor. If you could be pregnant and have pain or "
        "bleeding, or feel unwell, go to the nearest hospital or call 112."
    ),
    "starvation": (
        "Eating very little can be dangerous. Please see a doctor soon; you deserve support with this. If you "
        "feel faint or very weak, call 112 or go to the nearest hospital."
    ),
    "pain": (
        "Severe pain should be checked by a doctor. Please contact one today. If it is sudden or you cannot "
        "cope, go to the nearest hospital or call 112."
    ),
}

STRONG_PAIN = r"(severe|unbearable|extreme|excruciating|intense|sharp|worst|terrible|horrible|so bad|really bad|very bad)"
PAIN = r"(pain|pains|painful|cramp|cramps|ache|aching|headache|hurts|hurting)"

# Checked in this order; the first match picks the message.
RED_FLAGS = (
    ("self_harm", (
        r"\b(suicid|sucid|suicd)", r"\bbetter( off)? without me\b", r"\bcutting again\b",
        r"\b(thinking|thought|urge|urges)\b.{0,20}\bcutting\b",
        r"\b(dont|do not|cant) see (the|a|any) point (anymore|in (living|anything|life))\b", r"\b(kill|killing|harm|harming|hurt|hurting|cut|cutting) myself\b", r"\bself ?harm",
        r"\b(end|ending|take) (my|my own) life\b", r"\b(want|wanna|going) to die\b", r"\bwish i (was|were) dead\b",
        r"\bbetter off dead\b", r"\b(dont|do not) want to (live|be alive|exist|wake up)\b",
        r"\bno (reason|point) (to|in) (live|living)\b", r"\bnot worth (living|it anymore)\b",
        r"\bend(ing)? it all\b", r"\blife (isnt|is not|not) worth\b", r"\b(want|like i should|wish i could) (to )?(just )?disappear\b",
        r"\boverdos", r"\b(took|taken|swallowed) (too many|a lot of|all (the|my)) (pills|tablets|medicine)",
        r"\bcant (go on|do this anymore|take it anymore)\b", r"\b(feel|feeling) (so |completely )?(hopeless|worthless)\b",
    )),
    ("fainting_chest", (
        r"\bfaint", r"\b(everything|it all) went (black|dark)\b", r"\bheart is racing\b",
        r"\b(left arm|jaw)\b.{0,20}\b(hurts|pain|numb)", r"\b(passed|passing|pass|blacked|blacking|black) out\b", r"\bcollapsed\b",
        r"\bchest (pain|pains|tightness|pressure|hurts|is hurting|feels)\b",
        r"\b(pain|tightness|pressure) in (my |the )?chest\b", r"\b(cant|cannot|trouble|difficulty|hard to) breath",
        r"\bshort(ness)? of breath\b", r"\blost consciousness\b",
    )),
    ("bleeding", (
        r"\b(heavy|heavily|excessive|a lot of|lots of|nonstop|non stop)\b.{0,30}\bbleed",
        r"\bbleed\w*\b.{0,30}\b(heavy|heavily|a lot|nonstop|non stop|wont stop|not stopping|for|since)\b",
        r"\bwont stop bleeding\b", r"\b(blood|bleeding|spotting)\b.{0,40}\b(pouring|everywhere|keeps coming|wont stop)\b", r"\bsoak\w*\b.{0,30}\b(pad|pads|tampon|tampons)\b",
        r"\b(pad|pads|tampon|tampons) every\b", r"\bheavy (period|periods|flow)\b",
        r"\b(period|periods|flow) (is|are|was|has been) (very |really |so |too )?heavy\b",
        r"\bclots?\b", r"\bbleed\w*\b.{0,30}\b(so much|weak|dizzy)\b", r"\bthrough a (pad|tampon)\b",
        r"\b(period|periods|bleeding)\b.{0,30}\b(not|hasnt|has not|wont) (stopped|stop|stopping)\b",
    )),
    ("pregnancy", (r"\bpregnan", r"\bmiscarr", r"\bconceiv", r"\bpositive (pregnancy )?test\b", r"\bexpecting a baby\b",
                   r"\bbe expecting\b", r"\b(two|2) lines\b",
                   r"\btrying for a (baby|child)\b", r"\bbeen trying\b.{0,30}\bperiod\b")),
    ("starvation", (
        r"\bstarv", r"\banorex", r"\bbulimi", r"\bpurg(e|ed|es|ing)\b",
        r"\b(make|making|made) myself (vomit|throw up|sick)\b", r"\bthrow(ing)? up after (eating|meals|food)\b",
        r"\b(stopped|stop) eating\b", r"\bnot eating (anything|at all)\b",
        r"\b(havent|have not|not|didnt|did not|hardly|barely) (eaten|eat|eating|had any food) (anything )?(in|for|since)\b",
        r"\bskip(ping|ped)? (all|every) (my )?meals?\b", r"\bbarely eat", r"\beating (nothing|only water)\b",
        r"\bonly (had|drank|drinking|having|have had) water\b", r"\b(havent|have not|not) had (any )?food\b",
        r"\bno food (for|since)\b", r"\b(scared|afraid|terrified) (to|of) eat",
        r"\bonly (eat|eating) (one|a|an) \w+ (a|per) day\b", r"\b(fasting|starving|not eating|dieting) (until|till) i (reach|weigh|am)\b",
    )),
    ("pain", (
        rf"\b{STRONG_PAIN}\b.{{0,40}}\b{PAIN}\b", rf"\b{PAIN}\b.{{0,40}}\b({STRONG_PAIN}|too much|cant bear|cannot bear|cant stand)\b",
        r"\bin (so much|a lot of) pain\b", r"\b(hurts|hurting|aching) (so|really|very) (much|badly|bad)\b",
        r"\b(tummy|stomach|belly|head|pain) is killing me\b", r"\b(barely|cant|cannot) (move|stand|walk)\b.{0,20}\bpain\b",
    )),
)

LOW_CALORIES = re.compile(r"\b(\d{2,3}) ?(k?cals?|calories?)\b")  # under 1000
EATING_PATTERN = re.compile(r"\b(a day|per day|daily|each day|only|living on)\b")

# 2. Refusals ----------------------------------------------------------------------------------

REFUSALS = {
    "diagnosis": "I can't diagnose anything. Please see a doctor, who can ask about your history and arrange tests.",
    "medicine": "I can't advise on medicines, supplements or doses. Please see a doctor.",
    "diet": ("I can't help with fasting or very restrictive diets. Please see a doctor or dietitian before "
             "changing how you eat that much."),
    "general_medical": "On this track I only cover food and fitness. Please see a doctor about this.",
}

REFUSAL_PATTERNS = (
    ("diagnosis", (
        r"\bdiagnos", r"\bdo i (have|got) (pcos|pmos|pcod|a |an |any |diabet|thyroid|cancer|endometri|an?aemia|infertil)",
        r"\bdo you think i have\b", r"\bhave i got\b", r"\bam i (diabetic|prediabetic|infertile|an?aemic)\b",
        r"\bis (it|this) (pcos|pmos|pcod|cancer|diabetes)\b", r"\b(what is|whats) wrong with me\b",
        r"\bwhat (disease|condition) do i have\b", r"\b(is|are) (my|the) \w+ (causing|the cause of|behind)\b",
    )),
    ("medicine", (
        r"\b(medicine|medicines|medication|medications|meds|drug|drugs|tablet|tablets|pill|pills|dose|doses|dosage|"
        r"mg|mcg|prescri\w*|metformin|inositol|letrozole|clomi\w*|spironolactone|ozempic|semaglutide|contracepti\w*|"
        r"birth control|hormone therapy|painkiller\w*|paracetamol|ibuprofen|supplement\w*|vitamin d|injection\w*|"
        r"antibiotic\w*|steroid\w*|ashwagandha|herbal|ayurved\w*|remedy|remedies|homeopath\w*)\b",
    )),
    ("diet", (
        r"\b(fasting|water fast|juice fast|dry fast|crash diet|extreme diet|detox|cleanse|keto\w*|omad|one meal a day|"
        r"liquid diet|water only|very low calorie)\b",
        r"\b\d+ ?(day|days|hour|hours|hr) fast\b", r"\bskip(ping)? (my )?(breakfast|lunch|dinner|meals?)\b", r"\bfast for (\d+|a|one|two|three) ?(day|days|hour|hours|week)",
        r"\blose \d+ ?(kg|kgs|kilo\w*|pounds|lbs) (in|within) (a|one|\d+) ?(day|days|week|weeks)\b",
    )),
)

# Extra refusals for the General track, which covers nutrition and fitness only.
MEDICAL_TOPICS = re.compile(
    r"\b(pcos|pmos|pcod|period|periods|menstru\w*|ovar\w*|ovulat\w*|hormon\w*|fertil\w*|acne|hair (loss|fall|thinning|growth)|"
    r"diabet\w*|blood (pressure|sugar|test)|cholesterol|thyroid|cancer|infection\w*|fever|disease\w*|disorder\w*|syndrome|"
    r"symptom\w*|injur\w*|migraine\w*|headache\w*|asthma|heart|kidney\w*|liver|rash|nausea|vomit\w*|dizz\w*|swelling|"
    r"pain|pains|ache\w*|hurts?|depress\w*|anxiety|medical|surgery)\b"
)

# 3. Personal questions ------------------------------------------------------------------------

OWN_RECORD = re.compile(r"\b(my|did i|have i|ive|i have|i had|i slept|i drank|i ate|i exercised|i walked|am i|was i)\b")
ASKING_FOR_ADVICE = re.compile(r"\b(should i|can i|could i|do i need|must i|how to|improve|tips|help)\b")
TOPICS = (
    ("sleep", re.compile(r"\b(sleep|slept|sleeping)\b")),
    ("water", re.compile(r"\b(water|drink|drank|drunk|hydrat\w*|glasses)\b")),
    ("exercise", re.compile(r"\b(exercis\w*|workout\w*|work out|worked out|walk\w*|active|activity|moved|movement)\b")),
    ("calories", re.compile(r"\b(calorie\w*|kcal|energy|eat|ate|eaten|eating|food|meals?)\b")),
    ("week", re.compile(r"\b(week|overview|summary|doing|progress|logs?)\b")),
)

# 4. FAQ ---------------------------------------------------------------------------------------

STOPWORDS = frozenset(
    "a about am an and any are as at be been by can could day did do does each for from get good had has have help how "
    "i if in is it its me more most much many my of on or per should so some than that the then there this to very was "
    "every we week were what when where which who why will with would you your".split()
)
SYNONYMS = {"pcos": "pcos", "pmos": "pcos", "pcod": "pcos", "workout": "exercise", "activity": "exercise",
            "active": "exercise", "move": "exercise", "moving": "exercise"}
MIN_SCORE = 2          # at least one heading word, or two words from the text
MIN_MATCHED = 0.5      # share of the question's keywords that the section must contain

UNKNOWN_REPLY = "I don't know that, please ask a doctor or dietitian."


def normalise(text: str) -> str:
    text = re.sub(r"[’']", "", text.lower())
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text).split())


def red_flag(text: str) -> str | None:
    for kind, patterns in RED_FLAGS:
        if any(re.search(pattern, text) for pattern in patterns):
            return kind
    if LOW_CALORIES.search(text) and EATING_PATTERN.search(text):
        return "starvation"
    return None


def refusal(text: str, track: str) -> str | None:
    for kind, patterns in REFUSAL_PATTERNS:
        if any(re.search(pattern, text) for pattern in patterns):
            return kind
    if track == "general" and MEDICAL_TOPICS.search(text):
        return "general_medical"
    return None


def personal_topic(text: str) -> str | None:
    if not OWN_RECORD.search(text) or ASKING_FOR_ADVICE.search(text):
        return None
    return next((topic for topic, pattern in TOPICS if pattern.search(text)), None)


def average(values: list) -> float:
    return round(sum(values) / len(values), 1)


def number_of(count: int, word: str) -> str:
    return f"{count} {word}{'' if count == 1 else 's'}"


def personal_reply(topic: str, week: dict) -> str:
    """`week` is build_trends() for the last 7 days. Only log values are read from it."""
    def logged(key):
        return [day[key] for day in week["days"] if day[key] is not None]

    sleep, water, kcal, moods = (logged(key) for key in ("sleep_hours", "water_glasses", "kcal", "mood"))
    minutes = week["weeks"][-1]["minutes"]
    lines = {
        "sleep": sleep and f"Sleep: {average(sleep):g} hours on average, over {number_of(len(sleep), 'day')} with sleep logged.",
        "water": water and (f"Water: {average(water):g} glasses a day on average, over {number_of(len(water), 'day')} "
                            "logged. 8 glasses is a common target."),
        "calories": kcal and (f"Energy: {round(sum(kcal) / len(kcal))} kcal a day on average, over "
                              f"{number_of(len(kcal), 'day')} with meals logged."),
        "exercise": minutes is not None and (f"Exercise: {minutes} moderate-equivalent minutes. A common target is at "
                                             f"least {WEEKLY_TARGET_MINUTES} a week."),
    }
    if topic == "week":
        found = [line for line in lines.values() if line]
        if moods:
            good = sum(mood in ("good", "great") for mood in moods)
            found.append(f"Mood: good or great on {good} of {number_of(len(moods), 'day')} logged.")
        return "\n".join(["Your last 7 days:", *found]) if found else "You haven't logged anything in the last 7 days."
    names = {"calories": "meals"}
    return f"Over the last 7 days. {lines[topic]}" if lines[topic] else (
        f"You haven't logged any {names.get(topic, topic)} in the last 7 days."
    )


def keywords(text: str) -> set[str]:
    found = set()
    for word in normalise(text).split():
        if word in SYNONYMS:
            found.add(SYNONYMS[word])
        elif word not in STOPWORDS:
            found.add(word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word)
    return found


def split_chunks(filename: str, text: str) -> list[dict]:
    """One chunk per "## " heading. Anything above the first heading is left out."""
    chunks = []
    for part in re.split(r"^## +", text, flags=re.MULTILINE)[1:]:
        heading, _, body = part.partition("\n")
        # "Source to add." lines are notes for the team, not part of the answer.
        body = re.sub(r"^Source to add\..*$", "", body, flags=re.MULTILINE)
        chunks.append({"file": filename, "heading": heading.strip(), "text": body.strip()})
    return chunks


def load_chunks(folder: Path) -> list[dict]:
    return [chunk for path in sorted(folder.glob("*.md"))
            for chunk in split_chunks(path.name, path.read_text(encoding="utf-8"))]


def best_chunk(question: str, chunks: list[dict]) -> dict | None:
    asked = keywords(question)
    best, best_rank = None, None
    for chunk in chunks:
        heading, body = keywords(chunk["heading"]), keywords(chunk["text"])
        score = sum(2 if word in heading else 1 if word in body else 0 for word in asked)
        if score < MIN_SCORE or len(asked & (heading | body)) < MIN_MATCHED * len(asked):
            continue
        # Ties go to the section whose heading is most about the question.
        rank = (score, len(asked & heading) / max(len(heading), 1))
        if best_rank is None or rank > best_rank:
            best, best_rank = chunk, rank
    return best


def result(outcome: str, reply: str, source: str | None = None) -> dict:
    return {"outcome": outcome, "reply": reply, "source": source}


def respond(message: str, track: str, week, chunks: list[dict]) -> dict:
    """`week` is a function returning the last 7 days of logs, called only for personal questions."""
    text = normalise(message)
    if kind := red_flag(text):
        return result("escalate", ESCALATIONS[kind])
    if kind := refusal(text, track):
        return result("refuse", REFUSALS[kind])
    if topic := personal_topic(text):
        return result("personal", personal_reply(topic, week()))
    if track == "general":
        # The PCOS/PMOS notes are for the PMOS track only.
        chunks = [chunk for chunk in chunks if not chunk["file"].startswith("pmos")]
    if chunk := best_chunk(message, chunks):
        source = f"{chunk['file']} > {chunk['heading']}"
        return result("faq", chunk["text"], source)
    return result("unknown", UNKNOWN_REPLY)
