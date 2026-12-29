"""Unit tests that need no data: citation parsing / stripping in the analyst."""
import time

import pandas as pd
import pytest

from analyst import agent
from analyst.agent import CITE_RE, claim_units, normalize_citations, plain
from analyst.llm import CallBudget


def test_citation_regex():
    s = "Users hate ads [#rv_123] and price [#rv_9][#tk_55]."
    assert CITE_RE.findall(s) == ["rv_123", "rv_9", "tk_55"]


def test_unknown_citations_are_stripped():
    evidence = {"rv_1": "x"}
    s = "Claim one [#rv_1]. Claim two [#rv_404]."
    out = CITE_RE.sub(lambda m: m.group(0) if m.group(1) in evidence else "", s)
    assert "[#rv_1]" in out and "rv_404" not in out


@pytest.mark.parametrize("written", [
    "Shuffle repeats [#rv_-81234][#rv_55].",
    "Shuffle repeats [rv_-81234] [rv_55].",
    "Shuffle repeats [#rv_-81234, #rv_55].",
    "Shuffle repeats 【#rv_-81234】【rv_55†L1-L2】.",
    "Shuffle repeats 【rv_-81234, rv_55】.",
    "Shuffle repeats (rv_-81234; rv_55).",
    "Shuffle repeats [#rv_\u201181234] rv_55.",
])
def test_every_citation_style_is_kept(written):
    out = normalize_citations(written, {"rv_-81234", "rv_55"})
    assert CITE_RE.findall(out) == ["rv_-81234", "rv_55"]


def test_unknown_ids_footnotes_and_prose_brackets():
    out = normalize_citations("Bad 【rv_404】 [#rv_1, #rv_404] 【1】 (see rv_1 for more) (not a source)", {"rv_1"})
    assert "404" not in out and "【" not in out and "(not a source)" in out and "for more" in out
    assert CITE_RE.findall(out) == ["rv_1", "rv_1"]


def test_claims_carry_no_markdown():
    answer = "- **Repeated songs** – same few, *every* time [#rv_1].\n  - `Shuffle` is __bad__ [#rv_2] .\n- 2 * 3 stays"
    claim = plain(claim_units(answer)[0])
    assert claim == "Repeated songs – same few, every time. Shuffle is bad."
    assert plain("- 2 * 3 - 1 stays") == "2 * 3 - 1 stays"


def _run(monkeypatch, replies, budget=None):
    """run_agent with scripted model replies; the last one is always the claim check."""
    asked = []

    def chat(messages, **kw):
        asked.append(messages)
        if kw.get("budget"):
            kw["budget"].take()
        reply = replies[len(asked) - 1]
        if isinstance(reply, Exception):
            raise reply
        return reply

    monkeypatch.setattr(agent, "chat", chat)
    monkeypatch.setattr(agent, "chat_json", lambda *a, **k: {"claims": [{"i": 0, "supported": True}]})
    monkeypatch.setattr(agent, "q", lambda *a: pd.DataFrame([{"d0": "a", "d1": "b", "n": 5, "s": "reviews"}]))
    monkeypatch.setattr(agent, "_tool_search", lambda ws, **k: [{"id": "rv_1", "text": "podcasts everywhere"}])
    monkeypatch.setattr(agent, "feedback_by_ids", lambda ids: [{"id": i} for i in ids])
    events = list(agent.run_agent("spotify", "why?", max_rounds=3, budget=budget))
    return events[-1], events, asked


SEARCH = {"tool_calls": [{"id": "c", "function": {"name": "search_feedback", "arguments": '{"query": "x"}'}}]}
NO_SOURCES = {"content": "- Podcasts cannot be removed from the home screen."}
SOURCES = {"content": "- Podcasts cannot be removed from the home screen [#rv_1]."}


def test_an_answer_without_sources_is_asked_again(monkeypatch):
    budget = CallBudget(time.monotonic() + 90, 6)
    final, events, asked = _run(monkeypatch, [SEARCH, NO_SOURCES, SOURCES], budget)
    assert [c["id"] for c in final["citations"]] == ["rv_1"] and final["groundedness"] == 1.0
    assert "rv_1" in asked[-1][-1]["content"] and budget.remaining_calls == 3
    # the first answer is never shown: it is replaced before anything is streamed
    assert "".join(e["text"] for e in events if e["type"] == "token") == final["answer"]


@pytest.mark.parametrize("second", [NO_SOURCES, RuntimeError("limit")])
def test_a_failed_second_try_keeps_the_first_answer(monkeypatch, second):
    final, _, asked = _run(monkeypatch, [SEARCH, NO_SOURCES, second], CallBudget(time.monotonic() + 90, 6))
    assert final["answer"] == NO_SOURCES["content"] and len(asked) == 3


def test_the_claim_check_always_keeps_a_call(monkeypatch):
    final, _, asked = _run(monkeypatch, [SEARCH, NO_SOURCES], CallBudget(time.monotonic() + 90, 3))
    assert final["type"] == "final" and len(asked) == 2      # one call left: no second try
    late = CallBudget(time.monotonic() + 20, 6)               # too little time left
    final, _, _ = _run(monkeypatch, [SEARCH, NO_SOURCES, SOURCES], late)
    assert final["answer"] == NO_SOURCES["content"]


def test_a_cited_answer_is_not_asked_again(monkeypatch):
    _, _, asked = _run(monkeypatch, [SEARCH, SOURCES])
    assert len(asked) == 2
