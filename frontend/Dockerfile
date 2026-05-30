FROM node:20-alpine

WORKDIR /app

# Copia i file di dipendenza ed esegui l'installazione.
# In sviluppo il codice applicativo verrà poi montato via volume,
# ma node_modules rimarrà nel container.
COPY package*.json ./
RUN npm install

CMD ["npm", "run", "dev", "--", "--host"]
