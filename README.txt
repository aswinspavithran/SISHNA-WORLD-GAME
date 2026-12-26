SISHNA-WORLD-GAME - fix for the stuck "Preparing your magical palace..." screen
================================================================================

WHY THE SITE IS BROKEN
----------------------
index.html ends with:
    <script type="module" src="/scripts/bundle.js"></script>
but scripts/bundle.js does not exist anywhere in the repo (scripts/ only
contains Python asset generators). The browser therefore loads nothing, and the
game stays on the loading screen forever. That is the error you saw in the
console (404 / module load failure).

On top of that, src/main.ts and src/audioManager.ts import
"@pillowfort/web-kit/platform" and "@pillowfort/web-kit/audio" - a package that
is not published to npm - so no build tool could compile the game as-is.

THE FIX (5 small files, everything else is automatic)
-----------------------------------------------------
1. build.mjs                      -> paste at repo root as "build.mjs"
2. package.json                   -> paste at repo root as "package.json"
3. webkitAudio.ts                 -> create folder src/shims/, paste as
                                     "src/shims/webkitAudio.ts"
4. webkitPlatform.ts              -> paste as "src/shims/webkitPlatform.ts"
5. build-bundle.yml               -> create folder .github/workflows/, paste as
                                     ".github/workflows/build-bundle.yml"

Commit these 5 files to the main branch (GitHub web editor works fine).

WHAT HAPPENS NEXT (automatic)
-----------------------------
* The GitHub Action ".github/workflows/build-bundle.yml" runs on that push,
  installs esbuild, runs "node build.mjs", and commits the compiled
  scripts/bundle.js (about 3.7 MB) back to main. Check it under the "Actions"
  tab (workflow name: "Build browser bundle").
* Vercel then redeploys automatically and the site loads.
* After that, every future push that changes src/** or build.mjs rebuilds the
  bundle automatically. You never build anything by hand.

The three.js imports stay on the CDN through the import map already present in
index.html, so nothing else changes.

TO VERIFY
---------
* https://sishna-world-game.vercel.app/ should show the lockscreen with the
  keypad (player code 84725 / developer code 80497 - recovered locally from
  src/auth.ts for testing).
* DevTools Console should stay clean (a single harmless three.js warning about
  KHR_parallel_shader_compile is normal on some GPUs).

SECURITY
--------
A GitHub personal access token (ghp_...) was posted in this chat. Treat it as
compromised: revoke it at https://github.com/settings/tokens. Do not paste new
tokens into chats; use the plugin authorization instead.
