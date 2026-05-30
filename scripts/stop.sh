#!/bin/bash

# Script di spegnimento per lo Scaffolding Gestionale
echo "🛑 Spegnimento dei servizi in corso..."

# Spegne i container ma mantiene i volumi (per non perdere i dati)
docker compose down

echo "✅ Servizi fermati correttamente."
