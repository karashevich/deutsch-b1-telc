# Publishing TelcB1

“The site” and production mean https://b1exam.de/ only. Do not publish to
ChatGPT Sites or change its configuration unless the user explicitly names it.

For a release, run `node --run check`, `node --test` and
`node build-sites.mjs --node-assets`. Keep unrelated edits, generated output
and secrets out of the release. Commit and push to `origin/main` without
force-pushing. Verify the remote revision. The b1exam.de host automatically
checks GitHub every two minutes. Verify that https://b1exam.de/build.json
matches the manifest built from the pushed Git archive and check the live page.
Report GitHub and deployment separately if either fails.

The release number in the footer identifies the user-facing release. Advance
it and refresh the localized release notes for each new feature release.
The internal build identifier changes automatically on every deployed Git revision.
Keep commit hashes and build identifiers out of the visible interface.
Follow any explicit override for the current task.
