#!/bin/bash

# Script di pulizia per lo Scaffolding Gestionale
echo "🧹 Avvio pulizia profonda dei container..."

# Spegne i container e rimuove volumi e orfani
docker compose down -v --remove-orphans

# Rimuove le immagini buildate localmente per questo progetto
echo "🗑️ Rimozozione immagini del progetto..."
docker rmi $(docker images "new_scaffolding*" -q) 2>/dev/null || true

# Pulisce la cache di build (opzionale, ma utile per liberare spazio)
# echo "🧼 Pulizia build cache..."
# docker builder prune -f --filter "until=24h"

echo "✅ Pulizia completata. Per ripartire da zero: make up-build"
