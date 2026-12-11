#!/bin/bash
# Double-click to start Design Guard on macOS. It opens the page in your browser.
# Keep this window open while you use the page; close it to stop.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Design Guard needs Node 20 or later. Install it from https://nodejs.org, then double-click this file again."
  read -r -p "Press Return to close."
  exit 1
fi
node bin/guard.mjs serve --open
read -r -p "Design Guard stopped. Press Return to close."
