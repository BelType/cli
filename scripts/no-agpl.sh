#!/bin/sh
# Refuses a release while a production dependency is under the AGPL; scripts/release.sh runs it through the package's prerelease script.
pnpm licenses list --prod --json | grep -q '"AGPL' && { echo "a production dependency is under the AGPL"; exit 1; }
exit 0
