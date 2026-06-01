#!/usr/bin/env python3
"""
Script di finalizzazione del branding.
Da eseguire dopo setup.py, prima del primo deploy pubblico.

Gestisce:
  - Favicon (frontend/public/favicon.svg)
  - Logo nella sidebar (LogoMark in Sidebar.tsx)
  - Colore primario (Tailwind + CSS custom property)

Uso:
  python scripts/finalize.py
  make finalize
"""

import os
import re
import shutil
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
def _skip(t):  print(_c(DIM,    f"  ⏭  {t}"))

def _prompt(label, default=""):
    hint = f" [{_c(DIM, default)}]" if default else ""
    print()
    raw = input(f"  {_c(BOLD, label)}{hint}: ").strip()
    return raw or default


def _read_personalized(root):
    marker = os.path.join(root, ".personalized")
    name, slug = "Scaffolding Gestionale", "scaffolding"
    if os.path.exists(marker):
        with open(marker) as f:
            for line in f:
                if line.startswith("name="): name = line.split("=", 1)[1].strip()
                elif line.startswith("slug="): slug = line.split("=", 1)[1].strip()
    return name, slug


def step_favicon(root):
    _header("Favicon")
    favicon_path = os.path.join(root, "frontend/public/favicon.svg")
    _info("Il favicon attuale è un'impalcatura SVG (favicon.svg).")
    _info("Puoi sostituirlo con il tuo logo aziendale.")
    _info("")
    _info("Formati supportati dal browser: .svg (consigliato), .png, .ico")

    src = _prompt("Percorso del tuo favicon (lascia vuoto per mantenere l'attuale)", default="")
    if not src:
        _skip("Favicon invariato.")
        return

    src = os.path.expanduser(src)
    if not os.path.exists(src):
        _warn(f"File non trovato: {src}. Favicon non modificato.")
        return

    ext = os.path.splitext(src)[1].lower()
    dst_name = f"favicon{ext}"
    dst = os.path.join(root, "frontend/public", dst_name)
    shutil.copy2(src, dst)

    # Aggiorna il riferimento in index.html
    index_path = os.path.join(root, "frontend/index.html")
    mime = "image/svg+xml" if ext == ".svg" else ("image/png" if ext == ".png" else "image/x-icon")
    with open(index_path) as f:
        content = f.read()
    content = re.sub(
        r'<link rel="icon"[^>]+>',
        f'<link rel="icon" type="{mime}" href="/{dst_name}" />',
        content,
    )
    with open(index_path, "w") as f:
        f.write(content)

    _ok(f"Favicon aggiornato: {dst_name}")
    _info("Ricorda di aggiornare anche il LogoMark nella Sidebar")
    _info("(frontend/src/components/layout/Sidebar.tsx → componente LogoMark)")


def step_primary_color(root):
    _header("Colore primario")
    _info("Il colore attuale è viola (#863bff — indigo-500 Tailwind custom).")
    _info("Usato in: bottoni, link attivi, badge, favicon.")
    _info("")
    _info("Per cambiarlo modifica:")
    _info("  frontend/src/index.css  → variabile --color-primary")
    _info("  frontend/public/favicon.svg → fill='#863bff'")
    _info("")

    color = _prompt("Nuovo colore primario in HEX (es. #1d4ed8)", default="")
    if not color:
        _skip("Colore invariato.")
        return

    if not re.match(r"^#[0-9a-fA-F]{6}$", color):
        _warn("Formato non valido. Usa #RRGGBB. Colore non modificato.")
        return

    # index.css
    css_path = os.path.join(root, "frontend/src/index.css")
    if os.path.exists(css_path):
        with open(css_path) as f:
            css = f.read()
        css_new = re.sub(r"--color-primary:\s*#[0-9a-fA-F]{3,8}", f"--color-primary: {color}", css)
        if css_new != css:
            with open(css_path, "w") as f:
                f.write(css_new)
            _ok(f"index.css → --color-primary: {color}")
        else:
            _warn("Variabile --color-primary non trovata in index.css. Aggiornala manualmente.")

    # favicon.svg
    favicon = os.path.join(root, "frontend/public/favicon.svg")
    if os.path.exists(favicon):
        with open(favicon) as f:
            svg = f.read()
        svg_new = svg.replace("#863bff", color)
        if svg_new != svg:
            with open(favicon, "w") as f:
                f.write(svg_new)
            _ok(f"favicon.svg aggiornato con {color}")


def step_checklist(name, slug):
    _header("Checklist pre-deploy")
    items = [
        ("Favicon personalizzato",                        "python scripts/finalize.py"),
        ("Logo nella Sidebar aggiornato",                 "frontend/src/components/layout/Sidebar.tsx → LogoMark"),
        ("Colore primario aggiornato",                    "python scripts/finalize.py"),
        ("OIDC redirect URI aggiunto al provider",        "Google/Auth0/Keycloak console"),
        ("Deploy setup completato",                       "python scripts/deploy_setup.py"),
        (f"Dominio produzione configurato in .env.production", ".env.production → DOMAIN, FRONTEND_URL"),
        ("Certificato SSL attivo su Traefik",             "Traefik logs"),
        ("make seed eseguito sul server",                 "docker compose exec backend python -m app.scripts.seed"),
    ]
    print()
    for label, hint in items:
        print(f"  ☐  {_c(BOLD, label)}")
        print(f"     {_c(DIM, hint)}")
        print()


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    name, slug = _read_personalized(root)

    print()
    print(_c(BOLD + CYAN, "╔" + "═" * 54 + "╗"))
    print(_c(BOLD + CYAN, "║") + _c(BOLD, f"  {name} — Finalizzazione branding{'':<max(0, 19-len(name))}") + _c(BOLD + CYAN, "║"))
    print(_c(BOLD + CYAN, "╚" + "═" * 54 + "╝"))
    print()
    _info("Questo script personalizza il branding visivo del progetto.")
    _info("Eseguilo prima del primo deploy pubblico.")

    step_favicon(root)
    step_primary_color(root)
    step_checklist(name, slug)

    print()
    _ok("Finalizzazione completata.")
    print()
    print(_c(DIM, "  Prossimi passi:"))
    print(_c(DIM, "    python scripts/deploy_setup.py   ← configura produzione/staging"))
    print(_c(DIM, "    make deploy-prod                 ← deploy su VPS"))
    print()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print(_c(YELLOW, "\n\n  Interrotto."))
        sys.exit(0)
