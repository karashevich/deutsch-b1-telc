"""Private, single-request-at-a-time feedback transcription service."""
import io
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

import av
import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8",
                     cpu_threads=2, local_files_only=True)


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
            language = self.path[1:]
            prompt = ("Экзамен по немецкому языку telc B1. Аудирование, чтение, "
                      "задания, ответы, баллы. Как засчитывается ответ?"
                      if language == "ru" else None)
            segments, _ = model.transcribe(
                audio, language=language, initial_prompt=prompt, beam_size=2, temperature=0.0,
                vad_filter=True, condition_on_previous_text=False,
            )
            result = json.dumps({"text": "".join(s.text for s in segments).strip()}).encode()
        except Exception:
            self.send_error(500)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(result)))
        self.end_headers()
        self.wfile.write(result)


HTTPServer((os.getenv("BIND", "127.0.0.1"), 8000), Handler).serve_forever()
