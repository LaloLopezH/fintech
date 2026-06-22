export default () => ({
  port: parseInt(process.env.PORT ?? '3001', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'fintech',
    password: process.env.DATABASE_PASSWORD ?? 'fintech_secret',
    name: process.env.DATABASE_NAME ?? 'fintech',
    schema: 'auth',
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'fintech-jwt-secret-change-in-production-min-32-chars',
    expiresIn: parseInt(process.env.JWT_EXPIRES_IN ?? '3600', 10),
  },
  internalApiKey: process.env.INTERNAL_API_KEY ?? 'fintech-internal-api-key-change-me',
  lockout: {
    maxAttempts: 5,
    lockDurationMinutes: 15,
  },
  bcryptRounds: 12,
});
