"""cf-access broker: one ``cloudflared access tcp`` listener per cloudflare_tunnel datasource.

Cloudflare Tunnel proxies HTTP; a raw TCP service like SQL Server (1433) is reached by
running ``cloudflared access tcp`` on the platform host, which binds a local port and
bridges it to the tunnel hostname (authenticated with a Cloudflare Access service token).
The backend then connects to ``<cf-access host>:<tunnel_local_port>`` (see
``app/datasources/connection.py::config_from_model``).

The database is the source of truth: this process reconciles the set of listeners against
active ``cloudflare_tunnel`` datasources every ``CF_ACCESS_RECONCILE_SECONDS`` so adding or
removing a tenant needs no restart. It honours RLS by iterating tenants and setting
``app.tenant_id`` per tenant — so it runs as the normal ``qtct_app`` role, never BYPASSRLS.

Run as a sidecar:  python -m app.devtools.cf_access_broker
"""

from __future__ import annotations

import os
import signal
import subprocess
import time
from dataclasses import dataclass

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.core.config import get_settings
from app.security.secrets import StoredSecret, get_secret_provider

RECONCILE_SECONDS = int(os.environ.get("CF_ACCESS_RECONCILE_SECONDS", "30"))


@dataclass(frozen=True)
class TunnelSpec:
    datasource_id: str
    hostname: str
    local_port: int
    client_id: str
    token_secret: str

    def identity(self) -> tuple:
        # Token secret excluded from identity; a token rotation alone still respawns
        # because the secret is read fresh and compared via this tuple + secret below.
        return (self.hostname, self.local_port, self.client_id, self.token_secret)


def _load_specs(engine: Engine) -> dict[str, TunnelSpec]:
    provider = get_secret_provider()
    specs: dict[str, TunnelSpec] = {}
    with engine.connect() as conn:
        tenant_ids = [str(row[0]) for row in conn.execute(text("SELECT id FROM tenants"))]
        for tid in tenant_ids:
            # is_local=true: scoped to this connection's transaction, overwritten each loop.
            conn.execute(text("SELECT set_config('app.tenant_id', :tid, true)"), {"tid": tid})
            rows = conn.execute(
                text(
                    "SELECT id, tunnel_hostname, tunnel_local_port, tunnel_access_client_id,"
                    " tunnel_token_encrypted"
                    " FROM tenant_datasources"
                    " WHERE is_active = true AND connection_type = 'cloudflare_tunnel'"
                )
            ).all()
            for row in rows:
                if not (
                    row.tunnel_hostname
                    and row.tunnel_local_port
                    and row.tunnel_access_client_id
                    and row.tunnel_token_encrypted
                ):
                    continue
                token = provider.reveal(StoredSecret(encrypted_payload=row.tunnel_token_encrypted))
                specs[str(row.id)] = TunnelSpec(
                    datasource_id=str(row.id),
                    hostname=row.tunnel_hostname,
                    local_port=int(row.tunnel_local_port),
                    client_id=row.tunnel_access_client_id,
                    token_secret=token,
                )
    return specs


def _spawn(spec: TunnelSpec) -> subprocess.Popen:
    # Token passed via env (not argv) so it never appears in `ps`/process listings.
    env = {
        **os.environ,
        "TUNNEL_SERVICE_TOKEN_ID": spec.client_id,
        "TUNNEL_SERVICE_TOKEN_SECRET": spec.token_secret,
    }
    print(f"[cf-access] start listener {spec.hostname} -> 0.0.0.0:{spec.local_port}", flush=True)
    return subprocess.Popen(
        [
            "cloudflared",
            "access",
            "tcp",
            "--hostname",
            spec.hostname,
            "--url",
            f"0.0.0.0:{spec.local_port}",
        ],
        env=env,
    )


def _reconcile(engine: Engine, running: dict[str, tuple[TunnelSpec, subprocess.Popen]]) -> None:
    desired = _load_specs(engine)
    for ds_id, (spec, proc) in list(running.items()):
        wanted = desired.get(ds_id)
        if wanted is None or wanted.identity() != spec.identity() or proc.poll() is not None:
            if proc.poll() is None:
                proc.terminate()
            print(f"[cf-access] stop listener for datasource {ds_id}", flush=True)
            running.pop(ds_id)
    for ds_id, spec in desired.items():
        if ds_id not in running:
            running[ds_id] = (spec, _spawn(spec))


def main() -> None:
    engine = create_engine(get_settings().database_url)
    running: dict[str, tuple[TunnelSpec, subprocess.Popen]] = {}
    stop = {"flag": False}

    def _handle(_signum, _frame) -> None:
        stop["flag"] = True

    signal.signal(signal.SIGTERM, _handle)
    signal.signal(signal.SIGINT, _handle)

    print(f"[cf-access] broker started (reconcile every {RECONCILE_SECONDS}s)", flush=True)
    while not stop["flag"]:
        try:
            _reconcile(engine, running)
        except Exception as exc:  # keep the broker alive across transient DB/decrypt errors
            print(f"[cf-access] reconcile error: {type(exc).__name__}", flush=True)
        for _ in range(RECONCILE_SECONDS):
            if stop["flag"]:
                break
            time.sleep(1)

    for _spec, proc in running.values():
        if proc.poll() is None:
            proc.terminate()
    print("[cf-access] broker stopped", flush=True)


if __name__ == "__main__":
    main()
