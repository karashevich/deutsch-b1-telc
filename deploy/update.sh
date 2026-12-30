#!/bin/bash
# Install as a root-owned file outside the repository. Never execute checkout scripts on the host.
set -euo pipefail
cd /srv/b1exam
exec 9>/run/b1exam-update.lock
flock -n 9 || exit 0
repo() { runuser -u b1fetch -- git -C /srv/b1exam/repo "$@"; }
repo fetch -q --no-tags origin refs/heads/main
rev=$(repo rev-parse --verify 'FETCH_HEAD^{commit}')
[[ $rev =~ ^[0-9a-f]{40}$ ]]
if [[ $(cat current 2>/dev/null || true) == "$rev" ]] && docker inspect -f '{{.State.Running}}' b1exam 2>/dev/null | grep -qx true; then exit 0; fi
if [[ -f current ]]; then repo merge-base --is-ancestor "$(cat current)" "$rev"; fi
release="/srv/b1exam/releases/$rev"
if [[ ! -d $release ]]; then
  stage=$(runuser -u b1fetch -- mktemp -d /srv/b1exam/releases/tmp.XXXXXXXX)
  repo archive "$rev" | runuser -u b1fetch -- tar -xf - -C "$stage"
  mkdir "$stage/dist"
  chmod 755 "$stage"
  mv "$stage" "$release"
fi
image=node@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
opts=(--read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 96
  --memory 640m --cpus 1 --user 31081:31081 --workdir /app
  -v "$release:/app:ro" --tmpfs /app/dist:rw,noexec,nosuid,size=64m,mode=1777)
docker run --rm --network none "${opts[@]}" "$image" sh -ec 'node --run check && node --test --test-reporter=dot'
telegram=()
if [[ -f /etc/b1exam/telegram.env ]]; then telegram=(--env-file /etc/b1exam/telegram.env); fi
speech=()
if docker network inspect b1exam-speech >/dev/null 2>&1; then
  speech=(--network b1exam-speech -e FEEDBACK_STT_URL=http://b1exam-tinyasr:8000)
fi
start_app() {
  docker run -d "${speech[@]}" "${telegram[@]}" --name "$1" -p "127.0.0.1:$2:8080" "${opts[@]}" "$3" \
    --log-opt max-size=5m --log-opt max-file=2 \
    -v /etc/b1exam/openrouter:/run/secrets/openrouter:ro "$image" \
    sh -ec 'node build-sites.mjs --node-assets && exec node deploy/serve.mjs'
}
probe() {
  local url="http://127.0.0.1:$1"
  for i in {1..20}; do
    if curl --max-time 2 -fs -H 'Host: b1exam.de' "$url/" -o /dev/null; then
      [[ $(curl -s -o /dev/null -w '%{http_code}' -H 'Host: b1exam.de' -X POST "$url/api/writing/review") == 401 ]] &&
      [[ $(curl -s -o /dev/null -w '%{http_code}' -H 'Host: b1exam.de' "$url/.env") == 404 ]] && return 0
    fi
    sleep 1
  done
  return 1
}
start_app b1exam-candidate 18474 --rm
trap 'docker stop -t 2 b1exam-candidate >/dev/null 2>&1 || true' EXIT
probe 18474
if docker container inspect b1exam >/dev/null 2>&1; then
  docker stop -t 5 b1exam
  docker rename b1exam "b1exam-old-$$"
fi
if start_app b1exam 18473 --restart=unless-stopped && probe 18473; then
  echo "$rev" > current.new
  mv current.new current
  docker rm "b1exam-old-$$" 2>/dev/null || true
  echo "Deployed $rev"
else
  docker rm -f b1exam || true
  docker rename "b1exam-old-$$" b1exam && docker start b1exam
  exit 1
fi
