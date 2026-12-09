"""Owner-scoped NEXUS summaries with explicit sharing and immutable revisions."""
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import re
from time import monotonic
from uuid import uuid4

from .git_readback import normalize
from .resources import SENSITIVE_TEXT
from .siwc import ChatError


OWNER = "nexus-hl05-project"
ROOT = Path(__file__).resolve().parents[3] / "real-project"
WORKSPACE = ROOT / "NEXUS"
STATE = ROOT / "state"
SEED = Path(__file__).resolve().parents[2] / "docs/hl05-project-knowledge.json"
SOURCE_LABELS = {
    "coordination": "NEXUS 工程協調正式裁決",
    "repository": "NEXUS 已指定 Repository 文件",
    "evidence": "已指定 NEXUS 工程證據",
    "principles": "全面性準備與開工判斷原則 v1.1",
    "implementation": "已指定 NEXUS 候選與環境觀測",
    "validation": "HL-05 隔離更新驗證",
}
SOURCES_FOR = {
    "decision": {"coordination"},
    "historical": {"repository", "evidence"},
    "principle": {"repository", "principles"},
    "observation": {"implementation", "evidence"},
    "test": {"validation"},
}
MEMORY_KINDS = {
    "preference": "工作偏好", "context": "已確認工作脈絡", "tentative": "暫定方向",
    "settled": "使用者已選方向", "next-step": "未完成事項",
}
MEMORY_SOURCE = "conversation"
PROVENANCE_BASE_SHA = "93fc0b077f834cecb6cd3084ac78cef6f325949855af433f4644c0bf8a845ecc"
PROVENANCE_MIXED_SHA = "bf1e0bd3666331ba9d00086ad1e5e11580826f13b89354dc96f7df3bb6f44bb5"
NOTE_FIELDS = {"slug", "kind", "source", "date", "title", "scope", "summary", "visibility"}
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,47}\Z")
PRIVATE = re.compile(r"(?i)[a-z]:[\\/]|\\\\|/(?:users|home|etc|mnt|var|tmp)/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?://|[\x00-\x08\x0b-\x1f\x7f]")
REFERENCE = re.compile(r"\[K:([a-z0-9-]+)@([0-9]+)\]")


def prepare_project(root=ROOT):
    workspace, state = root / "NEXUS", root / "state"
    if any(path.resolve() != path for path in (root, workspace, state)):
        raise ChatError("隔離專案目錄不可重新導向。")
    workspace.mkdir(parents=True, exist_ok=True)
    rules = workspace / "AGENTS.md"
    if rules.resolve() != rules:
        raise ChatError("隔離工作區文件不可重新導向。")
    if not rules.exists():
        rules.write_text("# NEXUS\n\n此工作區使用有來源且經核准分享的工程摘要。\n", encoding="utf-8")
    return workspace, state


def valid_record(value, *, memory=False):
    error = "請選擇已批准的來源類型，並僅填日期、範圍及非敏感工程摘要。"
    if not isinstance(value, dict) or value.keys() != NOTE_FIELDS:
        raise ChatError(error)
    limits = {"slug":48, "kind":16, "source":16, "date":10, "title":80,
              "scope":120, "summary":680, "visibility":12}
    if any(not isinstance(v,str) or not 1 <= len(v.strip()) <= limits[k]
           or PRIVATE.search(v) or SENSITIVE_TEXT.search(v) for k,v in value.items()):
        raise ChatError(error)
    value = {key: value[key].strip() for key in sorted(value)}
    sources = {kind: {MEMORY_SOURCE} for kind in MEMORY_KINDS} if memory else SOURCES_FOR
    if (not ID.fullmatch(value["slug"]) or value["source"] not in sources.get(value["kind"], ())
            or value["visibility"] not in ("shared", "local")):
        raise ChatError(error)
    try:
        if date.fromisoformat(value["date"]).isoformat() != value["date"]:
            raise ValueError
    except ValueError:
        raise ChatError(error) from None
    return value


class ProjectKnowledge:
    def __init__(self, chat, seed=SEED):
        self.chat = chat
        self.pending = None
        self.memory_pending = None
        self.knowledge_draft = None
        self.provenance_pending = None
        self.owner = chat._project_owner(None)
        self.workspace = chat.workspace
        with chat.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS project_knowledge (
                    revision INTEGER PRIMARY KEY, owner TEXT NOT NULL, workspace TEXT NOT NULL,
                    slug TEXT NOT NULL, version INTEGER NOT NULL, data TEXT NOT NULL,
                    provenance TEXT NOT NULL, sha256 TEXT NOT NULL,
                    UNIQUE(owner,workspace,slug,version));
                CREATE TABLE IF NOT EXISTS project_knowledge_turns (
                    turn TEXT PRIMARY KEY REFERENCES turns(id), revision INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS knowledge_replacements (
                    owner TEXT NOT NULL, workspace TEXT NOT NULL, retired TEXT NOT NULL,
                    successor TEXT NOT NULL, PRIMARY KEY(owner,workspace,retired));
                CREATE TABLE IF NOT EXISTS context_evidence (
                    owner TEXT NOT NULL, workspace TEXT NOT NULL, subject TEXT NOT NULL,
                    reference TEXT NOT NULL, sha256 TEXT NOT NULL,
                    PRIMARY KEY(owner,workspace,subject,reference));
            """)
            if not self.revision(db):
                for item in json.loads(seed.read_text(encoding="utf-8")):
                    self.append(db, valid_record(item), 1, "approved_seed")

    def scope(self, db, chat_id=None):
        owner = self.chat._project_owner(db, chat_id, require_chat=chat_id is not None)
        if owner != self.owner or self.chat.workspace != self.workspace:
            raise ChatError("目前本機身分或工作區沒有此專案知識權限。")
        return owner, self.workspace

    def revision(self, db):
        return db.execute("SELECT COALESCE(MAX(revision),0) FROM project_knowledge WHERE owner=? AND workspace=?",
                          self.scope(db)).fetchone()[0]

    def append(self, db, record, version, provenance):
        encoded = json.dumps(record, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        digest = sha256(encoded.encode()).hexdigest()
        db.execute("""INSERT INTO project_knowledge(owner,workspace,slug,version,data,provenance,sha256)
                      VALUES(?,?,?,?,?,?,?)""",
                   (*self.scope(db), record["slug"], version, encoded, provenance, digest))

    def rows(self, db):
        return [{**json.loads(row["data"]), "version":row["version"], "revision":row["revision"],
                 "provenance":row["provenance"],"sha256":row["sha256"]}
                for row in db.execute("""SELECT version,revision,data,provenance,sha256 FROM project_knowledge
                                        WHERE owner=? AND workspace=? ORDER BY revision DESC""", self.scope(db))]

    @staticmethod
    def latest(rows):
        result = {}
        for row in rows:
            result.setdefault(row["slug"], row)
        return result

    def authority(self, db, latest):
        retired = {row[0] for row in db.execute(
            "SELECT retired FROM knowledge_replacements WHERE owner=? AND workspace=?", self.scope(db))}
        titles = {}
        for slug, row in latest.items():
            if row["kind"] == "decision" and slug not in retired:
                # Keep unresolved conflicts sealed even when one side is withdrawn.
                titles.setdefault(normalize(row["title"]), set()).add(slug)
        conflict = set().union(*(group for group in titles.values() if len(group)>1))
        return retired, conflict

    def eligible(self, db, rows):
        latest = self.latest(rows)
        retired, conflict = self.authority(db, latest)
        return {f"[K:{slug}@{r['version']}]":r for slug,r in latest.items()
                if r["visibility"]=="shared" and slug not in retired | conflict}

    def evidence(self, db, subject):
        return dict(db.execute("""SELECT reference,sha256 FROM context_evidence
                                  WHERE owner=? AND workspace=? AND subject=?""",
                               (*self.scope(db), subject)).fetchall())

    def bind_evidence(self, db, subject, refs):
        db.executemany("INSERT OR IGNORE INTO context_evidence VALUES(?,?,?,?,?)",
                       [(*self.scope(db),subject,ref,digest) for ref,digest in refs.items()])

    def evidence_valid(self, db, refs, available=None):
        available = self.eligible(db, self.rows(db)) if available is None else available
        return all(ref in available and available[ref]["sha256"]==digest for ref,digest in refs.items())

    def history(self, db, chat_id):
        self.scope(db, chat_id)
        return self.revision(db), {row[0]:row[1] for row in db.execute(
            """SELECT k.turn,k.revision FROM project_knowledge_turns k JOIN turns t ON t.id=k.turn
               WHERE t.chat=?""", (chat_id,))}

    @staticmethod
    def mark(db, turn, revision):
        db.execute("INSERT OR IGNORE INTO project_knowledge_turns VALUES (?,?)", (turn, revision))

    def search(self, chat_id, turn, query, include_history=False, *, memory=False):
        with self.chat.connect() as db:
            self.scope(db, chat_id)
            if not self.chat.busy or self.chat.busy != {"chat":chat_id, "turn":turn}:
                raise ChatError("此回合沒有專案知識讀取權限。")
            rows = self.rows(db)
            latest = self.latest(rows)
            retired, conflict = self.authority(db, latest)
            available = self.eligible(db, rows)
            sealed_through = self.latest(row for row in rows if row["visibility"] != "shared")
            candidates = []
            term = normalize(query)[:220].strip()
            words = set(re.findall(r"[a-z0-9-]{2,}", term))
            for block in re.findall(r"[\u3400-\u9fff]+", term):
                words.update(block[i:i+2] for i in range(len(block)-1))
            for row in rows:
                if (row["source"] == MEMORY_SOURCE) != memory:
                    continue
                if row["slug"] in retired | conflict:
                    continue
                current = latest[row["slug"]]
                if row["visibility"] != "shared" or current["visibility"] != "shared":
                    continue
                if row["revision"] < sealed_through.get(row["slug"], {}).get("revision", 0):
                    continue
                superseded = row["revision"] != current["revision"]
                if superseded and (memory or not include_history):
                    continue
                title = normalize(row["title"]+" "+row["slug"])
                detail = normalize(row["summary"]+" "+row["scope"])
                score = (8 if term and term in title else 0) + (4 if term and term in detail else 0)
                score += sum(3*(word in title)+(word in detail) for word in words)
                if not term or score:
                    candidates.append((score, not superseded, row))
            candidates.sort(key=lambda item: (item[0],item[1],item[2]["slug"]=="mainline",
                                              item[2]["kind"]=="decision",item[2]["revision"]), reverse=True)
            found = []
            for _, current, row in candidates[:6]:
                if memory:
                    found.append({key: row[key] for key in ("title", "summary", "date")}
                                 | {"kind": MEMORY_KINDS[row["kind"]],
                                    "source": "使用者確認的對話記憶",
                                    "reference": f"[K:{row['slug']}@{row['version']}]"})
                    continue
                found.append({key:row[key] for key in ("title","summary","kind","date","scope","provenance","sha256")}
                             | {"source":SOURCE_LABELS[row["source"]],
                                "reference":f"[K:{row['slug']}@{row['version']}]",
                                "edition":"latest" if current else "superseded"})
            if found:
                dependencies = {}
                checked = []
                by_ref = {f"[K:{r['slug']}@{r['version']}]":r for r in rows}
                for item in found:
                    ref = item["reference"]
                    if memory:
                        evidence = self.evidence(db, ref)
                        if not self.evidence_valid(db, evidence, available):
                            # Do not return the title, summary or citation for stale derived memory.
                            checked.append({"status":"evidence_needs_review"})
                            continue
                        if evidence:
                            item["evidence"] = [{k:available[key][k] for k in
                                                ("title","summary","kind","scope","date","sha256")}
                                                | {"reference":key} for key in evidence]
                            dependencies.update(evidence)
                    dependencies[ref] = by_ref[ref]["sha256"]
                    checked.append(item)
                self.mark(db, turn, self.revision(db))
                self.bind_evidence(db, turn, dependencies)
                found = checked
            if not memory and conflict:
                for slug in sorted(conflict):
                    r = latest[slug]
                    if r["visibility"] == "shared" and (not term or term in normalize(r["title"] + " "+r["slug"]+" "+r["scope"]+" "+r["summary"]) or
                            any(word in normalize(r["title"]+" "+r["slug"]+" "+r["scope"]) for word in words)):
                        found.append({"status":"authority_conflict"})
                        break
            return found

    def manage(self, action, body):
        with self.chat.lock, self.chat.connect() as db:
            self.scope(db)
            if action == "list" and not body:
                latest = self.latest(row for row in self.rows(db) if row["source"] != MEMORY_SOURCE)
                retired, conflict = self.authority(db, latest)
                return {"records":[r | {"authority": "retired" if slug in retired else
                                       "conflict" if slug in conflict else "independent"}
                                   for slug,r in latest.items()],
                        "sources": SOURCE_LABELS, "kinds": {k:sorted(v) for k,v in SOURCES_FOR.items()}}
            if self.chat.busy:
                raise ChatError("請等目前回合完成，再更新模型可見的知識。")
            if action in ("provenance-preview", "provenance-apply", "provenance-dismiss"):
                return self.resolve_provenance(db, action, body)
            if action in ("guided-apply", "guided-dismiss"):
                return self.resolve_guided(db, action, body)
            if action == "preview":
                return self.preview(db, body)
            if action in ("apply","cancel") and set(body)=={"approval"}:
                pending = self.pending
                if not pending or body["approval"] != pending["approval"] or monotonic() >= pending["until"]:
                    raise ChatError("此確認已失效，請重新預覽。")
                self.pending = None
                if action == "cancel":
                    return {"cancelled":True}
                if pending["revision"] != self.revision(db):
                    raise ChatError("知識已更新，請重新預覽。")
                if pending["unchanged"]:
                    return {"unchanged":True, "version":pending["version"]}
                return self.commit_preview(db, pending)
            raise ChatError("找不到指定知識操作。")

    def provenance_records(self, db):
        """One reviewed compatibility correction for the known mixed-source edition."""
        rows = self.rows(db)
        active = self.eligible(db, rows)
        mixed = active.get("[K:mainline@3]")
        old = next((row for row in rows if row["slug"] == "mainline" and row["version"] == 2), None)
        slug = "connected-first-dogfood"
        title = "Connected Intelligence First Dogfood 限定技術接受"
        if (not mixed or not old or len(rows) > 766
                or mixed["sha256"] != PROVENANCE_MIXED_SHA
                or old["sha256"] != PROVENANCE_BASE_SHA
                or any(r["slug"] == slug or normalize(r["title"]) == normalize(title) for r in rows)):
            return None
        mainline = valid_record({key: old[key] for key in NOTE_FIELDS})
        # The two exact fingerprints limit this to the explicitly reviewed source split.
        # Keep the accepted text byte-for-byte, taking only the later decision's paragraph.
        addition = mixed["summary"].split("依 2026-12-09 正式裁決，", 1)[1].split("公開工程基準維持", 1)[0]
        supplement = valid_record(mainline | {
            "slug": slug, "title": title, "summary": addition,
            "scope": "2026-12-09 使用者轉達的 Project 補充裁決。與原主線保全文件各自獨立。",
        })
        return {"before": {key: mixed[key] for key in NOTE_FIELDS}, "mainline": mainline, "supplement": supplement}

    def resolve_provenance(self, db, action, body):
        fields = {"chat"}
        if action != "provenance-preview":
            fields |= {"approval"}
        if action == "provenance-apply":
            fields |= {"decision_attested"}
        if set(body) != fields or not isinstance(body["chat"], str):
            raise ChatError("來源拆分要求格式不正確。")
        self.scope(db, body["chat"])
        if action == "provenance-preview":
            records = self.provenance_records(db)
            if not records:
                raise ChatError("找不到符合校對條件的混合來源；沒有變更。")
            token = str(uuid4())
            self.provenance_pending = dict(chat=body["chat"], token=token, records=records,
                                           revision=self.revision(db), until=monotonic() + 600)
            return records | {"approval": token}
        pending = self.provenance_pending
        if (not pending or pending["chat"] != body["chat"] or pending["token"] != body["approval"]
                or pending["until"] <= monotonic() or pending["revision"] != self.revision(db)):
            raise ChatError("來源拆分預覽已失效；沒有變更。")
        if action == "provenance-dismiss":
            self.provenance_pending = None
            return {"cancelled": True}
        if body["decision_attested"] is not True:
            raise ChatError("請核對兩筆正式來源後再確認。")
        records = self.provenance_records(db)
        if records != pending["records"]:
            raise ChatError("正式來源已變更，沒有寫入。")
        # manage() owns the lock and transaction. Both versions commit, or neither does.
        self.append(db, records["mainline"], 4, "operator_confirmed")
        self.append(db, records["supplement"], 1, "operator_confirmed")
        self.provenance_pending = None
        return {"updated": True, "version": 4, "supplement_version": 1}

    def commit_preview(self, db, pending):
        self.append(db, pending["record"], pending["version"], "operator_confirmed")
        if pending["replaces"]:
            db.execute("INSERT INTO knowledge_replacements VALUES(?,?,?,?)",
                       (*self.scope(db), pending["replaces"], pending["record"]["slug"]))
        return {"updated": True, "version": pending["version"], "revision": self.revision(db)}

    def offer_knowledge_update(self, chat_id, turn, reference, summary, source_date, excerpt):
        """Prepare one existing decision revision, never authorization or a knowledge write."""
        with self.chat.lock, self.chat.connect() as db:
            self.scope(db, chat_id)
            if self.chat.busy != {"chat": chat_id, "turn": turn} or self.chat.cancel_event.is_set():
                raise ChatError("這個回合已不能準備知識更新。")
            question = db.execute("SELECT question,sources FROM turns WHERE id=? AND chat=?",
                                  (turn, chat_id)).fetchone()
            if (not question or json.loads(question["sources"]) or not isinstance(excerpt, str)
                    or not 12 <= len(excerpt.strip()) <= 680 or excerpt.strip() not in question["question"]
                    or PRIVATE.search(excerpt) or SENSITIVE_TEXT.search(excerpt)):
                raise ChatError("找不到當輪可用的非敏感來源摘錄。")
            rows = self.rows(db)
            old = self.eligible(db, rows).get(reference)
            if not old or old["kind"] != "decision":
                raise ChatError("找不到唯一且有效的既有正式裁決。")
            before = {key: old[key] for key in NOTE_FIELDS}
            record = valid_record(before | {"summary": summary, "date": source_date})
            if record["date"] < before["date"]:
                raise ChatError("來源日期早於現行裁決；請先核對。")
            if record == before:
                raise ChatError("準備內容與現行裁決相同。")
            if len(rows) >= 768:
                raise ChatError("專案知識版本已達上限。")
            self.knowledge_draft = dict(id=str(uuid4()), chat=chat_id, turn=turn, reference=reference,
                                        before=before, record=record, version=old["version"] + 1,
                                        revision=self.revision(db), excerpt=excerpt.strip(),
                                        until=monotonic() + 600)

    def current_knowledge_draft(self, db, chat_id):
        self.scope(db, chat_id)
        draft = self.knowledge_draft
        if (not draft or draft["chat"] != chat_id or self.chat.busy or draft["until"] <= monotonic()
                or draft["revision"] != self.revision(db)):
            return None
        latest = db.execute("""SELECT t.id,t.status,COALESCE(d.state,'complete') AS delivery
                               FROM turns t LEFT JOIN turn_delivery d ON d.turn=t.id
                               WHERE t.chat=? ORDER BY t.rowid DESC LIMIT 1""", (chat_id,)).fetchone()
        if not latest or latest["id"] != draft["turn"] or latest["status"] != "complete" or latest["delivery"] != "complete":
            return None
        return {key: draft[key] for key in ("id", "turn", "reference", "before", "record", "version", "excerpt")}

    def resolve_guided(self, db, action, body):
        fields = {"chat", "proposal"} | ({"decision_attested"} if action == "guided-apply" else set())
        if set(body) != fields or any(not isinstance(body[k], str) for k in ("chat", "proposal")):
            raise ChatError("知識裁決格式不正確。")
        draft = self.current_knowledge_draft(db, body["chat"])
        if not draft or draft["id"] != body["proposal"]:
            raise ChatError("這份知識草稿已失效；沒有寫入。")
        if action == "guided-dismiss":
            self.knowledge_draft = None
            return {"cancelled": True}
        if body["decision_attested"] is not True:
            raise ChatError("請核對正式來源及將保存的完整摘要。")
        if self.pending and self.pending["until"] > monotonic():
            raise ChatError("請先完成或取消另一個已開啟的知識預覽。")
        self.preview(db, {"action": "upsert", "record": draft["record"], "decision_attested": True})
        pending, self.pending = self.pending, None
        result = self.commit_preview(db, pending)
        self.knowledge_draft = None
        return result

    def preview(self, db, body):
        action = body.get("action")
        rows = self.rows(db)
        replaces = ""
        if action=="upsert" and set(body) in ({"action","record","decision_attested"},
                                               {"action","record","decision_attested","replaces"}):
            record = valid_record(body["record"])
            if record["kind"]=="decision" and body["decision_attested"] is not True:
                raise ChatError("請確認此摘要對應已取得的正式裁決。")
        elif action in ("withdraw","expire") and set(body)=={"action","slug"}:
            if not isinstance(body["slug"],str):
                raise ChatError("請選擇既有知識。")
            old = self.latest(rows).get(body["slug"])
            if not old:
                raise ChatError("請選擇既有知識。")
            record = {key:old[key] for key in NOTE_FIELDS}
            record["visibility"] = "withdrawn" if action=="withdraw" else "expired"
        else:
            raise ChatError("知識更新格式不正確。")
        latest = self.latest(rows)
        old = latest.get(record["slug"])
        retired, _ = self.authority(db, latest)
        replaces = body.get("replaces","")
        if not isinstance(replaces,str) or (replaces and (
                not ID.fullmatch(replaces) or replaces == record["slug"] or replaces in retired or
                replaces not in latest or latest[replaces]["kind"]!="decision" or
                record["kind"]!="decision" or record["visibility"]!="shared" or
                record["slug"] in retired)):
            raise ChatError("取代必須明確選擇另一筆尚未被取代的正式裁決。")
        if action=="upsert" and record["slug"] in retired and record["visibility"]=="shared":
            raise ChatError("此裁決已被正式取代；不能以編輯方式重新啟用。")
        # A previously retired ancestor can never be made a successor, so edges cannot cycle.
        if old and old["source"] == MEMORY_SOURCE:
            raise ChatError("對話記憶請由聊天提出變更並確認。")
        if old and old["kind"] != record["kind"]:
            raise ChatError("資料性質須維持原類型，正式裁決請另建並明確確認。")
        same = not replaces and old and all(old[key]==record[key] for key in NOTE_FIELDS)
        if len(rows)>=768 and not same:
            raise ChatError("專案知識版本已達上限。")
        approval = str(uuid4())
        version = (old["version"] if old else 0) + (0 if same else 1)
        self.pending = {"approval":approval,"record":record,"version":version,
                        "unchanged":bool(same),"revision":self.revision(db),"until":monotonic()+300,
                        "replaces":replaces}
        result = {k:self.pending[k] for k in ("approval","record","version","unchanged")}
        if replaces:
            result["replaces"] = {k:latest[replaces][k] for k in ("slug","title","version")}
        return result


    def offer_memory(self, chat_id, turn, action, kind, title, summary, reference):
        with self.chat.lock, self.chat.connect() as db:
            self.scope(db, chat_id)
            if self.chat.busy != {"chat": chat_id, "turn": turn} or self.chat.cancel_event.is_set():
                raise ChatError("此回合不能建立記憶預覽。")
            rows = self.rows(db)
            if len(rows) >= 768:
                raise ChatError("專案知識與記憶版本已達上限。")
            current = None
            if action != "create":
                match = REFERENCE.fullmatch(reference)
                current = self.latest(rows).get(match[1]) if match else None
                if (not current or current["source"] != MEMORY_SOURCE or current["visibility"] != "shared"
                        or str(current["version"]) != match[2]):
                    raise ChatError("找不到目前仍可用的記憶版本。")
            if action == "withdraw":
                record = {key: current[key] for key in NOTE_FIELDS}
                record["visibility"] = "withdrawn"
            else:
                record = valid_record(dict(
                    slug=current["slug"] if current else f"memory-{uuid4().hex}",
                    kind=kind, source=MEMORY_SOURCE, date=date.today().isoformat(),
                    title=title, scope="使用者確認的工作記憶", summary=summary, visibility="shared",
                ), memory=True)
            refs = self.evidence(db, turn)
            if current:
                refs.update(self.evidence(db, f"[K:{current['slug']}@{current['version']}]"))
                refs.pop(f"[K:{current['slug']}@{current['version']}]", None)
            if action != "withdraw" and not self.evidence_valid(db, refs):
                raise ChatError("工作引用已失效，請先核對仍有效的來源。")
            self.memory_pending = {"refs": refs, "chat": chat_id, "turn": turn, "action": action, "record": record,
                                   "version": current["version"] + 1 if current else 1,
                                   "revision": self.revision(db), "approval": str(uuid4()),
                                   "until": monotonic() + 300}

    def eligible_memory_draft(self, db, chat_id):
        self.scope(db, chat_id)
        pending = self.memory_pending
        if (not pending or pending["chat"] != chat_id
                or pending["revision"] != self.revision(db) or self.chat.busy):
            return None
        latest = db.execute("SELECT id,status FROM turns WHERE chat=? ORDER BY rowid DESC LIMIT 1",
                            (chat_id,)).fetchone()
        if not latest or latest["id"] != pending["turn"] or latest["status"] != "complete":
            return None
        return pending

    def work_guidance(self, db, chat_id, turns):
        """Explain current review relationships without changing any grant."""
        owner, workspace = self.scope(db, chat_id)
        pending = self.eligible_memory_draft(db, chat_id)
        document_steps = {"READY", "AWAITING_SAVE", "EXPIRED", "PREVIEW_FAILED"}
        docs = [turn["id"] for turn in turns if
                (job := turn.get("daily_work")) and job.get("generated") and job["step"] in document_steps]
        confirmed = {row["provenance"].split(":", 1)[1] for row in db.execute(
            """SELECT provenance FROM project_knowledge WHERE owner=? AND workspace=?
               AND provenance LIKE 'conversation_confirmed:%'""", (owner, workspace))}
        metadata = {"memory_confirmed": [t["id"] for t in turns if t["id"] in confirmed],
                    "markdown_invalid": []}
        if not docs:
            return metadata
        available = self.eligible(db, self.rows(db))
        if pending and pending["action"] in {"update", "withdraw"}:
            prior = f"[K:{pending['record']['slug']}@{pending['version'] - 1}]"
        else:
            prior = None
        for ident in docs:
            refs = self.evidence(db, ident)
            if not self.evidence_valid(db, refs, available):
                metadata["markdown_invalid"].append(ident)
            elif (prior and ident == pending["turn"] and prior in refs and (
                    pending["action"] == "withdraw" or self.evidence_valid(db, pending["refs"], available))):
                # Saving the document does not grant the memory change, and a user
                # may change memory without saving. Only the old output becomes stale.
                metadata["export_before_memory"] = ident
        return metadata

    def memory_refresh_needed(self, db, chat_id):
        pending = self.eligible_memory_draft(db, chat_id)
        return pending["turn"] if pending and pending["until"] <= monotonic() else None

    def memory_preview(self, db, chat_id):
        pending = self.eligible_memory_draft(db, chat_id)
        if not pending or pending["until"] <= monotonic():
            return None
        record = pending["record"]
        return dict(turn=pending["turn"], action=pending["action"], approval=pending["approval"],
                    version=pending["version"], kind=MEMORY_KINDS[record["kind"]],
                    title=record["title"], summary=record["summary"])

    def confirm_memory(self, body):
        if body.get("action") == "refresh" and set(body) == {"chat","action","turn"}:
            with self.chat.lock, self.chat.connect() as db:
                pending = self.eligible_memory_draft(db, body["chat"])
                if (not pending or type(body["turn"]) is not str or body["turn"] != pending["turn"]
                        or pending["until"] > monotonic()
                        or (pending["action"] != "withdraw" and not self.evidence_valid(db, pending["refs"]))):
                    raise ChatError("原記憶草稿已不可重新核對，沒有保存或傳送。")
                # Local preview only. An expired token is never valid again.
                pending.update(approval=str(uuid4()), until=monotonic()+300)
                return {"refreshed":True}
        if not isinstance(body.get("chat"), str) or not isinstance(body.get("approval"), str):
            raise ChatError("記憶確認格式不正確。")
        with self.chat.lock, self.chat.connect() as db:
            current = self.memory_preview(db, body["chat"])
            if not current or body["approval"] != current["approval"]:
                raise ChatError("此記憶預覽已失效，請重新提出。")
            if body.get("action") == "cancel" and set(body) == {"chat", "approval", "action"}:
                self.memory_pending = None
                return {"cancelled": True}
            editing = current["action"] != "withdraw"
            fields = {"chat", "approval", "action"} | ({"title", "summary"} if editing else set())
            if body.get("action") != "apply" or set(body) != fields:
                raise ChatError("記憶確認格式不正確。")
            pending = self.memory_pending
            record = pending["record"]
            if editing:
                record = valid_record(record | {"title": body["title"], "summary": body["summary"]},
                                      memory=True)
            if editing and not self.evidence_valid(db, pending["refs"]):
                raise ChatError("工作引用已失效，請重新核對。")
            self.append(db, record, pending["version"], f"conversation_confirmed:{pending['turn']}")
            if editing:
                self.bind_evidence(db, f"[K:{record['slug']}@{pending['version']}]", pending["refs"])
            # Keep the original capture conversation usable at v1. A revision
            # request can contain the old wording even without a tool return,
            # so automatic replay of that conversation must use the old epoch.
            history_revision = self.revision(db) if editing and pending["action"] == "create" else pending["revision"]
            db.execute("""INSERT OR IGNORE INTO project_knowledge_turns
                          SELECT id,? FROM turns WHERE chat=?""", (history_revision, pending["chat"]))
            self.memory_pending = None
            return {"updated": True, "version": pending["version"], "action": pending["action"]}
