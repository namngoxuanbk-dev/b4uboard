#!/bin/sh
set -eu

mkdir -p dist/web
cp index.html dist/
cp web/campus-motion.css web/campus-spectrum-wow.css web/campus-spectrum-wow.js \
  web/campus-spectrum.css web/decision-copy.js web/decision-engine.js \
  web/decision-local-ui.js web/decision.css web/demo-profile.js web/mis-insights.css \
  web/operations-content.js web/operations-local-store.js web/operations-local-ui.js \
  dist/web/
