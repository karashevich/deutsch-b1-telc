FROM python:3.12-slim
ENV HF_HOME=/opt/models BIND=0.0.0.0 PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir faster-whisper==1.2.1 && \
    python -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')" && \
    chmod -R a+rX /opt/models
ENV HF_HUB_OFFLINE=1
COPY server.py /server.py
USER 31082:31082
CMD ["python", "/server.py"]
