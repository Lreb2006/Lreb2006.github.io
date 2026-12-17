#!/bin/sh
set -eu

# Translation is opened by readers. Build the original content only once.
exec pnpm build
