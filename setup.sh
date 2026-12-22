#!/bin/sh
# Setup for macOS and Linux. Run: ./setup.sh
cd "$(dirname "$0")" || exit 1
if ! node -e 'process.exit(parseInt(process.versions.node) >= 24 ? 0 : 1)' 2>/dev/null; then
  echo "Node.js 24 or newer is needed. Get it from https://nodejs.org, then run this again."
  exit 1
fi
exec node scripts/setup.mjs
