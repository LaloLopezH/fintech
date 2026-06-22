# Fintech Wallet Platform



Plataforma de billetera digital regulada — microservicios NestJS, PostgreSQL, Redis, RabbitMQ.

## Entregables

| Entregable | Ubicación |
|------------|-----------|
| Repositorio GitHub | https://github.com/LaloLopezH?tab=repositories |
| Docker Compose (app + PostgreSQL) | [`docker-compose.yml`](docker-compose.yml) |
| Migraciones e inicialización | Schemas: [`infra/postgres/init/01-schemas.sql`](infra/postgres/init/01-schemas.sql) · Migraciones TypeORM por servicio en `apps/*/src/database/migrations/` · Seed al arranque: `apps/transaction-service/src/database/seed.service.ts`, `apps/wallet-service/src/database/seed.service.ts`, `apps/auth-service/src/database/seed.service.ts` |
| Swagger / OpenAPI | UI en ejecución: http://localhost:3000/api/docs · Configuración: [`apps/api-bff/src/main.ts`](apps/api-bff/src/main.ts) |
| Tests unitarios e integración | Unitarios: `apps/*/test/unit/` · Integración: [`apps/transaction-service/test/integration/`](apps/transaction-service/test/integration/) |
| Diagrama simple de arquitectura | [`docs/architecture/`](docs/architecture/) (`architecture.svg`, `architecture.mmd`, diagramas de secuencia) |
| Colección Postman | [`docs/postman/fintech-wallet.postman_collection.json`](docs/postman/fintech-wallet.postman_collection.json) |

## Quick Start



```bash

docker compose up --build

```



| Recurso | URL |

|---------|-----|

| API pública | http://localhost:3000 |

| Swagger | http://localhost:3000/api/docs |

| Postman | `docs/postman/fintech-wallet.postman_collection.json` |



## Credenciales seed



| Usuario | Password |

|---------|----------|

| senior.backend | Password123 |



| Wallet | PEN | USD |

|--------|-----|-----|

| wal_001 | 1500.00 | 200.00 |

| wal_002 | 500.00 | 100.00 |



## Arquitectura



```

Cliente → api-bff (:3000)

            ├── auth-service — JWT

            ├── wallet-service — lecturas (balance desde ledger SoT)

            ├── transaction-service — ledger, idempotencia, saga

            ├── audit-service — cadena HMAC

            └── admin-service — reconciliación



transaction-worker → Outbox + Saga consumer

```



Diagramas Mermaid: [`docs/architecture/`](docs/architecture/)



## Patrones implementados



| Patrón | Uso |

|--------|-----|

| **Double-entry ledger** | Fuente de verdad de saldos en `transaction-service` |

| **Idempotencia estilo Stripe** | `IN_PROGRESS` / `COMPLETED`, fingerprint SHA-256, replay |

| **Transactional Outbox** | Publicación confiable de eventos |

| **Inbox** | Deduplicación de consumidores |

| **Saga orchestrator** | Transferencias async con compensación |

| **Circuit breaker** | BFF → servicios downstream |

| **RFC 7807** | Errores de negocio sin stack traces |



## Decisiones técnicas



### Consistencia de saldo (Opción A)



- **Escritura:** ledger en `transaction-service` (transacción atómica DB).

- **Lectura:** `wallet-service` consulta `GET /internal/ledger/wallets/{id}/balance` para consistencia fuerte.

- **Proyección:** movimientos vía RabbitMQ (eventual) con `balanceBefore` / `balanceAfter` del evento.



### Errores de negocio



| Excepción | HTTP |

|-----------|------|

| `InsufficientBalanceException` | 422 |

| `WalletInactiveException` | 422 |

| `CurrencyMismatchException` | 422 |

| `TransactionAlreadyReversedException` | 409 |

| `IdempotencyConflictException` | 409 |



### Wallets operables



Solo `ACTIVE`. `INACTIVE`, `BLOCKED`, `SUSPENDED`, `CLOSED` → 422.



## Base de datos y migraciones

Los servicios usan **migraciones TypeORM versionadas** (`synchronize: false`). Al iniciar, cada servicio ejecuta automáticamente las migraciones pendientes en su schema.

| Servicio | Migraciones |
|----------|-------------|
| transaction-service | `src/database/migrations/` |
| wallet-service | `src/database/migrations/` |
| auth-service | `src/database/migrations/` |
| audit-service | `src/database/migrations/` |
| admin-service | `src/database/migrations/` |

Los schemas PostgreSQL se crean con `infra/postgres/init/01-schemas.sql`. Los datos seed se cargan al arrancar cada servicio.

Para un entorno limpio:

```bash
docker compose down -v
docker compose up --build
```

## Tests



```bash

# Unitarios + integración (requiere Postgres + Redis: docker compose up postgres redis -d)

npm run build --workspace=@fintech/shared-kernel

npm run test --workspace=@fintech/transaction-service

npm run test --workspace=@fintech/wallet-service

npm run test --workspace=@fintech/auth-service

npm run test --workspace=@fintech/api-bff



# Solo integración

npm run test:integration --workspace=@fintech/transaction-service



# Testcontainers (CI/Linux)

USE_TESTCONTAINERS=true npm run test:integration --workspace=@fintech/transaction-service



# Cobertura

npm run test:cov --workspace=@fintech/transaction-service

```



### Suites de integración



| Archivo | Valida |

|---------|--------|

| `transaction.integration.spec.ts` | crédito, débito, rollback, idempotencia, wallet inactiva |

| `transfer.integration.spec.ts` | transferencia, saldo insuficiente, moneda, inactiva |

| `reversal.integration.spec.ts` | reversa, doble reversa 409, auditoría outbox |

| `balance.integration.spec.ts` | consistencia inmediata ledger |



## Estructura



```

apps/

  api-bff/           # API pública, JWT, Swagger

  transaction-service/  # Ledger, idempotencia, saga

  wallet-service/    # Balance (ledger), movimientos

  auth-service/

  audit-service/

packages/shared-kernel/  # Money (decimal.js), enums, eventos

docs/architecture/   # Diagramas Mermaid

```



## Observabilidad



- Health: `/health/live`, `/health/ready` (Postgres + Redis + RabbitMQ en transaction-service)

- Correlation ID: header `x-correlation-id` en BFF, servicios, outbox y RFC 7807

- Prometheus + Grafana en Docker Compose



## Uso de IA



| Pregunta | Respuesta |

|----------|-----------|

| **Herramienta** | Cursor (Claude) |

| **Para qué** | Arquitectura, scaffolding, patrones Outbox/Saga, tests, documentación |

| **Código aceptado** | Estructura modular, ledger, idempotencia, excepciones dominio, tests integración |

| **Código descartado** | Float para dinero, `throw new Error()` en reglas de negocio, `postTransfer` muerto |

| **Validación manual** | `docker compose up`, tests integración contra Postgres real, revisión reglas ACTIVE/422/409 |
