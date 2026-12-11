"""HTTP fixture for the Notes window's public asset and private API boundary."""

from contextlib import contextmanager
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from threading import Event, Thread
from urllib.parse import parse_qs, urlsplit


MOUNT = "/apps/notes"
NOW = datetime(2026, 12, 3, 12, tzinfo=timezone.utc)
STAMP = int(NOW.timestamp() * 1000)
LONG_TITLE = "QuarterlyRoadmap" * 20
LONG_BODY = "UnbrokenToken" * 60


class Board:
    def __init__(self):
        self.folders = {1: "Notes", 2: "Work"}
        self.notes = {
            1: self.note(1, 1, "Grocery list\nCoffee and oranges", days=1, pinned=True),
            2: self.note(2, 2, "Project brief\nDesign and coffee"),
            3: self.note(3, 1, LONG_TITLE + "\n" + LONG_BODY, days=4),
            4: self.note(4, 2, "Archived coffee\nDesign", deleted=STAMP),
        }
        self.refuse_saves = False
        self.refuse_load = False
        self.held_text = None
        self.release_save = Event()

    def use_approved_layout(self):
        self.folders = {1: "Work", 2: "Personal", 3: "Home"}
        rows = [
            (1, "09:12", 0, "Launch demo notes\nThe first demo is about making a note in seconds. "
             "Keep the example simple enough to follow from the back of the room.\n\n"
             "Start with a blank note. Write a couple of lines, then pin the note and switch folders. "
             "Return to All Notes to check that it is still at the top.\n\n"
             "Bring the tablet stand and a spare USB-C cable."),
            (1, "08:40", 0, "Studio access\nThe side entrance opens at eight."),
            (2, "08:18", 0, "Saturday market\nOats, figs and a small bunch of flowers."),
            (2, "11:00", 1, "Reading list\nStart with The Art of Noticing."),
            (3, "10:00", 1, "Table measurements\nThe opening is 112 cm across."),
            (3, "14:00", 2, "Gift ideas\nThe blue ceramic bowl from the craft market."),
        ]
        self.notes = {}
        for number, (folder, time, days, text) in enumerate(rows, 1):
            hour, minute = map(int, time.split(":"))
            note = self.note(number, folder, text, pinned=number == 1)
            note["edited"] = int(NOW.replace(hour=hour, minute=minute).timestamp() * 1000) - days * 86_400_000
            self.notes[number] = note
        self.notes[7] = self.note(7, 1, "Archived note", deleted=STAMP)

    @staticmethod
    def note(note_id, folder, text, *, days=0, pinned=False, deleted=None):
        return dict(id=note_id, folder=folder, text=text, pinned=pinned,
                    edited=STAMP - days * 86_400_000, deleted=deleted)

    @staticmethod
    def row(note):
        lines = [line.strip() for line in note["text"].splitlines() if line.strip()]
        row = {key: value for key, value in note.items() if key != "text"}
        row.update(title=lines[0][:120], preview=(lines + ["No additional text"])[1])
        return row

    def reply(self, method, url, data):
        path = url.path.removeprefix(f"{MOUNT}/api/").split("/")
        if path == ["board"] and method == "GET":
            if self.refuse_load:
                return 503, {"error": "Notes couldn't be reached."}
            return 200, {
                "folders": [{"id": key, "name": name} for key, name in self.folders.items()],
                "notes": [self.row(note) for note in self.notes.values() if note["text"].strip()],
            }
        if path == ["search"] and method == "GET":
            words = parse_qs(url.query).get("q", [""])[0].lower().split()
            return 200, {"ids": [n["id"] for n in self.notes.values() if n["deleted"] is None
                                 and all(w in n["text"].lower() for w in words)]}
        if path == ["folders"] and method == "POST":
            name = data["name"].strip()
            if name.lower() in {n.lower() for n in self.folders.values()}:
                return 400, {"error": f"There is already a folder called “{name}”."}
            folder_id = max(self.folders) + 1
            self.folders[folder_id] = name
            return 201, {"id": folder_id, "name": name}
        if path == ["notes"] and method == "POST":
            note_id = max(self.notes, default=0) + 1
            self.notes[note_id] = self.note(note_id, data["folder"] or 1, "")
            return 201, self.notes[note_id]
        if path[0] != "notes" or len(path) < 2:
            return 404, {"error": f"Unexpected fixture request: {method} {url.path}"}
        note_id = int(path[1])
        note = self.notes.get(note_id)
        if method == "DELETE" and len(path) == 2:
            self.notes.pop(note_id, None)
            return 204, None
        if note is None:
            return 404, {"error": "This note no longer exists."}
        if method == "GET" and len(path) == 2:
            return 200, note
        if method == "PUT" and len(path) == 2:
            if data["text"] == self.held_text and not self.release_save.wait(timeout=10):
                return 503, {"error": "Timed out waiting for the test to release a save."}
            if self.refuse_saves:
                return 503, {"error": "Save refused by the fixture."}
            note.update(text=data["text"])
            return 200, note
        if method == "POST":
            match path[2:]:
                case ["pin"]:
                    note.update(pinned=data["pinned"])
                case ["move"]:
                    note.update(folder=data["folder"])
                case ["trash"]:
                    note.update(deleted=STAMP, pinned=False)
                case ["recover"]:
                    note.update(deleted=None)
                case _:
                    return 404, {"error": f"Unexpected fixture request: {method} {url.path}"}
            return 200, note
        return 404, {"error": f"Unexpected fixture request: {method} {url.path}"}


@contextmanager
def serve(public_dir, board):
    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            return super().translate_path(path.removeprefix(MOUNT))

        def log_message(self, *_):
            pass

        def dispatch(self):
            url = urlsplit(self.path)
            if self.command == "GET" and not url.path.startswith(f"{MOUNT}/api/"):
                if url.path == MOUNT:
                    # The node serves the alias directly without a redirect.
                    self.path = f"{MOUNT}/index.html"
                return super().do_GET()
            size = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(size)) if size else {}
            status, value = board.reply(self.command, url, payload)
            body = json.dumps(value).encode("utf-8") if status != 204 else b""
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_GET = do_POST = do_PUT = do_DELETE = dispatch

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=public_dir)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}{MOUNT}/"
        finally:
            server.shutdown()
            thread.join()
