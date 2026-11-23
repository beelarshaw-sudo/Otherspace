#!/bin/bash
# OTHERSPACE chat-service keep-alive wrapper
cd /home/z/my-project/mini-services/chat-service
export DATABASE_URL="file:/home/z/my-project/db/custom.db"
while true; do
  echo "[wrapper] starting chat-service..."
  bun run index.ts 2>&1
  echo "[wrapper] chat-service exited with code $?, restarting in 2s..."
  sleep 2
done
