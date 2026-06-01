#!/usr/bin/env python3
"""
Setup guidato per lo Scaffolding Gestionale.
1. Personalizza il progetto (nome, slug) — una volta sola.
2. Crea il file .env con i valori di configurazione.
"""

import json
import os
import re
import secrets
import subprocess
import sys

RESET  = "\033[0m"
BOLD   = "\033[1m"
DIM    = "\033[2m"
GREEN  = "\033[32m"
YELLOW = "\033[33m"
CYAN   = "\033[36m"
RED    = "\033[31m"

def _c(color: str, text: str) -> str:
    return f"{color}{text}{RESET}"

def _header(title: str) -> None:
    width = 56
    print()
    print(_c(CYAN, "┌" + "─" * width + "┐"))
    print(_c(CYAN, "│") + _c(BOLD, f"  {title:<{width - 2}}") + _c(CYAN, "│"))
    print(_c(CYAN, "└" + "─" * width + "┘"))

def _info(text: str) -> None:  print(_c(DIM,    f"  {text}"))
def _ok(text: str)   -> None:  print(_c(GREEN,  f"  ✅ {text}"))
def _warn(text: str) -> None:  print(_c(YELLOW, f"  ⚠️  {text}"))

def _prompt(label: str, default: str = "", required: bool = False) -> str:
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
    return subprocess.call(cmd, shell=True) == 0

def _replace_in_file(path: str, replacements: list[tuple[str, str]]) -> bool:
    """Applica una lista di (pattern, replacement) a un file. Ritorna True se il file è stato modificato."""
    if not os.path.exists(path):
        return False
    with open(path) as f:
        content = f.read()
    original = content
    for pattern, replacement in replacements:
        content = re.sub(pattern, replacement, content)
    if content != original:
        with open(path, "w") as f:
            f.write(content)
        return True
    return False

def _replace_in_json(path: str, key_replacements: dict[str, str]) -> bool:
    """Sostituisce valori specifici in un file JSON mantenendo la struttura."""
    if not os.path.exists(path):
        return False
    with open(path) as f:
        data = json.load(f)
    changed = False
    for key, value in key_replacements.items():
        if key in data and data[key] != value:
            data[key] = value
            changed = True
    if changed:
        with open(path, "w") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
    return changed

# ─── Personalizzazione progetto ───────────────────────────────────────────────

def _slugify(name: str) -> str:
    slug = name.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug).strip("-")
    return slug

def _personalize_project(root: str, name: str, slug: str) -> None:
    """Sostituisce tutti i riferimenti hardcoded al nome/slug dello scaffolding."""
    _header("Personalizzazione progetto")

    files_changed = []

    # backend/pyproject.toml
    changed = _replace_in_file(
        os.path.join(root, "backend/pyproject.toml"),
        [
            (r'name = "scaffolding-backend"', f'name = "{slug}-backend"'),
            (r'description = "Backend per Scaffolding Gestionale"', f'description = "Backend per {name}"'),
        ],
    )
    if changed: files_changed.append("backend/pyproject.toml")

    # backend/app/core/config.py
    changed = _replace_in_file(
        os.path.join(root, "backend/app/core/config.py"),
        [
            (r'PROJECT_NAME: str = "Scaffolding Gestionale"', f'PROJECT_NAME: str = "{name}"'),
            (r'SMTP_FROM: str = "noreply@scaffolding\.local"', f'SMTP_FROM: str = "noreply@{slug}.local"'),
        ],
    )
    if changed: files_changed.append("backend/app/core/config.py")

    # backend/app/main.py
    changed = _replace_in_file(
        os.path.join(root, "backend/app/main.py"),
        [(r'"Scaffolding API is running"', f'"{name} API is running"')],
    )
    if changed: files_changed.append("backend/app/main.py")

    # backend/app/api/v1/auth.py
    changed = _replace_in_file(
        os.path.join(root, "backend/app/api/v1/auth.py"),
        [(r"Reimposta la tua password — Scaffolding", f"Reimposta la tua password — {name}")],
    )
    if changed: files_changed.append("backend/app/api/v1/auth.py")

    # backend/app/services/email.py
    changed = _replace_in_file(
        os.path.join(root, "backend/app/services/email.py"),
        [
            (r"Test email — Scaffolding", f"Test email — {name}"),
            (r"dallo Scaffolding Gestionale", f"da {name}"),
            (r"dallo Scaffolding\b", f"da {name}"),
        ],
    )
    if changed: files_changed.append("backend/app/services/email.py")

    # backend/app/tasks/email_tasks.py
    changed = _replace_in_file(
        os.path.join(root, "backend/app/tasks/email_tasks.py"),
        [(r"Benvenuto in Scaffolding,", f"Benvenuto in {name},")],
    )
    if changed: files_changed.append("backend/app/tasks/email_tasks.py")

    # frontend/index.html
    changed = _replace_in_file(
        os.path.join(root, "frontend/index.html"),
        [(r"<title>.*?</title>", f"<title>{name}</title>")],
    )
    if changed: files_changed.append("frontend/index.html")

    # frontend/package.json
    changed = _replace_in_file(
        os.path.join(root, "frontend/package.json"),
        [(r'"name": "temp-frontend"', f'"name": "{slug}-frontend"')],
    )
    if changed: files_changed.append("frontend/package.json")

    # frontend/src/locales/it/translation.json
    changed = _replace_in_json(
        os.path.join(root, "frontend/src/locales/it/translation.json"),
        {
            "app.name": name,
            "login.title": f"Accedi a {name}",
        },
    )
    if changed: files_changed.append("frontend/src/locales/it/translation.json")

    # frontend/src/locales/en/translation.json
    changed = _replace_in_json(
        os.path.join(root, "frontend/src/locales/en/translation.json"),
        {
            "app.name": name,
            "login.title": f"Sign in to {name}",
        },
    )
    if changed: files_changed.append("frontend/src/locales/en/translation.json")

    # README.md — aggiorna solo il titolo H1
    changed = _replace_in_file(
        os.path.join(root, "README.md"),
        [(r"^# Scaffolding Gestionale", f"# {name}")],
    )
    if changed: files_changed.append("README.md")

    # Scrivi marker per non ripetere la personalizzazione
    marker = os.path.join(root, ".personalized")
    with open(marker, "w") as f:
        f.write(f"name={name}\nslug={slug}\n")

    if files_changed:
        for f in files_changed:
            _ok(f)
        print()
        _ok(f'Progetto personalizzato come "{name}" (slug: {slug})')
    else:
        _info("Nessuna modifica necessaria — progetto già personalizzato.")

# ─── Main ─────────────────────────────────────────────────────────────────────

def main() -> None:
    root     = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    env_example = os.path.join(root, ".env.example")
    env_file    = os.path.join(root, ".env")
    marker      = os.path.join(root, ".personalized")

    # Leggi nome/slug correnti dal marker se esiste
    current_name = "Scaffolding Gestionale"
    current_slug = "scaffolding"
    if os.path.exists(marker):
        with open(marker) as f:
            for line in f:
                if line.startswith("name="):
                    current_name = line.split("=", 1)[1].strip()
                elif line.startswith("slug="):
                    current_slug = line.split("=", 1)[1].strip()

    # Banner
    print()
    print(_c(BOLD + CYAN, "╔" + "═" * 54 + "╗"))
    print(_c(BOLD + CYAN, "║") + _c(BOLD, f"  {current_name:<52}") + _c(BOLD + CYAN, "║"))
    print(_c(BOLD + CYAN, "╚" + "═" * 54 + "╝"))
    print()
    print("  Questo script configura il progetto e crea il file " + _c(BOLD, ".env") + ".")
    print(_c(DIM, "  Premi INVIO per accettare il valore predefinito."))

    # ── Personalizzazione (solo se non già fatto) ──────────────────────────────
    if not os.path.exists(marker):
        _header("Identità del progetto")
        _info("Questi valori sostituiranno 'Scaffolding Gestionale' in tutto il codice.")
        _info("Potrai cambiarli in seguito rieseguendo questo script.")

        project_name = _prompt("Nome del progetto", default="Scaffolding Gestionale", required=True)
        suggested_slug = _slugify(project_name)
        project_slug = _prompt("Slug (identificatore URL-safe)", default=suggested_slug, required=True)

        _personalize_project(root, project_name, project_slug)
    else:
        _info(f"Progetto già personalizzato: {current_name} ({current_slug})")
        rePersonalize = input(f"\n  {_c(BOLD, 'Vuoi cambiare nome/slug?')} (s/n) [n]: ").strip().lower()
        if rePersonalize == "s":
            project_name = _prompt("Nuovo nome", default=current_name, required=True)
            project_slug = _prompt("Nuovo slug", default=_slugify(project_name), required=True)
            # Rimuovi marker così _personalize può riscrivere da capo
            os.remove(marker)
            _personalize_project(root, project_name, project_slug)

    # ── .env ──────────────────────────────────────────────────────────────────
    if os.path.exists(env_file):
        print()
        _warn("Il file .env esiste già.")
        overwrite = input(_c(BOLD, "  Sovrascrivere? (s/n) [n]: ")).strip().lower()
        if overwrite != "s":
            print(_c(YELLOW, "\n  .env non modificato."))
            sys.exit(0)

    if not os.path.exists(env_example):
        print(_c(RED, "\n  Errore: .env.example non trovato."))
        sys.exit(1)

    with open(env_example) as f:
        lines = f.read().splitlines()

    # ── OIDC ──────────────────────────────────────────────────────────────────
    _header("Autenticazione OIDC")
    _info("Il login usa OpenID Connect — funziona con Google, Auth0, Keycloak, Entra ID, ecc.")
    _info("")
    _info("Nel pannello del tuo provider crea un'app 'Web Application' e imposta")
    _info("come Callback/Redirect URL:")

    backend_port = "8000"
    if os.path.exists(env_file):
        with open(env_file) as _f:
            for _line in _f:
                if _line.startswith("BACKEND_PORT="):
                    backend_port = _line.split("=", 1)[1].strip()
    redirect_uri = f"http://localhost:{backend_port}/api/v1/auth/oidc/callback"
    _info(f"  {redirect_uri}")

    oidc_issuer        = _prompt("OIDC Issuer URL",    default="https://accounts.google.com", required=True)
    oidc_client_id     = _prompt("OIDC Client ID",     required=True)
    oidc_client_secret = _prompt("OIDC Client Secret", default="")
    lines = _set_env(lines, "OIDC_ISSUER",        oidc_issuer)
    lines = _set_env(lines, "OIDC_CLIENT_ID",     oidc_client_id)
    lines = _set_env(lines, "OIDC_CLIENT_SECRET", oidc_client_secret)
    lines = _set_env(lines, "OIDC_REDIRECT_URI",  redirect_uri)

    # ── Sicurezza ─────────────────────────────────────────────────────────────
    _header("Sicurezza")
    secret_key = secrets.token_hex(32)
    lines = _set_env(lines, "SESSION_SECRET_KEY", secret_key)
    _ok("SESSION_SECRET_KEY generata automaticamente.")

    # ── Superuser ─────────────────────────────────────────────────────────────
    _header("Amministratore iniziale")
    superuser_email = _prompt("Email superuser", default="admin@example.com", required=True)
    superuser_name  = _prompt("Nome superuser",  default="Administrator")
    lines = _set_env(lines, "INITIAL_SUPERUSER_EMAIL", superuser_email)
    lines = _set_env(lines, "INITIAL_SUPERUSER_NAME",  superuser_name)

    # ── Ambiente ──────────────────────────────────────────────────────────────
    _header("Ambiente")
    environment = _prompt_choice("Ambiente", ["development", "staging", "production"], "development")
    lines = _set_env(lines, "ENVIRONMENT", environment)

    # ── SMTP (opzionale) ──────────────────────────────────────────────────────
    _header("Email / SMTP  (opzionale — Mailhog è già configurato per dev)")
    configure_smtp = input(f"\n  {_c(BOLD, 'Configurare un server SMTP reale?')} (s/n) [n]: ").strip().lower()
    if configure_smtp == "s":
        smtp_host     = _prompt("SMTP Host",    default="smtp.example.com", required=True)
        smtp_port     = _prompt("SMTP Port",    default="587")
        smtp_from     = _prompt("SMTP From",    default=f"noreply@{smtp_host.split('.')[-2]}.{smtp_host.split('.')[-1]}" if "." in smtp_host else "noreply@example.com")
        smtp_user     = _prompt("SMTP User",    default="")
        smtp_password = _prompt("SMTP Password", default="")
        smtp_tls      = _prompt_choice("TLS", ["True", "False"], "True")
        lines = _set_env(lines, "EMAILS_ENABLED", "True")
        lines = _set_env(lines, "SMTP_HOST",      smtp_host)
        lines = _set_env(lines, "SMTP_PORT",      smtp_port)
        lines = _set_env(lines, "SMTP_FROM",      smtp_from)
        lines = _set_env(lines, "SMTP_TLS",       smtp_tls)
        if smtp_user:     lines = _set_env(lines, "SMTP_USER",     smtp_user)
        if smtp_password: lines = _set_env(lines, "SMTP_PASSWORD", smtp_password)
    else:
        _info("Mailhog mantenuto come default (porta 1025).")

    # ── Scrivi .env ───────────────────────────────────────────────────────────
    print()
    with open(env_file, "w") as f:
        f.write("\n".join(lines) + "\n")
    _ok(f".env creato in {env_file}")

    # ── Avvio ─────────────────────────────────────────────────────────────────
    _header("Avvio progetto")
    print()
    launch = input(f"  {_c(BOLD, 'Vuoi avviare il progetto adesso?')} (s/n) [s]: ").strip().lower()
    if launch in ("", "s"):
        print()
        if not _run("make up-build"):
            _warn("make up-build ha restituito un errore. Controlla i log con: make logs")
            sys.exit(1)
        if not _run("make migrate"):
            _warn("make migrate ha restituito un errore.")
            sys.exit(1)
        if not _run("make seed"):
            _warn("make seed ha restituito un errore.")
            sys.exit(1)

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
        print(f"  {_c(BOLD, 'Mailhog:')}  http://localhost:8025")
        print()
        print(_c(DIM, f"  Superuser: {superuser_email}"))
        print(_c(DIM,  "  Per i log: make logs"))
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
