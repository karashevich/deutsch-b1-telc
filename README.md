# Deutsch B1 · telc practice

A local trainer for the telc Deutsch B1 exam. Read for detail, fill gaps in German texts, write email replies, or practise a conversation with a voice partner. The interface and explanations are available in English, German, Russian, and Ukrainian. The exercises are in German.

This independent practice project has no affiliation with an exam provider or textbook publisher.

The [standalone letter guide](brief-training/letter-guide.html) compares seven writing tasks and shows how to adapt a sample reply. Download the HTML file and open it in a browser to expand the answers.

## Run locally

Install Node.js 22.9 or later. No dependencies need to be installed.

```sh
git clone https://github.com/karashevich/deutsch-b1-telc.git
cd deutsch-b1-telc
node --run dev
```

Open [the trainer on localhost](http://127.0.0.1:4173).

## Exam structure and trainer coverage

The tree shows the standard **Zertifikat Deutsch / telc Deutsch B1** exam. Each task is marked **Available** or **Missing** in this trainer. [Official exam structure](https://shop.telc.net/media/catalog/product/file/2/0/20201225_5061-b00-010301_web.pdf#page=7)

```text
telc Deutsch B1
├── Written exam · about 150 min, no break
│   ├── Reading (Lesen) + Language Elements (Sprachbausteine) · 90 min shared
│   │   ├── Reading
│   │   │   ├── Part 1 · Match headings to short texts (5 items)           [Available]
│   │   │   ├── Part 2 · Read for detail (5 multiple-choice items)        [Available]
│   │   │   └── Part 3 · Match situations to advertisements (10 items)      [Available]
│   │   └── Language Elements
│   │       ├── Part 1 · Choose the correct grammar forms (10 gaps)         [Available]
│   │       └── Part 2 · Fill gaps from a shared word bank (10 gaps)       [Available]
│   ├── Listening (Hören) · about 30 min
│   │   ├── Part 1 · Listen for the main idea (5 true/false items)          [10 exams]
│   │   ├── Part 2 · Listen for details (10 true/false items)               [10 exams]
│   │   └── Part 3 · Listen for specific information (5 true/false items)   [10 exams]
│   └── Writing (Schreiben) · 30 min
│       └── Reply to an email and address four points                     [Available]
└── Oral exam · 20 min preparation + about 15 min speaking in pairs
    └── Speaking (Sprechen)
        ├── Part 1 · Get to know each other (about 3 min)                  [Available]
        ├── Part 2 · Discuss a topic (about 6 min)                         [Available]
        └── Part 3 · Plan something together (about 6 min)                [Available]
```

In the written exam, you move from Reading and Language Elements to Listening, then to Writing. In the official mock exam, you hear the recordings once in Listening Part 1 and twice in Parts 2 and 3. In the oral exam, candidates prepare individually, then normally speak in pairs with two licensed telc examiners. To pass, you need at least **135 of 225 points** in the written exam and **45 of 75 points** in the oral exam. [Written exam procedure](https://shop.telc.net/media/catalog/product/file/2/0/20201225_5061-b00-010301_web.pdf#page=31) · [Listening instructions](https://shop.telc.net/media/catalog/product/file/2/0/20201225_5061-b00-010301_web.pdf#page=16) · [Oral exam procedure](https://shop.telc.net/media/catalog/product/file/2/0/20201225_5061-b00-010301_web.pdf#page=32) · [Scoring](https://shop.telc.net/media/catalog/product/file/2/0/20201225_5061-b00-010301_web.pdf#page=41)

Open **Exam** to choose one of six timed mock written exams. Each includes 60 questions and an email. Results show the points lost, the correct answers in context and the reasons behind them. In listening you can replay each part and check the wording against a transcript excerpt. Signed-in users can request an estimated writing score with corrections by paragraph and feedback on all four prompts. Attempts are kept separately in the current browser tab until reset or closed.

### Official telc resources

- Exam overview, timings, and the free mock exam download with audio. [telc Deutsch B1 exam page](https://www.telc.net/en/language-examinations/certificate-exams/german/certificate-german-telc-german-b1/)
- Complete sample paper, answer key, exam instructions, and assessment criteria. [telc Deutsch B1 Mock Examination 1 (PDF)](https://shop.telc.net/media/catalog/product/file/2/0/20201225_5061-b00-010301_web.pdf)
- Registration, exam centres, and general exam-day questions. [telc exam FAQ](https://www.telc.net/en/language-examinations/language-examinations-support-faq/)

## What you can practise

| Section | Exercises |
| --- | --- |
| Reading, Part 1 | Match five texts to headings in each of 10 exercises. |
| Reading, Part 2 | Read 25 texts and answer five questions per text. The feedback highlights the passage that supports each answer. |
| Reading, Part 3 | Match ten situations to advertisements in each of 10 exercises. |
| Language Elements, Part 1 | Choose one of three options per gap in each of 20 texts. |
| Language Elements, Part 2 | Work through 35 gap-fill texts. Choose from a shared word bank and check the explanation for each gap. |
| Writing | Reply to 10 emails. Each task gives you four points to cover and a sample reply with a breakdown. |
| Speaking | Practise one get-to-know-you task, 15 discussion topics with A/B cards, and 25 planning scenarios. Sample dialogues and useful phrases are available in guest mode. |

Open Reading and Language Elements to switch among all five parts. The five suggested times add up to the shared 90-minute exam block. Quick practice in Reading Part 2 lets you work through individual questions. Full practice gives you a complete set to check at once. The Review tab collects missed reading and gap-fill questions so you can try them again. Progress and drafts are stored in the browser for the site's address.

On the hosted trainer, sign in with Google to use the voice partner. Progress for each signed-in profile is stored in the current browser.

## Connect a personal OpenRouter key

Sign in, open **Settings → OpenRouter** and select **Connect OpenRouter**. The [OAuth PKCE flow](https://openrouter.ai/docs/guides/overview/auth/oauth) opens a separate window. Confirm the new key’s spending limit there (default suggestion $1). This does not purchase credits. Alternatively, paste an existing [personal key](https://openrouter.ai/settings/keys) and select **Verify and connect**. Manage or revoke issued keys in OpenRouter. Disconnecting locally does not revoke them. This works on both the hosted trainer and the local server. The server verifies the key with OpenRouter before use. The key stays in this tab’s memory until disconnect, reload or sign-out. The browser sends it through the trainer server with each AI request. Use HTTPS when hosting the trainer.

Speech recognition, dialogue, spoken replies, server translations and writing reviews try the shared key on free models first. When OpenRouter returns a rate or credit limit (429 or 402), the same request retries with the connected personal key. Without a shared key the trainer uses the personal key directly. They use the free models listed below. Paid fallback requires a separate opt-in in Settings. Disconnect to use only the shared key. A failed personal request never retries with the site key.

The [free allowance](https://openrouter.ai/collections/free-models) of 50 calls per day covers up to 16 three-call exchanges without other usage or retries. For a fully paid example, 15 seconds of [transcription](https://openrouter.ai/fish-audio/transcribe-1-pro) at $0.0001/s, 1,500 input and 150 output [tokens](https://openrouter.ai/openai/gpt-4.1-mini) at $0.40 and $1.60 per million respectively, and 150 UTF-8 bytes of [synthesis](https://openrouter.ai/fish-audio/s2.1-pro) at $15 per million total $0.00459 per exchange. Prices can change. The trainer charges no fee.

Expand **Feedback on your German** under your turn to see the model’s comments on the transcript when available. Feedback is separate from the spoken reply and does not assess pronunciation.

## Set up a shared voice partner key locally

1. Sign in to OpenRouter and create one API key. Creating a key is free. The default models work without buying credits, subject to the free usage limits. [Create an API key](https://openrouter.ai/settings/keys) · [Free usage limits](https://openrouter.ai/collections/free-models/)
2. In the repository root, next to `package.json`, create a file named `.env`. If it does not exist yet, you can copy the blank template with `cp .env.example .env`. Paste your key after the equals sign.

   ```dotenv
   OPENROUTER_API_KEY=
   ```

3. Start or restart the server with `node --run dev`. Open **Speaking**, log in with a local profile name, and allow microphone access. Choose a task, record your turn in German, and send it to your partner. You can replay the reply or hide its transcript to practise listening.

The server reads the key from `.env` and uses it for all three stages. Git ignores `.env`. Keep your key there and share the blank `.env.example` when someone else needs to set up the project.

| Stage | OpenRouter model |
| --- | --- |
| Transcribe your German speech | [`fish-audio/transcribe-2-pro:free`](https://openrouter.ai/fish-audio/transcribe-2-pro:free) |
| Write the partner's reply | [`openrouter/free`](https://openrouter.ai/openrouter/free), which selects an available free text model |
| Speak the reply in the selected voice (Amelie or Markus) | [`fish-audio/s3-pro:free`](https://openrouter.ai/fish-audio/s3-pro:free) |

The shared key is restricted to free models in the trainer. The legacy server settings `OPENROUTER_ALLOW_PAID` and `OPENROUTER_CHAT_MODEL` no longer override this. For personal keys, disabling **Free models only** allows paid fallback when the personal free model is unavailable, times out or hits a usage limit. Only the affected stage is retried.

The paid fallback uses [Fish Audio Transcribe 1 Pro](https://openrouter.ai/fish-audio/transcribe-1-pro) for transcription, [GPT-4.1 Mini](https://openrouter.ai/openai/gpt-4.1-mini) for the partner's reply, and [Fish Audio S2.1 Pro](https://openrouter.ai/fish-audio/s2.1-pro) for speech.

Audio and conversation turns go to OpenRouter for processing. The trainer keeps them for the current conversation. If a stage fails, **Try again** retries that stage using the current turn. Keep the exercise open to reuse your recording.

Local profiles use a name and a server session. Anyone who knows a profile name can open it in the same browser. After signing out, restarting the server, or going 12 hours without a voice request, log in again.

## Edit the materials

The exercise text, answers, sample dialogues, and explanations are in JSON under `data/`. Edit those files directly. Keep each exercise's `id` stable so saved progress still points to the right task.

| Material | Path |
| --- | --- |
| Reading | [`data/reading/reading-part-2.json`](data/reading/reading-part-2.json) |
| Language Elements | [Part 1](data/language-elements/language-elements-part-1.json), [Part 2](data/language-elements/language-elements-part-2.json) |
| Writing | [`data/writing/writing.json`](data/writing/writing.json) |
| Speaking | [`data/speaking/`](data/speaking/), with one JSON file per part |

The [`voice/`](voice/) folder holds the browser code for recording and playback and the server code for transcription, replies, and speech synthesis. Interface translations live in [`i18n.mjs`](i18n.mjs).

## Build or export

Run `node --run check` to check the JavaScript syntax and `node --run build` to write the static site to `dist/`. Static hosting supports the exercises and sample dialogues. The local Node.js server and the ChatGPT Sites Worker also support live voice practice.

### Firebase sign-in

[Firebase web configuration](firebase-config.mjs) identifies the app in the browser. The app ID and Firebase API key are public identifiers. The Worker validates each Google sign-in token with Firebase before forwarding a request. Keep service account credentials and the shared OpenRouter key out of client code and Git.

For this sign-in flow, allow the Identity Toolkit API and Token Service API. Check other clients before removing any other APIs from a shared key. Use separate credentials for unrelated Google services. See [Firebase API key restrictions](https://firebase.google.com/docs/projects/api-keys).

### Deployment

For ChatGPT Sites, run `node --run build:sites` to build the Worker at `dist/server/index.js`. For a shared key, configure `OPENROUTER_API_KEY` as a Sites runtime secret. The Worker verifies Firebase sign-in before it sends voice requests to OpenRouter.

To export the committed source for Lovable, create an archive with `git archive --format=zip -o telc-b1-lovable.zip HEAD` and upload it through the code import flow. [Lovable code import](https://docs.lovable.dev/features/projects/import-project) · [Lovable GitHub integration](https://docs.lovable.dev/integrations/github)

### Listening audio

The ten original German listening exams are in [data/listening](data/listening/). Each exam has three bundled recordings with prompts, reading pauses and repetitions. The station, telephone and café scenes use effects mixed into the audio. The player runs without a speech service or a login.

The Sites Worker build needs FFmpeg with libopus to make compact copies of practice tracks 1–4. The six mock exams use their original audio files.

To render updated audio, set `OPENROUTER_API_KEY` in the environment or local `.env` and run `python3 scripts/build-listening-audio.py exam-2` with the desired exam ID. The renderer uses the Amelie and Markus voices already configured for Speaking. It requires Node.js and FFmpeg with the Opus encoder `libopus`. Use `--part 3` to replace only the third recording. Set `OPENROUTER_LISTENING_MODEL` to select another compatible Fish Audio model when needed.

The café background uses Stephan's field recording [Restaurant ambience](https://commons.wikimedia.org/wiki/File:Restaurant_ambience.ogg), released into the public domain. The local copy is mono Opus for mixing.

Radio announcements use excerpts of [Bright Side Street by WSOS](https://wsos.app/music/bright-side-street), dedicated to the public domain under CC0. The music fades under the presenter.

The renderer sends Fish Audio delivery directions as inline tags through OpenRouter. It sets defaults for interviews, café conversations, station and public-address announcements, voice messages, and radio hosts. Set a clip's `delivery` to a preset from the renderer, or add a third field such as `"friendly, slightly surprised"` to one spoken line for a custom direction. Directions are separate from the displayed German transcript.

### b1exam.de

The IP-Projects host polls the public GitHub main branch every two minutes using
`b1exam-update.timer`. The installed copy of `deploy/update.sh` is root-owned
outside the checkout. Changes to the host script, timer and Caddy config require
separate installation. Only fast-forward releases are accepted. Tests run without
network or credentials. A loopback candidate must serve the homepage, reject
unauthenticated reviews and hide .env before replacing the running container.
Inspect `journalctl -u b1exam-update` and `/srv/b1exam/current` for the release.
Revert a faulty change with a new commit on main. Protect write access to main
because production code has access to the shared provider key.

The production adapter uses the Sites Worker with Firebase authentication.
Authorize b1exam.de in Firebase Authentication. Mount the raw OpenRouter key
from /etc/b1exam/openrouter (root-only parent, file root:31081 mode 0440).
Recreate the container after replacing this file. Keep credentials out of Git,
container images and build logs. Use the local development server only on loopback.

### Telegram feedback

The footer opens a guest-friendly form on the local server and the Worker.
Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in the ignored local `.env`
or as Sites runtime secrets. Restart the server after changing them.
The static-only build requires a same-origin backend for `POST /api/feedback`.
Without the two settings the endpoint returns 503 and the form retains the text for retry.

For b1exam.de, install the updated root-owned deploy/update.sh separately.
Store only the two Telegram variables in /etc/b1exam/telegram.env (root, mode 0600)
and recreate the container. Never include these values in a checkout or image.

The bot posts to one configured chat. Reports include the optional
reply address, section, exercise and question when available, interface language
and coarse device/browser names. The report dialog makes a local JPEG preview of the visible
trainer page using the vendored MIT-licensed html2canvas 1.4.1. Checking
the attachment box expands the preview and includes it on submission.
Text inputs, writing drafts and conversation turns are masked. Visible
answers may appear. Browser rendering may differ from the actual screen.
Short reports use a photo caption. Longer reports send a separate photo
reply. Recordings never go to Telegram. Each server process or Worker instance allows three reports per
client address per minute. Instances without a client address share one bucket.

### Self-hosted feedback dictation

[Telegram TinyASR](https://huggingface.co/TelegramMessenger/TinyASR) runs on CPU
only for the feedback form. The image builds the pinned upstream C API and
includes the en-ru-uk and fr-de models plus Silero VAD. No model downloads
or external transcription calls occur at runtime. The interface language
selects the decoder. Voice training uses its own separate pipeline.

Build from a reviewed copy of deploy/tinyasr on the server. Keep port 8000
private. Create the network only if it does not already exist.

```sh
docker build -t b1exam-tinyasr:c2e03f2 deploy/tinyasr
docker network inspect b1exam-speech >/dev/null || docker network create b1exam-speech
docker run -d --name b1exam-tinyasr --network b1exam-speech \
  --restart unless-stopped --read-only --cap-drop ALL --security-opt no-new-privileges \
  --memory 1280m --cpus 2 --pids-limit 128 --tmpfs /tmp:size=32m b1exam-tinyasr:c2e03f2
```

Install the reviewed deploy/update.sh as /usr/local/sbin/b1exam-update
before deploying the new revision. The updater joins the web container to
that network and sets FEEDBACK_STT_URL when the network exists. It skips
unchanged revisions. Verify that GET /api/feedback/transcribe returns
`{"enabled":true}` and test a recording before sending any report.

For local testing publish the container port on loopback only with
`-p 127.0.0.1:8000:8000` and set FEEDBACK_STT_URL in .env to
`http://127.0.0.1:8000`. Without this setting (including on Sites),
the form supports typing and screenshots and hides dictation.

Dictation uses the interface language (ru/uk/de/en). The browser stops after
30 seconds and uploads audio for transcription. The service processes
one clip at a time in memory and rejects oversized clips. The web API
limits recordings to three per client per minute separately from reports.
The user can edit the transcript before submitting.
