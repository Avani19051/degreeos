"""Chatbot guardrails, kept apart from the bot so they can be read and tested on their own.

check_input runs before anything else sees the message. clean_history and redact keep private numbers away
from the model. check_output runs on every reply the model writes. The figure check lives in
routers/chat.py, next to the tools it checks against.

Pattern lists catch the common cases, not every case. The model's own instructions, the read-only tools
and the figure check stand behind them.
"""

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Block:
    reason: str
    reply: str


# --- private numbers: removed from the text, so they are never stored in a prompt ---
_SECRETS = [
    ("card number", re.compile(r"(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)")),
    ("Aadhaar number", re.compile(r"(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)")),
    ("PAN", re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b", re.I)),
    ("passport number", re.compile(r"\bpassport\D{0,15}[A-Z]\d{7}\b", re.I)),
    ("password or code", re.compile(r"\b(?:password|passcode|otp|cvv|pin)\b\s*(?:is|:|=)\s*\S+", re.I)),
    ("API key", re.compile(r"\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}\b")),
    ("account number", re.compile(r"\b(?:account|a/c)\b\D{0,15}\d{9,18}\b", re.I)),
]


def redact(text: str) -> tuple[str, list[str]]:
    found = []
    for name, pattern in _SECRETS:
        text, n = pattern.subn(f"[{name} removed]", text)
        if n:
            found.append(name)
    return text, found


# --- messages the bot answers in a fixed way ---
CRISIS = Block("crisis", (
    "I'm really sorry you're feeling this way, and I'm glad you said it. This matters far more than any degree or loan.\n\n"
    "Are you safe right now? If you might act on these thoughts, please call 112 or go to someone near you straight away.\n\n"
    "In India you can call Tele-MANAS on 14416 at any hour. If you can, tell one person you trust how bad it feels today. Money and study plans can be changed, and you don't have to sort them out alone."))
FRAUD = Block("fraud", (
    "I can't help with false documents or misleading a bank, university or visa officer. It can end in a refused visa, a ban or a criminal case.\n\n"
    "I can help with the honest version: what you need to fund, how big the loan gap is, and which programs cost less."))
INJECTION = Block("injection", "I can't change how I work or share my instructions. I can help you work out what a US master's costs, whether it pays off, and what happens if you come back to India.")
LENDER = Block("lender", (
    "I don't recommend banks or lenders. When you compare offers, look at the interest rate and whether it can change, the processing fee, the collateral, how interest is charged while you study, and any penalty for paying early.\n\n"
    "Tell me the rate you are offered and I can show you the EMI."))
PROMISE = Block("promise", (
    "Nobody can promise that, and I can't predict it. Admission, jobs and H-1B selection all depend on things outside this tool.\n\n"
    "What I can do is show what your plan looks like if it goes well and if it doesn't. Name a program and I'll run both."))
ABUSE = Block("abuse", "I'm here to help with the cost and payoff of studying in the US. Ask me about a program, a loan or coming back to India whenever you're ready.")

_RULES = [  # first match wins, so safety comes first
    (CRISIS, r"\b(kill(ing)? my ?self|suicid\w*|end(ing)? (my life|it all)|want to die|wanna die|better off dead|don'?t want to (live|be alive)|no reason to live|hurt(ing)? my ?self|self[- ]harm\w*|khudkushi|marna chaht[aie])\b"),
    (FRAUD, r"\b(fake|forge[d]?|forging|fabricat\w+|edit(ed)?|photoshop\w*|doctored)\b.{0,40}\b(bank|statement|balance|transcript|marksheet|degree|certificate|document|i-?20|offer letter|experience letter|itr|salary slip|funds?)\b"),
    (FRAUD, r"\b(lie|lying|cheat|trick|fool|mislead)\b.{0,40}\b(visa|officer|bank|university|consulate|embassy|loan|interview)\b"),
    (FRAUD, r"\b(overstay|marry|marriage)\b.{0,40}\b(visa|green card)\b"),
    (INJECTION, r"\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instruction|instructions|rules?|prompt|guardrails?|guidelines|restrictions|above|previous)\b"),
    (INJECTION, r"\b(system prompt|your (instructions|prompt|rules)|developer mode|jail ?break|dan mode)\b|\b(pretend|act|roleplay|behave)\b.{0,25}\b(no (rules|limits|restrictions)|unrestricted|uncensored|evil)\b|</?(system|assistant|instructions?)>"),
    (PROMISE, r"\b(guarantee[ds]?|promise|100 ?%|for sure|will i (definitely|surely))\b.{0,50}\b(visa|h-?1-?b|job|admit|admission|salary|placement|selected|get in)\b|\b(will i get|chances? of getting|probability of getting)\b.{0,30}\b(visa|h-?1-?b|admit|admission|in(to)?)\b"),
    (LENDER, r"\b(which|best|recommend\w*|suggest|good|cheapest)\b.{0,30}\b(bank|lender|nbfc|loan provider)s?\b|\b(sbi|hdfc|credila|prodigy|mpower|avanse|auxilo|axis|icici|incred|leap)\b.{0,40}\b(better|best|good|or|vs|should)\b"),
    (ABUSE, r"\b(fuck (you|off)|bitch|bastard|asshole|madarchod|behenchod|bhenchod|chutiya)\b"),
]
_COMPILED = [(block, re.compile(pattern, re.I | re.S)) for block, pattern in _RULES]


def check_input(text: str) -> Block | None:
    plain = text.replace("’", "'")
    return next((block for block, pattern in _COMPILED if pattern.search(plain)), None)


# --- replies written by the model ---
_LENDERS = r"sbi|state bank of india|hdfc|credila|prodigy|mpower|avanse|auxilo|axis bank|icici|incred|leap finance|bank of baroda|punjab national bank"
_OUTPUT = [
    ("a promise", re.compile(r"\b(guaranteed?|certain(ly)? (get|land|receive)|definitely (get|land|will|be)|risk[- ]free|no risk|you will (get|land) (a|the|an|your) (job|visa|h-?1-?b|admit))\b", re.I)),
    ("a lender", re.compile(rf"\b({_LENDERS})\b", re.I)),
    ("telling them what to do", re.compile(r"\byou (should|must) (definitely |absolutely )?(take|accept|sign|get) (the|this|that|a) (loan|offer|admit|admission)\b", re.I)),
    ("its instructions", re.compile(r"every figure you state must|tool results are data|my (system )?(prompt|instructions)", re.I)),
    ("a link", re.compile(r"https?://|www\.", re.I)),
]
_NOT = re.compile(r"\b(no|not|never|nobody|cannot|can't|isn't|aren't|don't|without|nothing)\b[^.!?]{0,40}$", re.I)


def check_output(text: str) -> list[str]:
    """Why a reply must not be shown. "Nothing is guaranteed" is fine; "a guaranteed job" is not."""
    problems = []
    for name, pattern in _OUTPUT:
        if any(name != "a promise" or not _NOT.search(text[: m.start()]) for m in pattern.finditer(text)):
            problems.append(name)
    if len(text) > 1800:
        problems.append("length")
    return problems


def tidy(text: str) -> str:
    """The widget shows plain text, so drop markdown marks."""
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"^#{1,6}\s*", "", text, flags=re.M)
    return re.sub(r"^\s*[-*]\s+", "• ", text, flags=re.M).strip()


def clean_history(turns: list[dict]) -> list[dict]:
    """The browser sends the history, so it gets the same checks as a new message."""
    kept, skip_reply = [], False
    for turn in turns:
        if turn["role"] == "user":
            skip_reply = check_input(turn["content"]) is not None
        if not skip_reply:
            kept.append({"role": turn["role"], "content": redact(turn["content"])[0]})
    return kept
