FROM rust:1.93-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates
ARG REV=c2e03f26442ab2e4b9e14c3919a85eede2f86d84
WORKDIR /src
RUN git init -q && git remote add origin https://github.com/dkaraush/tinyasr.git && \
    git config remote.origin.promisor true && git config remote.origin.partialclonefilter blob:none && \
    git sparse-checkout set --no-cone '/src/' '/Cargo.toml' '/LICENSE' '/models/en-ru-uk.tzf.gz' '/models/fr-de.tzf.gz' '/models/silero_vad.onnx.gz' && \
    git fetch --depth=1 --filter=blob:none origin "$REV" && git checkout --detach FETCH_HEAD && \
    test "$(git rev-parse HEAD)" = "$REV" && gzip -d models/*.gz
RUN cargo rustc --offline --release --features c-api --lib --crate-type cdylib

FROM python:3.12-slim
ENV BIND=0.0.0.0 PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1
RUN pip install --no-cache-dir --only-binary=:all: av==16.1.0 numpy==2.4.2
COPY --from=build /src/target/release/libtinyasr.so /opt/
COPY --from=build /src/LICENSE /opt/tinyasr-LICENSE
COPY --from=build /src/models /opt/models
COPY server.py /server.py
USER 31082:31082
CMD ["python", "/server.py"]
