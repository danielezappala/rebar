#!/usr/bin/env python3
"""
Wizard interattivo per configurare il deploy in produzione e/o staging.
Genera .env.production e/o .env.staging con tutti i valori necessari.

Uso:
    python scripts/deploy_setup.py
    python scripts/deploy_setup.py --env production
    python scripts/deploy_setup.py --env staging
"""

import argparse
import os
import secrets
import sys

RESET  = "\033[0m"
BOLD   = "\033[1m"
DIM    = "\033[2m"
GREEN  = "\033[32m"
YELLOW = "\033[33m"
CYAN   = "\033[36m"
RED    = "\033[31m"

def _c(color, text): return f"{color}{text}{RESET}"
def _header(title):
    w = 56
    print()
    print(_c(CYAN, "┌" + "─" * w + "┐"))
    print(_c(CYAN, "│") + _c(BOLD, f"  {title:<{w-2}}") + _c(CYAN, "│"))
    print(_c(CYAN, "└" + "─" * w + "┘"))
def _info(t):  print(_c(DIM,    f"  {t}"))
def _ok(t):    print(_c(GREEN,  f"  ✅ {t}"))
def _warn(t):  print(_c(YELLOW, f"  ⚠️  {t}"))

def _prompt(label, default="", required=False, secret=False):
    hint = f" [{_c(DIM, default)}]" if default else ""
    req  = _c(RED, " *") if required else ""
    print()
    while True:
        raw = input(f"  {_c(BOLD, label)}{req}{hint}: ").strip()
        value = raw or default
        if required and not value:
            print(_c(RED, "  Campo obbligatorio."))
            continue
        return value

def _prompt_choice(label, choices, default):
    opts = "/".join(c if c != default else _c(BOLD, c) for c in choices)
    print()
    while True:
        raw = input(f"  {_c(BOLD, label)} ({opts}): ").strip().lower() or default
        if raw in choices:
            return raw
        print(_c(RED, f"  Usa: {', '.join(choices)}"))

def _set_env(lines, key, value):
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

def _write_env(path, values: dict):
    lines = []
    for key, value in values.items():
        if value is None:
            lines.append(f"# {key}=")
        else:
            lines.append(f"{key}={value}")
    with open(path, "w") as f:
        f.write("\n".join(lines) + "\n")


def collect_traefik(env_label):
    _header(f"Traefik — {env_label}")
    _info("Questi valori dipendono dalla configurazione Traefik sul tuo VPS.")

    domain = _prompt(
        f"Dominio {env_label} (es. app.miodominio.com)",
        required=True,
    )
    traefik_network = _prompt("Nome rete Docker di Traefik", default="traefik-public")
    traefik_certresolver = _prompt("Nome certresolver Let's Encrypt", default="letsencrypt")
    app_slug = _prompt(
        "Slug univoco dell'app (usato nei nomi router Traefik)",
        default="scaffolding",
    )
    _info("")
    _info("Aggiungi questo URI al tuo provider OIDC come Redirect URI:")
    _info(f"  https://{domain}/api/v1/auth/oidc/callback")

    return {
        "domain": domain,
        "traefik_network": traefik_network,
        "traefik_certresolver": traefik_certresolver,
        "app_slug": app_slug,
    }


def collect_db(env_label):
    _header(f"Database — {env_label}")
    db_user     = _prompt("Postgres user",     default="app")
    db_password = _prompt("Postgres password", required=True)
    db_name     = _prompt("Postgres database", default="app")
    return {"user": db_user, "password": db_password, "name": db_name}


def collect_oidc(domain):
    _header("Autenticazione OIDC")
    _info("Funziona con Google, Auth0, Keycloak, Microsoft Entra ID, ecc.")
    oidc_issuer    = _prompt("OIDC Issuer URL", default="https://accounts.google.com", required=True)
    oidc_client_id = _prompt("OIDC Client ID", required=True)
    oidc_client_secret = _prompt("OIDC Client Secret", default="")
    redirect_uri = f"https://{domain}/api/v1/auth/oidc/callback"
    return {
        "issuer": oidc_issuer,
        "client_id": oidc_client_id,
        "client_secret": oidc_client_secret,
        "redirect_uri": redirect_uri,
    }


def collect_smtp():
    _header("Email / SMTP  (opzionale)")
    configure = input(f"\n  {_c(BOLD, 'Configurare SMTP?')} (s/n) [n]: ").strip().lower()
    if configure != "s":
        return None
    host     = _prompt("SMTP Host",     required=True)
    port     = _prompt("SMTP Port",     default="587")
    from_    = _prompt("SMTP From",     default="noreply@example.com")
    user     = _prompt("SMTP User",     default="")
    password = _prompt("SMTP Password", default="")
    tls      = _prompt_choice("TLS", ["True", "False"], "True")
    return {"host": host, "port": port, "from": from_, "user": user, "password": password, "tls": tls}


def collect_sentry():
    _header("Sentry  (opzionale)")
    _info("Crea un progetto su https://sentry.io per ottenere il DSN.")
    dsn = _prompt("Sentry DSN", default="")
    rate = _prompt("Traces sample rate", default="0.1") if dsn else "0.1"
    return {"dsn": dsn or None, "rate": rate}


def build_env(traefik, db, oidc, superuser_email, superuser_name, smtp, sentry, environment):
    domain = traefik["domain"]
    values = {
        "# ─── Traefik ──────────────────────────────────────────────────────────────": None,
        "DOMAIN":                 domain,
        "STAGING_DOMAIN":         domain if environment == "staging" else None,
        "TRAEFIK_NETWORK":        traefik["traefik_network"],
        "TRAEFIK_CERTRESOLVER":   traefik["traefik_certresolver"],
        "APP_SLUG":               traefik["app_slug"],
        "# ─── Database ────────────────────────────────────────────────────────────": None,
        "POSTGRES_USER":     db["user"],
        "POSTGRES_PASSWORD": db["password"],
        "POSTGRES_DB":       db["name"],
        "POSTGRES_SERVER":   "postgres",
        "# ─── Redis ───────────────────────────────────────────────────────────────": None,
        "REDIS_HOST": "redis",
        "REDIS_PORT": "6379",
        "# ─── Authentication ──────────────────────────────────────────────────────": None,
        "OIDC_ISSUER":        oidc["issuer"],
        "OIDC_CLIENT_ID":     oidc["client_id"],
        "OIDC_CLIENT_SECRET": oidc["client_secret"],
        "OIDC_REDIRECT_URI":  oidc["redirect_uri"],
        "# ─── Sicurezza ───────────────────────────────────────────────────────────": None,
        "SESSION_SECRET_KEY": secrets.token_hex(32),
        "# ─── Applicazione ────────────────────────────────────────────────────────": None,
        "APP_VERSION":   "0.1.0",
        "ENVIRONMENT":   environment,
        "FRONTEND_URL":  f"https://{domain}",
        "# ─── Seed ────────────────────────────────────────────────────────────────": None,
        "INITIAL_SUPERUSER_EMAIL": superuser_email,
        "INITIAL_SUPERUSER_NAME":  superuser_name,
    }

    if smtp:
        values.update({
            "# ─── SMTP ────────────────────────────────────────────────────────────────": None,
            "EMAILS_ENABLED": "True",
            "SMTP_HOST":      smtp["host"],
            "SMTP_PORT":      smtp["port"],
            "SMTP_FROM":      smtp["from"],
            "SMTP_TLS":       smtp["tls"],
        })
        if smtp["user"]:     values["SMTP_USER"]     = smtp["user"]
        if smtp["password"]: values["SMTP_PASSWORD"] = smtp["password"]
    else:
        values["EMAILS_ENABLED"] = "False"

    if sentry["dsn"]:
        values.update({
            "# ─── Sentry ──────────────────────────────────────────────────────────────": None,
            "SENTRY_DSN":                sentry["dsn"],
            "SENTRY_TRACES_SAMPLE_RATE": sentry["rate"],
        })

    return values


def _deploy_commands(env_label, compose_file, env_file, app_slug):
    print()
    print(_c(BOLD, f"  Comandi deploy {env_label}:"))
    print()
    print(_c(DIM, "  # Prima volta:"))
    print(f"  docker compose -f {compose_file} --env-file {env_file} up -d --build")
    print(f"  docker compose -f {compose_file} --env-file {env_file} exec backend alembic upgrade head")
    print(f"  docker compose -f {compose_file} --env-file {env_file} exec backend python -m app.scripts.seed")
    print()
    print(_c(DIM, "  # Aggiornamenti successivi:"))
    print(f"  docker compose -f {compose_file} --env-file {env_file} up -d --build --no-deps backend frontend")
    print(f"  docker compose -f {compose_file} --env-file {env_file} exec backend alembic upgrade head")
    print()


def main():
    parser = argparse.ArgumentParser(description="Deploy setup wizard")
    parser.add_argument("--env", choices=["production", "staging", "both"], default=None)
    args = parser.parse_args()

    print()
    print(_c(BOLD + CYAN, "╔" + "═" * 54 + "╗"))
    print(_c(BOLD + CYAN, "║") + _c(BOLD, "    Scaffolding — Deploy Setup                  ") + _c(BOLD + CYAN, "║"))
    print(_c(BOLD + CYAN, "╚" + "═" * 54 + "╝"))
    print()
    print(_c(DIM, "  Configura gli ambienti di deploy (produzione / staging)."))
    print(_c(DIM, "  I file generati (.env.production, .env.staging) vanno"))
    print(_c(DIM, "  copiati sul VPS — non committateli mai in git."))

    if args.env is None:
        env_choice = _prompt_choice(
            "Quale ambiente configurare?",
            ["production", "staging", "both"],
            "production",
        )
    else:
        env_choice = args.env

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    envs_to_configure = (
        ["production", "staging"] if env_choice == "both"
        else [env_choice]
    )

    # Raccogli OIDC e SMTP una volta sola (condivisi tra ambienti)
    first_domain = None
    traefik_configs = {}
    db_configs = {}

    for env in envs_to_configure:
        label = "Produzione" if env == "production" else "Staging"
        traefik_configs[env] = collect_traefik(label)
        if first_domain is None:
            first_domain = traefik_configs[env]["domain"]
        db_configs[env] = collect_db(label)

    oidc = collect_oidc(traefik_configs[envs_to_configure[0]]["domain"])

    _header("Amministratore iniziale")
    superuser_email = _prompt("Email superuser", required=True)
    superuser_name  = _prompt("Nome superuser",  default="Administrator")

    smtp   = collect_smtp()
    sentry = collect_sentry()

    # Scrivi i file
    for env in envs_to_configure:
        label    = "produzione" if env == "production" else "staging"
        env_file = os.path.join(root, f".env.{env}")

        # Per staging usa dominio staging nelle OIDC redirect URI
        env_oidc = dict(oidc)
        env_oidc["redirect_uri"] = f"https://{traefik_configs[env]['domain']}/api/v1/auth/oidc/callback"

        values = build_env(
            traefik_configs[env],
            db_configs[env],
            env_oidc,
            superuser_email,
            superuser_name,
            smtp,
            sentry,
            env,
        )

        if os.path.exists(env_file):
            _warn(f".env.{env} esiste già.")
            overwrite = input(_c(BOLD, f"  Sovrascrivere? (s/n) [n]: ")).strip().lower()
            if overwrite != "s":
                print(_c(YELLOW, f"  Saltato .env.{env}."))
                continue

        _write_env(env_file, values)
        _ok(f".env.{env} creato → {env_file}")

    # Mostra comandi
    _header("Prossimi passi")
    _info("Copia i file .env.* generati sul tuo VPS (non commitarli).")
    _info("")

    if "production" in envs_to_configure:
        _deploy_commands("produzione", "docker-compose.prod.yml", ".env.production", traefik_configs["production"]["app_slug"])
    if "staging" in envs_to_configure:
        _deploy_commands("staging", "docker-compose.staging.yml", ".env.staging", traefik_configs["staging"]["app_slug"])

    _info("Aggiungi anche i redirect URI al tuo provider OIDC:")
    for env in envs_to_configure:
        _info(f"  https://{traefik_configs[env]['domain']}/api/v1/auth/oidc/callback")

    print()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print(_c(YELLOW, "\n\n  Setup interrotto."))
        sys.exit(0)
