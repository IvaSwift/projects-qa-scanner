// Application configuration
// FIXME: move all secrets to environment variables before production

export const config = {
  // TODO: use a secrets manager (HashiCorp Vault, AWS Secrets Manager)
  jwtSecret:   "jwt_secret='super-secret-jwt-key-do-not-commit'",
  dbPassword:  "password='P@ssw0rd!hardcoded'",
  apiKey:      "api_key='sk-live-abcdefghijklmnopqrstuvwxyz123456'",
  port:        3000,
  environment: "development",
};
