#!/usr/bin/env sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
export CHAINLOGIC_MODE=demo
exec node dist/main.js
