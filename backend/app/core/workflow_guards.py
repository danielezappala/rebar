"""
Workflow guard hook registry.

Un guard hook è una funzione async che riceve l'istanza workflow e la sessione DB,
e restituisce (True, None) se la transizione può procedere, oppure (False, "motivo") se no.

Registrazione (nel progetto derivato):

    from app.core.workflow_guards import workflow_guard

    @workflow_guard("invoices.can_approve")
    async def can_approve(instance, db):
        from app.repositories.invoice import InvoiceRepository
        invoice = await InvoiceRepository(db).get_by_id(instance.entity_id)
        if not invoice:
            return False, "Fattura non trovata"
        if not invoice.lines:
            return False, "Nessuna riga presente"
        if invoice.total <= 0:
            return False, "Il totale deve essere positivo"
        return True, None

Carica i moduli con i guard all'avvio registrandoli in app/core/startup.py:

    from app import guards  # importa il modulo che contiene i @workflow_guard
"""

from collections.abc import Callable, Awaitable
from typing import Any

GuardFn = Callable[[Any, Any], Awaitable[tuple[bool, str | None]]]

_REGISTRY: dict[str, GuardFn] = {}


def workflow_guard(name: str) -> Callable[[GuardFn], GuardFn]:
    """Decorator per registrare un guard hook con il nome dato."""
    def decorator(fn: GuardFn) -> GuardFn:
        _REGISTRY[name] = fn
        return fn
    return decorator


async def run_guard(name: str, instance: Any, db: Any) -> tuple[bool, str | None]:
    """
    Esegue il guard hook registrato con `name`.
    Solleva KeyError se il nome non è registrato — il chiamante deve gestirlo.
    """
    fn = _REGISTRY.get(name)
    if fn is None:
        raise KeyError(f"Guard hook '{name}' non registrato. Registralo con @workflow_guard('{name}').")
    return await fn(instance, db)


def registered_guards() -> list[str]:
    """Ritorna i nomi di tutti i guard registrati — utile per validazione schema."""
    return list(_REGISTRY.keys())
