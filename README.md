# Cube Club

Learn to solve a 3×3 Rubik’s Cube with interactive beginner and CFOP lessons, a library of 57 OLL and 21 PLL cases, and an in-browser scanner that generates a move guide for your cube.

Use the language menu to choose English, 简体中文, or 日本語. The selected language also appears in the URL so shared links can open in the same language.

## Run locally

From the repository root, run `python3 -m http.server 8722 --bind 127.0.0.1 --directory cube-club/dist` and open [localhost:8722](http://127.0.0.1:8722/). Camera scanning requires browser permission on localhost or HTTPS. You can also open `Cube Club.html` directly for offline lessons and practice.

## Test

Run `node --test cube-club/tests/*.test.mjs` from the repository root with Node.js 22 or later.

## Deploy

Import this repository into Vercel with the repository root selected. `vercel.json` serves the static files in `cube-club/dist` without installing dependencies or running a build.
