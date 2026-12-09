# Deutsch B1 · telc practice

A local trainer for the telc Deutsch B1 exam. Read for detail, fill gaps in German texts, write email replies, or practise a conversation with a voice partner. The interface and explanations are available in English, German, and Russian. The exercises are in German.

## Run locally

Install Node.js 22.9 or later. No dependencies need to be installed.

```sh
git clone https://github.com/karashevich/deutsch-b1-telc.git
cd deutsch-b1-telc
node --run dev
```

Open [the trainer on localhost](http://127.0.0.1:4173).

## What you can practise

| Section | Exercises |
| --- | --- |
| Reading, Part 2 | Read 25 texts and answer five questions per text. The feedback highlights the passage that supports each answer. |
| Language Elements, Part 2 | Work through 25 gap-fill texts. Choose from a shared word bank and check the explanation for each gap. |
| Writing | Reply to 10 emails. Each task gives you four points to cover and a sample reply with a breakdown. |
| Speaking | Get to know your partner, discuss a topic from two different cards, and agree on a plan together. Sample dialogues and useful phrases are available in guest mode. |

Quick practice lets you work through individual reading questions. Full practice gives you a complete set to check at once. The Review tab collects missed reading and gap-fill questions so you can try them again. Progress and drafts are stored in the browser for the site's address.

## Set up the voice partner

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
| Speak the reply in the Amelie voice | [`fish-audio/s3-pro:free`](https://openrouter.ai/fish-audio/s3-pro:free) |

Set `OPENROUTER_CHAT_MODEL` in `.env` if you want to use a specific text model. The selected model's rates apply. Audio and conversation turns go to OpenRouter for processing. The trainer keeps them for the current conversation. If a stage fails, **Try again** retries that stage using the current turn. Keep the exercise open to reuse your recording.

Local profiles use a name and a server session. Anyone who knows a profile name can open it in the same browser. After signing out, restarting the server, or going 12 hours without a voice request, log in again.

## Edit the materials

The exercise text, answers, sample dialogues, and explanations are in JSON under `data/`. Edit those files directly. Keep each exercise's `id` stable so saved progress still points to the right task.

| Material | Path |
| --- | --- |
| Reading | [`data/reading/reading-part-2.json`](data/reading/reading-part-2.json) |
| Language Elements | [`data/language-elements/language-elements-part-2.json`](data/language-elements/language-elements-part-2.json) |
| Writing | [`data/writing/writing.json`](data/writing/writing.json) |
| Speaking | [`data/speaking/`](data/speaking/), with one JSON file per part |

The [`voice/`](voice/) folder holds the browser code for recording and playback and the server code for transcription, replies, and speech synthesis. Interface translations live in [`i18n.mjs`](i18n.mjs).

## Build or export

Run `node --run check` to check the JavaScript syntax and `node --run build` to write the static site to `dist/`. Static hosting supports the exercises and sample dialogues. Live voice practice requires the local Node.js server.

To export the committed source for Lovable, create an archive with `git archive --format=zip -o telc-b1-lovable.zip HEAD` and upload it through the code import flow. [Lovable code import](https://docs.lovable.dev/features/projects/import-project) · [Lovable GitHub integration](https://docs.lovable.dev/integrations/github)

[Official telc Deutsch B1 exam format and mock exam](https://www.telc.net/en/language-examinations/certificate-exams/german/certificate-german-telc-german-b1/)
