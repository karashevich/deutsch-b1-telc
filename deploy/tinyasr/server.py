"""Private, single-request-at-a-time feedback transcription service."""
import ctypes as ct
import io
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

import av
import numpy as np

lib = ct.CDLL("/opt/libtinyasr.so")


def bind(name, result, *args):
    fn = getattr(lib, "tinyasr_" + name)
    fn.restype = result
    fn.argtypes = args
    return fn


ptr, string, size, uint = ct.c_void_p, ct.c_char_p, ct.c_size_t, ct.c_uint32
load = bind("load_file", ptr, string, string, string, size)
threads = bind("set_threads", None, ptr, uint)
new_file = bind("file_new", ptr, ptr, string, uint, string, size)
push = bind("file_push", None, ptr, ptr, size)
finish = bind("file_finish", None, ptr)
next_piece = bind("file_next", string, ptr)
release = bind("file_free", None, ptr)


def model(name):
    error = ct.create_string_buffer(512)
    handle = load(f"/opt/models/{name}.tzf".encode(), b"/opt/models/silero_vad.onnx",
                  error, len(error))
    if not handle:
        raise RuntimeError(error.value)
    threads(handle, 2)
    return handle


shared = model("en-ru-uk")
models = {"en": shared, "ru": shared, "uk": shared, "de": model("fr-de")}


def transcribe(audio, language):
    pcm = np.ascontiguousarray(audio, dtype=np.float32)
    error = ct.create_string_buffer(512)
    session = new_file(models[language], language.encode(), 0, error, len(error))
    if not session:
        raise RuntimeError(error.value)
    parts = []

    def drain():
        while chunk := next_piece(session):
            parts.extend(piece["text"].strip() for piece in json.loads(chunk))

    try:
        push(session, pcm.ctypes.data, pcm.size)
        drain()
        finish(session)
        drain()
        return " ".join(parts).strip()
    finally:
        release(session)


def decode(body, container_format):
    samples = []
    total = 0
    resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
    with av.open(io.BytesIO(body), format=container_format,
                 options={"protocol_whitelist": "pipe"}) as container:
        if container.streams.video or len(container.streams.audio) != 1:
            raise ValueError()
        for frame in container.decode(audio=0):
            frame.pts = None
            for mono in resampler.resample(frame):
                total += mono.samples
                if total > 16000 * 32:
                    raise ValueError()
                samples.append(mono.to_ndarray().ravel())
    return np.concatenate(samples)


class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def log_message(self, *args):
        pass

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if self.path not in ("/uk", "/ru", "/de", "/en") or not 0 < length <= 2_000_000:
                raise ValueError()
            fmt = {"audio/webm": "matroska", "audio/mp4": "mov",
                   "audio/ogg": "ogg"}[self.headers.get_content_type()]
            audio = decode(self.rfile.read(length), fmt)
        except Exception:
            self.send_error(400)
            return
        try:
            result = json.dumps({"text": transcribe(audio, self.path[1:])}).encode()
        except Exception:
            self.send_error(500)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(result)))
        self.end_headers()
        self.wfile.write(result)


HTTPServer((os.getenv("BIND", "127.0.0.1"), 8000), Handler).serve_forever()
