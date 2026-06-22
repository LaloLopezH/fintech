export default () => ({
  port: parseInt(process.env.PORT ?? '3004', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    name: process.env.DATABASE_NAME ?? 'fintech',
    schema: 'audit',
  },
  rabbitmq: {
    url: process.env.RABBITMQ_URL ?? 'amqp://fintech:fintech_secret@localhost:5672',
    queue: 'audit.queue',
    exchange: 'domain.events',
  },
  audit: {
    hmacSecret: process.env.AUDIT_HMAC_SECRET ?? 'audit-hmac-secret-change-in-production',
    keyId: 'audit-v1',
  },
  internalApiKey: process.env.INTERNAL_API_KEY ?? 'fintech-internal-api-key-change-me',
});
