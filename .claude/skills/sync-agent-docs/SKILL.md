# sync-agent-docs

Sincronizza `CLAUDE.md` (fonte canonica) in `AGENTS.md` e `GEMINI.md`.

Esegui ogni volta che CLAUDE.md viene modificato — in sviluppo dello scaffolding e nei progetti derivati.

## Quando invocare
- Dopo aver modificato `CLAUDE.md`
- Quando l'utente dice "sincronizza le linee guida agenti" o "aggiorna AGENTS.md / GEMINI.md"
- Trigger: `/sync-agent-docs`

## Passi

1. Leggi il contenuto corrente di `CLAUDE.md` dalla root del progetto.

2. Scrivi lo stesso contenuto in `AGENTS.md` (sovrascrivendo).

3. Scrivi lo stesso contenuto in `GEMINI.md` (sovrascrivendo).

4. Conferma all'utente con un messaggio sintetico tipo:
   > `AGENTS.md` e `GEMINI.md` sincronizzati con `CLAUDE.md` (N righe).
