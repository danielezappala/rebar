#!/bin/bash

# Carica i colori
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Inizializzazione Scaffolding Gestionale...${NC}"

# 1. Controllo e assegnazione porte dinamiche
python3 scripts/check_ports.py

# 2. Avvio container
echo -e "${BLUE}🐳 Avvio dei servizi Docker...${NC}"
docker compose up -d --build

# 3. Recupero porte dal file .env
BACKEND_PORT=$(grep BACKEND_PORT .env | cut -d '=' -f2)
FRONTEND_PORT=$(grep FRONTEND_PORT .env | cut -d '=' -f2)

# 4. Messaggio finale con URL
echo -e "\n${GREEN}===============================================${NC}"
echo -e "${GREEN}✨ Applicazione pronta! ✨${NC}"
echo -e "${GREEN}===============================================${NC}"
echo -e "💻 Frontend:    ${BLUE}http://localhost:${FRONTEND_PORT}${NC}"
echo -e "🔌 Backend API: ${BLUE}http://localhost:${BACKEND_PORT}${NC}"
echo -e "📖 Swagger UI:  ${BLUE}http://localhost:${BACKEND_PORT}/api/v1/docs${NC}"
echo -e "🌸 Flower:      ${BLUE}http://localhost:5555${NC}"
echo -e "${GREEN}===============================================${NC}\n"
