#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p fixtures
curl -fsSL --retry 2 https://raw.githubusercontent.com/swagger-api/swagger-petstore/5cb909fc7780bc708151bce0014939acba8b212a/src/main/resources/openapi.yaml -o fixtures/openapi.yaml
curl -fsSL --retry 2 https://raw.githubusercontent.com/docsifyjs/docsify/981d3a0b08bc1b03bbebaf547c14df54f9d3164f/docs/quickstart.md -o fixtures/quickstart.md
