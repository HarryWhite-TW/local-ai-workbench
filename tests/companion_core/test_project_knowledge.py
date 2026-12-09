"""Exercise the owner, source-version and model-history boundaries without inference."""
import json
from types import SimpleNamespace
from uuid import uuid4

import pytest

from src.companion_core.chat import Conversations, now
from src.companion_core.codex_trial import LocalTrialIdentity
from src.companion_core.codex_work_agent import CodexWorkAgent
from src.companion_core.project_knowledge import OWNER, ProjectKnowledge
from src.companion_core.siwc import ChatError


def note(summary="紫梧-731", **changes):
    return dict(slug="test-record", kind="test", source="validation", date="2026-11-24",
                title="驗證燈", scope="隔離測試", summary=summary, visibility="shared") | changes


@pytest.fixture
def chat(tmp_path):
    seed = tmp_path / "seed.json"
    seed.write_text(json.dumps([note()]), encoding="utf-8")
    host = Conversations(tmp_path, tmp_path,
                         LocalTrialIdentity(SimpleNamespace(data={"active": OWNER}), owner=OWNER),
                         codex_agent=CodexWorkAgent(tmp_path / "audit.jsonl"))
    host.knowledge = ProjectKnowledge(host, seed)
    return host


def preview(host, record, attested=False):
    return host.knowledge.manage("preview", {"action": "upsert", "record": record,
                                             "decision_attested": attested})


def apply(host, pending):
    return host.knowledge.manage("apply", {"approval": pending["approval"]})


def set_visibility(host, action):
    return apply(host, host.knowledge.manage("preview", {"action": action, "slug": "test-record"}))


def project_turn(host, owner=OWNER, workspace=None):
    chat_id, turn_id = str(uuid4()), str(uuid4())
    with host.connect() as db:
        db.execute("INSERT INTO chats VALUES (?,?,?,?,?)",
                   (chat_id, workspace or host.workspace, owner, "測試", now()))
        db.execute("""INSERT INTO turns (id,chat,model,question,sources,created,status)
                      VALUES (?,?,?,?,?,?,?)""", (turn_id, chat_id, "gpt-6.1-terra", "驗證？", "[]", now(), "pending"))
    host.busy = {"chat": chat_id, "turn": turn_id}
    return chat_id, turn_id


def retrieve(host, prior=False):
    ids = project_turn(host)
    try:
        return host.knowledge.search(*ids, "驗證燈", include_history=prior)
    finally:
        host.busy = None


def test_confirmed_updates_are_versioned_idempotent_and_failure_atomic(chat):
    assert retrieve(chat)[0]["reference"] == "[K:test-record@1]"
    pending = preview(chat, note("青梧-508"))
    assert retrieve(chat)[0]["summary"] == "紫梧-731"
    assert apply(chat, pending)["version"] == 2
    with pytest.raises(ChatError):
        apply(chat, pending)
    assert apply(chat, preview(chat, note("青梧-508"))) == {"unchanged": True, "version": 2}
    assert [(r["summary"], r["edition"]) for r in retrieve(chat, prior=True)] == [
        ("青梧-508", "latest"), ("紫梧-731", "superseded")]
    for invalid in [note("contact me at a@example.com"), note("Open C:\\Users\\example-user"),
                    note(date="2026-02-29"), note(source="coordination")]:
        with pytest.raises(ChatError):
            preview(chat, invalid)
    cancelled = preview(chat, note("未批准"))
    assert chat.knowledge.manage("cancel", {"approval": cancelled["approval"]}) == {"cancelled": True}
    with pytest.raises(ChatError):
        apply(chat, cancelled)
    assert retrieve(chat)[0]["summary"] == "青梧-508"


@pytest.mark.parametrize("visibility", ["withdraw", "expire", "local"])
def test_latest_inaccessible_record_hides_earlier_versions(chat, visibility):
    if visibility == "local":
        assert apply(chat, preview(chat, note("靛梧-966", visibility="local")))["version"] == 2
    else:
        assert set_visibility(chat, visibility)["version"] == 2
    assert retrieve(chat, prior=True) == []
    assert apply(chat, preview(chat, note("新授權版本")))["version"] == 3
    assert [item["summary"] for item in retrieve(chat, prior=True)] == ["新授權版本"]


def test_workspaces_accounts_review_and_current_turn_are_rechecked(chat, monkeypatch):
    for owner, workspace in [(OWNER, "another-workspace"), ("another-owner", chat.workspace)]:
        ids = project_turn(chat, owner, workspace)
        with pytest.raises(ChatError):
            chat.knowledge.search(*ids, "")
    ids = project_turn(chat)
    with pytest.raises(ChatError):
        chat.knowledge.search(ids[0], "unbound-turn", "")
    with pytest.raises(ChatError):
        preview(chat, note("脫離當前回合"))
    chat.busy = None
    formal = note(kind="decision", source="coordination")
    with pytest.raises(ChatError):
        preview(chat, formal)
    with pytest.raises(ChatError):
        preview(chat, formal, attested=True)
    formal = formal | {"slug": "separate-decision"}
    assert apply(chat, preview(chat, formal, attested=True))["version"] == 1
    pending = preview(chat, note("逾時測試"))
    monkeypatch.setattr("src.companion_core.project_knowledge.monotonic", lambda: float("inf"))
    with pytest.raises(ChatError):
        apply(chat, pending)


def test_change_prunes_project_derived_answers_across_models_but_keeps_independent_history(chat, monkeypatch):
    chat_id, seeded_turn = project_turn(chat)
    assert chat.knowledge.search(chat_id, seeded_turn, "驗證燈")
    chat.busy = None
    with chat.connect() as db:
        db.execute("UPDATE turns SET status='complete', answer=? WHERE id=?",
                   ("紫梧-731 [K:test-record@1]", seeded_turn))
        db.execute("""INSERT INTO turns (id,chat,model,question,answer,sources,created,status)
                      VALUES (?,?,?,?,?,?,?,?)""",
                   (str(uuid4()), chat_id, "gpt-6.1-terra", "一般問題", "獨立回答", "[]", now(), "complete"))
    captured = []
    monkeypatch.setattr(chat, "_start_worker", lambda *args, **_: captured.append(args))
    chat.catalog()
    prompt = {"chat": chat_id, "question": "再解釋一下", "sources": [], "preview": None,
              "model": "gpt-6.2-sol", "effort": "low"}
    derived = chat.submit(prompt)["turn"]
    assert "紫梧-731" in str(captured[-1][4])
    with chat.connect() as db:
        assert derived in chat.knowledge.history(db, chat_id)[1]
        db.execute("UPDATE turns SET status='complete', answer=? WHERE id=?", ("衍生舊回答", derived))
    set_visibility(chat, "withdraw")
    chat.submit(prompt | {"question": "之後的問題"})
    assert "獨立回答" in str(captured[-1][4])
    for private in ("紫梧-731", "衍生舊回答", "再解釋一下", "[K:test-record@1]"):
        assert private not in str(captured[-1][4])


def memory_proposal(host, chat_id, turn_id, action="create", reference="", summary="藍樹-731"):
    from threading import Event

    host.cancel_event = Event()
    host.busy = {"chat": chat_id, "turn": turn_id}
    host.knowledge.offer_memory(chat_id, turn_id, action, "preference", "紙燕試讀", summary, reference)
    with host.connect() as db:
        db.execute("UPDATE turns SET status='complete', answer=? WHERE id=?", (summary, turn_id))
        assert host.knowledge.memory_preview(db, chat_id) is None
    host.busy = None
    return host.get(chat_id)["memory_preview"]


def confirm_memory(host, chat_id, preview, action="apply", edit=None):
    body = {"chat": chat_id, "approval": preview["approval"], "action": action}
    if action == "apply" and preview["action"] != "withdraw":
        body.update(title=preview["title"], summary=edit or preview["summary"])
    return host.knowledge.confirm_memory(body)


def memory_results(host, chat_id=None):
    if chat_id is None:
        chat_id, turn_id = project_turn(host)
    else:
        turn_id = str(uuid4())
        with host.connect() as db:
            db.execute("""INSERT INTO turns (id,chat,model,question,sources,created,status)
                          VALUES (?,?,?,?,?,?,?)""",
                       (turn_id, chat_id, "gpt-6.2-sol", "紙燕？", "[]", now(), "pending"))
        host.busy = {"chat": chat_id, "turn": turn_id}
    try:
        return host.knowledge.search(chat_id, turn_id, "紙燕試讀", include_history=True, memory=True), turn_id
    finally:
        host.busy = None


def test_memory_lifecycle_prunes_original_recalled_and_transitively_derived_history(chat, monkeypatch):
    origin, source_turn = project_turn(chat)
    offered = memory_proposal(chat, origin, source_turn)
    assert memory_results(chat)[0] == []
    assert confirm_memory(chat, origin, offered, edit="藍樹-731 已核對")["version"] == 1
    remembered, recall_turn = memory_results(chat)
    assert remembered[0]["summary"] == "藍樹-731 已核對"
    with chat.connect() as db:
        recall_chat = db.execute("SELECT chat FROM turns WHERE id=?", (recall_turn,)).fetchone()[0]
        db.execute("UPDATE turns SET status='complete', answer=? WHERE id=?",
                   ("不帶引文的轉述：藍樹-731", recall_turn))
        db.execute("UPDATE turns SET question=? WHERE id=?", ("原始海報用藍樹-731", source_turn))

    captured = []
    monkeypatch.setattr(chat, "_start_worker", lambda *args, **kwargs: captured.append(args[4]))
    chat.catalog()

    def followup(conversation, question="下次怎麼排？"):
        return chat.submit({"chat": conversation, "question": question, "sources": [], "preview": None,
                            "model": "gpt-6.2-sol", "effort": "medium"})["turn"]

    descendant = followup(recall_chat)
    assert "藍樹-731" in str(captured[-1])
    with chat.connect() as db:
        db.execute("UPDATE turns SET status='complete',answer=? WHERE id=?", ("再轉述：藍樹-731", descendant))

    change, turn = project_turn(chat)
    proposal = memory_proposal(chat, change, turn, "update", remembered[0]["reference"], "銀樹-508")
    assert confirm_memory(chat, change, proposal)["version"] == 2
    current, _ = memory_results(chat)
    assert len(current) == 1 and current[0]["summary"] == "銀樹-508"
    for conversation in (origin, recall_chat):
        followup(conversation)
        assert "藍樹-731" not in str(captured[-1])

    stop, turn = project_turn(chat)
    proposal = memory_proposal(chat, stop, turn, "withdraw", current[0]["reference"])
    assert confirm_memory(chat, stop, proposal)["version"] == 3
    # A restart reloads versioned state but never carries pending confirmation tokens.
    chat.knowledge = ProjectKnowledge(chat, chat.path.with_name("seed.json"))
    assert memory_results(chat)[0] == []
    for conversation in (origin, recall_chat, change, stop):
        followup(conversation)
        assert "藍樹-731" not in str(captured[-1])
        assert "銀樹-508" not in str(captured[-1])
    assert "藍樹-731" in str(chat.get(origin)["turns"])
    assert chat.knowledge.manage("list", {})["records"][0]["slug"] == "test-record"


def test_memory_confirmation_scope_refusal_expiry_and_formal_authority(chat, monkeypatch):
    origin, turn = project_turn(chat)
    other, _ = project_turn(chat, owner="another-owner")
    offered = memory_proposal(chat, origin, turn)
    with pytest.raises(ChatError):
        confirm_memory(chat, other, offered)
    wrong_workspace, _ = project_turn(chat, workspace="another-workspace")
    chat.busy = None
    with pytest.raises(ChatError):
        confirm_memory(chat, wrong_workspace, offered)
    with pytest.raises(ChatError):
        confirm_memory(chat, origin, offered, edit="contact@example.com")
    assert confirm_memory(chat, origin, offered, action="cancel") == {"cancelled": True}
    with pytest.raises(ChatError):
        confirm_memory(chat, origin, offered)
    offered = memory_proposal(chat, origin, turn)
    with pytest.raises(ChatError):
        memory_proposal(chat, origin, turn, "update", "[K:test-record@1]")
    chat.busy = None
    monkeypatch.setattr("src.companion_core.project_knowledge.monotonic", lambda: float("inf"))
    with pytest.raises(ChatError):
        confirm_memory(chat, origin, offered)
    assert memory_results(chat)[0] == []
    assert retrieve(chat)[0]["reference"] == "[K:test-record@1]"


def decision(slug, summary, title="工作計畫裁決"):
    return note(summary, slug=slug, kind="decision", source="coordination", title=title)


def authority_query(host, query="工作計畫裁決", history=False):
    ids = project_turn(host)
    try:
        return host.knowledge.search(*ids, query, include_history=history)
    finally:
        host.busy = None


def test_explicit_supersession_and_withdrawal_never_fall_back(chat):
    active = decision("old-plan", "原案")
    successor = decision("new-plan", "停止此案")
    apply(chat, preview(chat, active, True))
    apply(chat, preview(chat, successor, True))
    assert authority_query(chat) == [{"status":"authority_conflict"}]
    replacement = {"action":"upsert", "record":successor, "decision_attested":True, "replaces":"old-plan"}
    checked = chat.knowledge.manage("preview", replacement)
    assert checked["replaces"]["slug"] == "old-plan"
    assert authority_query(chat) == [{"status":"authority_conflict"}]
    apply(chat, checked)
    assert [(x["reference"],x["edition"]) for x in authority_query(chat, history=True)] == [
        ("[K:new-plan@2]","latest"), ("[K:new-plan@1]","superseded")]
    assert [x["reference"] for x in authority_query(chat)] == ["[K:new-plan@2]"]
    with pytest.raises(ChatError):
        preview(chat, active, True)
    apply(chat, chat.knowledge.manage("preview", {"action":"withdraw","slug":"new-plan"}))
    assert authority_query(chat, history=True) == []
    with pytest.raises(ChatError):
        chat.knowledge.manage("preview", replacement|{"record":active,"replaces":"new-plan"})


def test_continuation_pins_evidence_and_withdrawal_blocks_new_output(chat, monkeypatch):
    apply(chat, preview(chat, decision("current-plan","已審核來源樣本"), True))
    origin, turn = project_turn(chat)
    refs = chat.knowledge.search(origin, turn, "工作計畫裁決")
    assert len(refs)==1
    pending = memory_proposal(chat, origin, turn)
    confirm_memory(chat, origin, pending)
    remembered, recall = memory_results(chat)
    assert remembered[0]["evidence"][0]["reference"] == "[K:current-plan@1]"
    from src.companion_core.local_outputs import LocalOutputs
    outputs = LocalOutputs(chat, folder=object())
    outputs.check_evidence(recall)
    chat.knowledge = ProjectKnowledge(chat, chat.path.with_name("seed.json"))
    assert memory_results(chat)[0][0]["evidence"][0]["summary"] == "已審核來源樣本"
    apply(chat, chat.knowledge.manage("preview", {"action":"withdraw","slug":"current-plan"}))
    assert memory_results(chat)[0] == [{"status":"evidence_needs_review"}]
    with pytest.raises(ChatError):
        outputs.check_evidence(recall)
    assert "藍樹-731" in chat.get(origin)["turns"][0]["answer"]


def test_expired_memory_preview_is_renewable_but_never_approved(chat, monkeypatch):
    import src.companion_core.project_knowledge as pk
    clock=[100.0]
    monkeypatch.setattr(pk, "monotonic", lambda: clock[0])
    origin, turn = project_turn(chat)
    preview1=memory_proposal(chat, origin, turn)
    clock[0]+=301
    assert chat.get(origin)["memory_refresh_turn"]==turn
    with pytest.raises(ChatError):
        confirm_memory(chat, origin, preview1)
    with pytest.raises(ChatError):
        chat.knowledge.confirm_memory({"chat":origin,"turn":"wrong","action":"refresh"})
    assert chat.knowledge.confirm_memory({"chat":origin,"turn":turn,"action":"refresh"})=={"refreshed":True}
    assert memory_results(chat)[0]==[]
    preview2=chat.get(origin)["memory_preview"]
    assert preview1["approval"]!=preview2["approval"]
    with pytest.raises(ChatError):
        confirm_memory(chat, origin, preview1)
    assert confirm_memory(chat, origin, preview2)["updated"] is True
    assert memory_results(chat)[0]




def guided_document(host, chat_id, turn):
    from src.companion_core.daily_delegation import DailyDelegation
    from src.companion_core.local_outputs import LocalOutputs, OutputFolder
    host.delegation = DailyDelegation(host)
    host.resources.outputs = LocalOutputs(host, folder=OutputFolder(host.path.parent / "guided-output"))
    with host.connect() as db:
        host.delegation.offer_answer(db, turn)
    host.delegation.finish_answer(turn)
    data = host.get(chat_id)["turns"][-1]["daily_work"]
    assert data["step"] == "AWAITING_SAVE" and data["grant"]
    return data


@pytest.mark.parametrize("choice", ["independent", "markdown-first", "memory-first", "refuse"])
def test_guidance_preserves_real_output_and_memory_approval_contracts(chat, choice):
    from hashlib import sha256
    origin, turn = project_turn(chat)
    confirm_memory(chat, origin, memory_proposal(chat, origin, turn))
    remembered = memory_results(chat)[0][0]
    target, turn = project_turn(chat)
    if choice != "independent":
        recalled = chat.knowledge.search(target, turn, "紙燕試讀", memory=True)
        assert recalled[0]["reference"] == remembered["reference"]
    pending = memory_proposal(chat, target, turn, "update", remembered["reference"])
    output = guided_document(chat, target, turn)
    state = chat.get(target)["guidance"]
    assert state.get("export_before_memory") == (None if choice == "independent" else turn)
    assert state["markdown_invalid"] == [] and not state["memory_confirmed"]
    foreign, _ = project_turn(chat, owner="another-owner")
    chat.busy = None
    with pytest.raises(ChatError):
        chat.get(foreign)
    action = {"chat": target, "turn": turn, "action": "save", "token": output["grant"]}
    with pytest.raises(ChatError):
        chat.delegation.respond(action | {"token": "unconfirmed"})
    path = chat.resources.outputs.folder.root / output["preview"]["name"]
    assert not path.exists()
    if choice == "markdown-first":
        chat.delegation.respond(action)
        saved = path.read_bytes()
        assert chat.get(target)["turns"][-1]["daily_work"]["step"] == "SAVED"
        assert not chat.get(target)["guidance"].get("export_before_memory")
    decision = "cancel" if choice == "refuse" else "apply"
    confirm_memory(chat, target, pending, action=decision)
    state = chat.get(target)["guidance"]
    assert state["memory_confirmed"] == ([] if choice == "refuse" else [turn])
    assert not state.get("export_before_memory")
    if choice == "memory-first":
        assert state["markdown_invalid"] == [turn]
        chat.delegation.respond(action)
        assert chat.get(target)["turns"][-1]["daily_work"]["step"] == "FAILED"
        assert not path.exists()
    else:
        assert state["markdown_invalid"] == []
        if choice != "markdown-first":
            chat.delegation.respond(action)
            saved = path.read_bytes()
        assert path.read_bytes() == saved
        result = chat.get(target)["turns"][-1]["daily_work"]
        assert result["receipt"]["sha256"] == sha256(saved).hexdigest()
    with pytest.raises(ChatError):
        chat.delegation.respond(action)




def adaptive_offer(chat, *, sources="[]"):
    formal = note("先保留前一階段", slug="formal-decision", kind="decision", source="coordination")
    assert apply(chat, preview(chat, formal, attested=True))["version"] == 1
    chat_id, turn = project_turn(chat)
    excerpt = "已校對的正式裁決：本輪以可核對來源支援知識更新。"
    with chat.connect() as db:
        db.execute("UPDATE turns SET question=?, sources=? WHERE id=?", (excerpt, sources, turn))
    return chat_id, turn, excerpt


def test_provenance_preserves_history_and_requires_exact_single_attestation(chat, monkeypatch):
    import src.companion_core.project_knowledge as knowledge

    base = note("原主線只記錄 Interaction 保全。", slug="mainline", kind="decision",
                source="coordination", title="原主線", scope="Project v3.2 §14.6")
    mixed = base | {"summary": base["summary"] +
                    "依 2026-12-09 正式裁決，First Dogfood 限定技術接受。公開工程基準維持原版。"}
    with chat.connect() as db:
        chat.knowledge.append(db, base, 2, "operator_confirmed")
        chat.knowledge.append(db, mixed, 3, "operator_confirmed")
        hashes = {r["version"]:r["sha256"] for r in chat.knowledge.rows(db) if r["slug"] == "mainline"}
    monkeypatch.setattr(knowledge, "PROVENANCE_BASE_SHA", hashes[2])
    monkeypatch.setattr(knowledge, "PROVENANCE_MIXED_SHA", hashes[3])
    chat_id, turn = project_turn(chat)
    complete_adaptive(chat, turn)
    assert chat.get(chat_id)["provenance_review"]
    draft = chat.knowledge.manage("provenance-preview", {"chat":chat_id})
    body = {"chat":chat_id, "approval":draft["approval"], "decision_attested": True}
    assert "First Dogfood" not in draft["mainline"]["summary"]
    assert draft["supplement"]["summary"] == "First Dogfood 限定技術接受。"
    for wrong in [body | {"decision_attested":False}, body | {"chat":str(uuid4())},
                  body | {"approval":"not-the-reviewed-preview"}, body | {"record":{}}]:
        with pytest.raises(ChatError):
            chat.knowledge.manage("provenance-apply", wrong)
    with monkeypatch.context() as changed_clock:
        changed_clock.setattr(knowledge, "monotonic", lambda: float("inf"))
        with pytest.raises(ChatError):
            chat.knowledge.manage("provenance-apply", body)
    assert apply(chat, preview(chat, note("其他資料更新")))["version"] == 2
    with pytest.raises(ChatError):
        chat.knowledge.manage("provenance-apply", body)
    with chat.connect() as db:
        assert not any(r["version"]==4 for r in chat.knowledge.rows(db))
    fresh = chat.knowledge.manage("provenance-preview", {"chat":chat_id})
    body["approval"] = fresh["approval"]
    assert chat.knowledge.manage("provenance-apply", body)["supplement_version"] == 1
    with pytest.raises(ChatError):
        chat.knowledge.manage("provenance-apply", body)
    with chat.connect() as db:
        rows = chat.knowledge.rows(db)
        mainline = {r["version"]:r["sha256"] for r in rows if r["slug"]=="mainline"}
        assert mainline == hashes | {4:hashes[2]}
        assert "[K:mainline@3]" not in chat.knowledge.eligible(db, rows)
        assert "[K:connected-first-dogfood@1]" in chat.knowledge.eligible(db, rows)
    assert "provenance_review" not in chat.get(chat_id)


def complete_adaptive(chat, turn):
    with chat.connect() as db:
        db.execute("UPDATE turns SET status='complete', answer=? WHERE id=?", ("待核對知識", turn))
    chat.busy = None


def test_adaptive_exact_review_cannot_write_until_attested_and_is_single_use(chat):
    chat_id, turn, excerpt = adaptive_offer(chat)
    ref = "[K:formal-decision@1]"
    chat.knowledge.offer_knowledge_update(chat_id, turn, ref, "改為核對知識來源", "2026-12-09", excerpt)
    with chat.connect() as db:
        assert chat.knowledge.current_knowledge_draft(db, chat_id) is None
    complete_adaptive(chat, turn)
    draft = chat.get(chat_id)["knowledge_draft"]
    assert draft["before"]["summary"] == "先保留前一階段"
    assert draft["record"]["summary"] == "改為核對知識來源"
    assert draft["record"]["visibility"] == "shared" and draft["version"] == 2
    assert next(r for r in chat.knowledge.manage("list", {})["records"] if r["kind"] == "decision")["version"] == 1
    body = {"chat":chat_id, "proposal":draft["id"], "decision_attested":True}
    with pytest.raises(ChatError):
        chat.knowledge.manage("guided-apply", body | {"decision_attested":False})
    with pytest.raises(ChatError):
        chat.knowledge.manage("guided-apply", body | {"record":{"visibility":"local"}})
    assert chat.knowledge.manage("guided-apply", body)["version"] == 2
    with pytest.raises(ChatError):
        chat.knowledge.manage("guided-apply", body)
    assert "knowledge_draft" not in chat.get(chat_id)


def test_adaptive_rejects_unknown_excerpt_old_version_and_one_time_sources(chat):
    chat_id, turn, excerpt = adaptive_offer(chat)
    for ref, source_date, quote in [
        ("[K:formal-decision@2]", "2026-12-09", excerpt),
        ("[K:formal-decision@1]", "2025-12-09", excerpt),
        ("[K:formal-decision@1]", "2026-12-09", "這段看似合理但不是本輪提供的正式來源。"),
    ]:
        with pytest.raises(ChatError):
            chat.knowledge.offer_knowledge_update(chat_id, turn, ref, "不該保存的摘要", source_date, quote)
    with chat.connect() as db:
        db.execute("UPDATE turns SET sources=? WHERE id=?",
                   (json.dumps([{"key":"document:one-time"}]), turn))
    with pytest.raises(ChatError):
        chat.knowledge.offer_knowledge_update(chat_id, turn, "[K:formal-decision@1]",
                                              "不應回流", "2026-12-09", excerpt)


def test_adaptive_rechecks_drift_and_expiry(chat, monkeypatch):
    chat_id, turn, excerpt = adaptive_offer(chat)
    ref = "[K:formal-decision@1]"
    chat.knowledge.offer_knowledge_update(chat_id, turn, ref, "準備更新", "2026-12-09", excerpt)
    complete_adaptive(chat, turn)
    draft = chat.get(chat_id)["knowledge_draft"]
    body = {"chat":chat_id, "proposal":draft["id"], "decision_attested":True}
    with monkeypatch.context() as m:
        m.setattr("src.companion_core.project_knowledge.monotonic", lambda: float("inf"))
        with pytest.raises(ChatError):
            chat.knowledge.manage("guided-apply", body)
    assert apply(chat, preview(chat, note("另有變動")))["version"] == 2
    assert "knowledge_draft" not in chat.get(chat_id)
    with pytest.raises(ChatError):
        chat.knowledge.manage("guided-apply", body)
