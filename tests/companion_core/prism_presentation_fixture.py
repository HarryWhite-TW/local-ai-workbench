"""Isolated Prism UI fixture using product stores and HTTP handlers, without a model.

All writable data is created below the explicitly supplied candidate evidence folder.
No SIWC store, native executor, Explorer action or external service is used.
"""
import json
from pathlib import Path
import sys
from threading import RLock, Thread
import time
from types import SimpleNamespace
from uuid import uuid4

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
from src.companion_core.chat import Conversations, now
from src.companion_core.local_outputs import LocalOutputs, OutputFolder
from src.companion_core.native_collaboration import NativeCollaboration
from src.companion_core.project_knowledge import ProjectKnowledge
from src.companion_core.review import ReviewStore
from src.companion_core.surface import Surface, make_server

directory = Path(sys.argv[1]).resolve()
if not directory.is_relative_to(root / "task-evidence") or directory.exists():
    raise RuntimeError("Supply a new fixture folder inside this candidate's task-evidence")
workspace = directory / "workspace"
workspace.mkdir(parents=True)
(workspace / "README.md").write_text(
    "# Prism synthetic workspace\n\nThis document belongs only to the UI fixture.\n"
    + "\n".join(f"## Section {i}\n\nSynthetic reading paragraph {i}." for i in range(1, 35)),
    encoding="utf-8",
)
auth = SimpleNamespace(lock=RLock(), pending=None,
    vault=SimpleNamespace(data={"active": "prism-fixture"}))
auth.snapshot = lambda: {"active": "prism-fixture", "pending": False,
    "accounts": [{"id": "prism-fixture", "label": "Isolated synthetic account", "signed_in": True}],
    "notice": "Isolated synthetic fixture. No real model or credentials."}
auth.access = lambda _: "synthetic-only"
chat = Conversations(workspace, directory, auth)
chat.models = [{"slug": "synthetic-model", "display_name": "Synthetic UI fixture"}]
chat.models_account = "prism-fixture"
ident, turn = str(uuid4()), str(uuid4())
answer = "# Synthetic saved artifact\n\nThis is an isolated UI regression fixture.\n\n" + "\n".join(
    f"## Evidence {i}\n\nSynthetic reading content {i}." for i in range(1, 38))
with chat.connect() as db:
    db.execute("INSERT INTO chats VALUES (?,?,?,?,?)",
        (ident, chat.workspace, "prism-fixture", "合成產品動線 · 無真人資料", now()))
    db.execute("INSERT INTO turns (id,chat,question,answer,sources,model,created,status) VALUES (?,?,?,?,?,?,?,?)",
        (turn, ident, "合成測試成果", answer, "[]", "synthetic-model", now(), "complete"))

def infer(*_):
    text = "合成串流回答。這是隔離測試，沒有呼叫真實模型。"
    for size in (5, 12, len(text)):
        if chat.cancel_event.wait(0.7):
            break
        chat._latest_partial = (text[:size], "synthetic-response")
        chat._checkpoint(chat._delivery_context["id"], text[:size], "synthetic-response")
    return chat._latest_partial

chat._infer = infer
seed = directory / "empty-knowledge.json"
seed.write_text("[]", encoding="utf-8")
chat.knowledge = ProjectKnowledge(chat, seed)
chat.resources.outputs = LocalOutputs(chat, OutputFolder(directory / "outputs"))
preview = chat.resources.outputs.respond("preview", {"chat": ident, "turn": turn})
saved = chat.resources.outputs.respond("save", {"chat": ident, "token": preview["token"]})
work = NativeCollaboration(chat, directory / "never-run.exe", directory / "execution")
surface = Surface(work, workspace, ReviewStore(directory / "reviews", workspace=str(workspace)))
chat.work, work.surface = work, surface
# Create a declined synthetic offer using the same helper as the existing unit fixture.
# Its status is real fixture state and no work approval is exercised.
chat.busy = {"chat": ident, "turn": turn}
proposal = work.offer(ident, turn, "knowledge-lifecycle", "合成紀錄 · 已拒絕且未執行")
chat.busy = None
work.decline({"id": proposal})
server = make_server(surface, chat, work, prism_worlds=True)
thread = Thread(target=server.serve_forever)
thread.start()
print(json.dumps({"url": f"http://127.0.0.1:{server.server_port}", "chat": ident,
    "turn": turn, "proposal": proposal, "artifact": saved["name"]}), flush=True)
try:
    for line in sys.stdin:
        if json.loads(line).get("action") == "stop":
            break
finally:
    if chat.worker:
        chat.cancel_event.set()
        chat.worker.join()
    server.shutdown()
    thread.join()
    server.server_close()
