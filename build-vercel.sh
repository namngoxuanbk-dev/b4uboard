#!/bin/sh
set -eu

mkdir -p dist/web
cp index.html dist/
cp web/campus-motion.css web/campus-spectrum-wow.css web/campus-spectrum-wow.js \
  web/campus-spectrum.css web/decision-copy.js web/decision-engine.js \
  web/ahihi.js web/ahihi.css web/ahihi-logo.png web/decision-local-ui.js web/decision.css web/auth.js web/auth.css web/mis-insights.css web/contrast.css \
  web/operations-content.js web/operations-local-store.js web/operations-local-ui.js \
  dist/web/
node render-auth-config.mjs > dist/web/auth-config.js

node optimize-static-media.mjs
