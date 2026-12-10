# Publishing TelcB1

When the user asks to push changes to GitHub, also deploy the same pushed revision to the existing [TelcB1 production site](https://deutsch-b1-telc.sergeykarashevich.chatgpt.site/) in the same task. This also applies when Git reports that the requested revision is already up to date.

Use the Sites publishing workflow and the existing Site project `appgprj_6b19309f5dec81919c6a038e7d7b42e7`. Open its source checkout, sync the tracked files from the GitHub revision into it, and preserve the Site hosting manifest, audience, and runtime secrets. Run `node --run check` and `node --run build:sites` in the Site checkout, then publish the Worker build to the existing site.

Confirm that the deployment succeeded and verify the live result when possible. Report the GitHub and deployment results separately if either step fails. Follow any explicit override from the user for the current push.
