#!/usr/bin/env python3
"""
Setup guidato per Scaffolding Gestionale.
Crea il file .env partendo da .env.example, con prompt interattivi.
"""

import os
import secrets
import subprocess
import sys

# ─── ANSI colors ──────────────────────────────────────────────────────────────

RESET  = "\033[0m"
BOLD   = "\033[1m"
DIM    = "\033[2m"
GREEN  = "\033[32m"
YELLOW = "\033[33m"
CYAN   = "\033[36m"
RED    = "\033[31m"
BLUE   = "\033[34m"

def _c(color: str, text: str) -> str:
    return f"{color}{text}{RESET}"

# ─── Helpers ──────────────────────────────────────────────────────────────────

def _header(title: str) -> None:
    width = 56
    print()
    print(_c(CYAN, "┌" + "─" * width + "┐"))
    print(_c(CYAN, "│") + _c(BOLD, f"  {title:<{width - 2}}") + _c(CYAN, "│"))
    print(_c(CYAN, "└" + "─" * width + "┘"))

def _info(text: str) -> None:
    print(_c(DIM, f"  {text}"))

def _ok(text: str) -> None:
    print(_c(GREEN, f"  ✅ {text}"))

def _warn(text: str) -> None:
    print(_c(YELLOW, f"  ⚠️  {text}"))

def _prompt(label: str, default: str = "", required: bool = False, secret: bool = False) -> str:
    hint = f" [{_c(DIM, default)}]" if default else ""
    req  = _c(RED, " *") if required else ""
    print()
    while True:
        raw = input(f"  {_c(BOLD, label)}{req}{hint}: ").strip()
        value = raw or default
        if required and not value:
            print(_c(RED, "  Campo obbligatorio. Riprova."))
            continue
        return value

def _prompt_choice(label: str, choices: list[str], default: str) -> str:
    opts = "/".join(c if c != default else _c(BOLD, c) for c in choices)
    print()
    while True:
        raw = input(f"  {_c(BOLD, label)} ({opts}): ").strip().lower() or default
        if raw in choices:
            return raw
        print(_c(RED, f"  Scelta non valida. Usa: {', '.join(choices)}"))

def _set_env(lines: list[str], key: str, value: str) -> list[str]:
    """Sostituisce la riga KEY=... in lines; se non esiste la aggiunge."""
    prefix = f"{key}="
    replaced = False
    result = []
    for line in lines:
        if line.startswith(prefix) or line.startswith(f"# {prefix}"):
            result.append(f"{key}={value}")
            replaced = True
        else:
            result.append(line)
    if not replaced:
        result.append(f"{key}={value}")
    return result

def _run(cmd: str) -> bool:
    print(_c(DIM, f"  $ {cmd}"))
    ret = subprocess.call(cmd, shell=True)
    return ret == 0

# ─── Main ─────────────────────────────────────────────────────────────────────

def main() -> None:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    env_example = os.path.join(root, ".env.example")
    env_file    = os.path.join(root, ".env")

    # Banner
    print()
    print(_c(BOLD + CYAN, "╔" + "═" * 54 + "╗"))
    print(_c(BOLD + CYAN, "║") + _c(BOLD, "    Scaffolding Gestionale — Setup iniziale         ") + _c(BOLD + CYAN, "║"))
    print(_c(BOLD + CYAN, "╚" + "═" * 54 + "╝"))
    print()
    print("  Questo script crea il file " + _c(BOLD, ".env") + " e configura il progetto.")
    print(_c(DIM, "  Premi INVIO per accettare il valore predefinito."))

    # Check .env esistente
    if os.path.exists(env_file):
        print()
        _warn(f"Il file .env esiste già.")
        overwrite = input(_c(BOLD, "  Sovrascrivere? (s/n) [n]: ")).strip().lower()
        if overwrite != "s":
            print(_c(YELLOW, "\n  Setup annullato. Il file .env non è stato modificato."))
            sys.exit(0)

    # Carica template
    if not os.path.exists(env_example):
        print(_c(RED, "\n  Errore: .env.example non trovato."))
        sys.exit(1)

    with open(env_example) as f:
        lines = f.read().splitlines()

    # ── Google OAuth ───────────────────────────────────────────────────────────
    _header("Google OAuth")
    _info("Il login usa Google OAuth. Serve un Client ID da Google Cloud.")
    _info("")
    _info("Se non hai ancora un progetto Google Cloud, segui questi passi:")
    _info("")
    _info("  1. Vai su  https://console.cloud.google.com/")
    _info("     Crea un nuovo progetto (menu in alto → 'Nuovo progetto').")
    _info("")
    _info("  2. Configura la schermata di consenso OAuth:")
    _info("     Menu → API e servizi → Schermata consenso OAuth")
    _info("     https://console.cloud.google.com/apis/credentials/consent")
    _info("     → Scegli 'Esterno' per account Google personali,")
    _info("       'Interno' per account Google Workspace aziendali.")
    _info("     → Compila nome app, email supporto → Salva.")
    _info("")
    _info("  3. Crea le credenziali OAuth:")
    _info("     Menu → API e servizi → Credenziali")
    _info("     https://console.cloud.google.com/apis/credentials")
    _info("     → 'Crea credenziali' → 'ID client OAuth 2.0'")
    _info("     → Tipo: 'Applicazione web'")
    _info("     → Aggiungi in 'Origini JavaScript autorizzate':")

    # Leggi la porta frontend dal .env esistente o usa il default
    frontend_port = "5173"
    if os.path.exists(env_file):
        with open(env_file) as _f:
            for _line in _f:
                if _line.startswith("FRONTEND_PORT="):
                    frontend_port = _line.split("=", 1)[1].strip()
    _info(f"        http://localhost:{frontend_port}")
    _info("     → Clicca 'Crea' e copia il Client ID.")
    _info("")
    _info("  ℹ️  Il Client ID ha la forma:  1234567890-abc...xyz.apps.googleusercontent.com")

    google_client_id = _prompt("Google Client ID", required=True)
    lines = _set_env(lines, "GOOGLE_CLIENT_ID", google_client_id)
    lines = _set_env(lines, "VITE_GOOGLE_CLIENT_ID", google_client_id)  # Vite prefix for frontend

    # ── Sicurezza ──────────────────────────────────────────────────────────────
    _header("Sicurezza")
    secret_key = secrets.token_hex(32)
    lines = _set_env(lines, "SESSION_SECRET_KEY", secret_key)
    _ok("SESSION_SECRET_KEY generata automaticamente.")

    # ── Amministratore iniziale ────────────────────────────────────────────────
    _header("Amministratore iniziale")
    _info("Credenziali del superuser creato con `make seed`.")

    superuser_email = _prompt("Email superuser", default="admin@example.com", required=True)
    superuser_name  = _prompt("Nome superuser",  default="Administrator")
    lines = _set_env(lines, "INITIAL_SUPERUSER_EMAIL", superuser_email)
    lines = _set_env(lines, "INITIAL_SUPERUSER_NAME",  superuser_name)

    # ── Ambiente ───────────────────────────────────────────────────────────────
    _header("Ambiente")
    environment = _prompt_choice("Ambiente", ["development", "staging", "production"], "development")
    lines = _set_env(lines, "ENVIRONMENT", environment)

    # ── Email / SMTP (opzionale) ───────────────────────────────────────────────
    _header("Email / SMTP  (opzionale — Mailhog è già configurato per dev)")
    _info("Lascia vuoto per usare Mailhog in locale (--profile debug).")

    configure_smtp = input(f"\n  {_c(BOLD, 'Configurare un server SMTP reale?')} (s/n) [n]: ").strip().lower()
    if configure_smtp == "s":
        smtp_host     = _prompt("SMTP Host",    default="smtp.example.com", required=True)
        smtp_port     = _prompt("SMTP Port",    default="587")
        smtp_from     = _prompt("SMTP From",    default=f"noreply@{smtp_host.split('.')[-2]}.{smtp_host.split('.')[-1]}" if '.' in smtp_host else "noreply@example.com")
        smtp_user     = _prompt("SMTP User",    default="")
        smtp_password = _prompt("SMTP Password", default="", secret=True)
        smtp_tls      = _prompt_choice("TLS", ["True", "False"], "True")
        lines = _set_env(lines, "EMAILS_ENABLED", "True")
        lines = _set_env(lines, "SMTP_HOST",      smtp_host)
        lines = _set_env(lines, "SMTP_PORT",      smtp_port)
        lines = _set_env(lines, "SMTP_FROM",      smtp_from)
        lines = _set_env(lines, "SMTP_TLS",       smtp_tls)
        if smtp_user:
            lines = _set_env(lines, "SMTP_USER",     smtp_user)
        if smtp_password:
            lines = _set_env(lines, "SMTP_PASSWORD", smtp_password)
    else:
        _info("Mailhog mantenuto come default (porta 1025).")

    # ── Scrivi .env ────────────────────────────────────────────────────────────
    print()
    with open(env_file, "w") as f:
        f.write("\n".join(lines) + "\n")
    _ok(f".env creato in {env_file}")

    # ── Avvio progetto ─────────────────────────────────────────────────────────
    _header("Avvio progetto")
    print()
    launch = input(f"  {_c(BOLD, 'Vuoi avviare il progetto adesso?')} (s/n) [s]: ").strip().lower()
    if launch in ("", "s"):
        print()
        print(_c(BOLD, "  Avvio build e stack Docker..."))
        if not _run("make up-build"):
            _warn("make up-build ha restituito un errore. Controlla i log con: make logs")
            sys.exit(1)

        print()
        print(_c(BOLD, "  Applicazione migrazioni..."))
        if not _run("make migrate"):
            _warn("make migrate ha restituito un errore.")
            sys.exit(1)

        print()
        print(_c(BOLD, "  Seed permessi, ruoli e superuser..."))
        if not _run("make seed"):
            _warn("make seed ha restituito un errore.")
            sys.exit(1)

        # Leggi le porte dal .env appena scritto
        backend_port  = "8000"
        frontend_port = "5173"
        with open(env_file) as f:
            for line in f:
                if line.startswith("BACKEND_PORT="):
                    backend_port = line.split("=", 1)[1].strip()
                elif line.startswith("FRONTEND_PORT="):
                    frontend_port = line.split("=", 1)[1].strip()

        print()
        print(_c(BOLD + GREEN, "  ✅ Progetto avviato!"))
        print()
        print(f"  {_c(BOLD, 'Frontend:')}  http://localhost:{frontend_port}")
        print(f"  {_c(BOLD, 'API docs:')} http://localhost:{backend_port}/api/v1/docs")
        print(f"  {_c(BOLD, 'Mailhog:')}  http://localhost:8025  (avvia con: docker compose --profile debug up -d)")
        print()
        print(_c(DIM, f"  Superuser: {superuser_email}"))
        print(_c(DIM, f"  Per i log: make logs"))
    else:
        print()
        print("  Quando sei pronto:")
        print(_c(DIM, "    make up-build && make migrate && make seed"))

    print()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print(_c(YELLOW, "\n\n  Setup interrotto."))
        sys.exit(0)
