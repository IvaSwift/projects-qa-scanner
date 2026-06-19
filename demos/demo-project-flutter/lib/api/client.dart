import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config.dart';
import '../models/task.dart';

// FIXME: add proper error handling — all methods currently throw on non-200
// FIXME: add retry logic for transient network failures
// TODO: replace with a proper API client library (dio or retrofit)
// TODO: add request/response logging middleware
// TODO: add authentication token refresh logic
// HACK: hardcoded headers — should be configured per-environment
class ApiClient {
  final String _baseUrl;
  final Map<String, String> _headers = {
    'Content-Type': 'application/json',
    'X-API-Key': AppConfig.apiKey,
  };

  ApiClient({String? baseUrl}) : _baseUrl = baseUrl ?? AppConfig.backendUrl;

  Future<List<Task>> fetchTasks() async {
    final response = await http
        .get(Uri.parse('$_baseUrl/tasks'), headers: _headers)
        .timeout(Duration(seconds: AppConfig.requestTimeoutSeconds));
    if (response.statusCode != 200) {
      // TODO: parse error body and throw typed exception
      throw Exception('Failed to load tasks: ${response.statusCode}');
    }
    return (jsonDecode(response.body) as List<dynamic>)
        .map((json) => Task.fromJson(json as Map<String, dynamic>))
        .toList();
  }
}
