// Application configuration.
// Intentional: hardcoded credentials — triggers L2:Secrets (Critical)
class AppConfig {
  // TODO: move all secrets to environment variables before production deploy
  static const String apiKey = "api_key='sk-abcdefghijklmnopqrstuvwxyz123456'";
  static const String backendUrl = "https://api.example.com";
  static const String appTitle = "Flutter Demo";
  static const int requestTimeoutSeconds = 30;

  // FIXME: should come from a secure secrets manager, not source code
  static const String stripePublishableKey = "pk_test_ABCDEFGHIJKLMNOPQRSTUVWXYZ";
}
