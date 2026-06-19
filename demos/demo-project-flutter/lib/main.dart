import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'config.dart';
import 'models/task.dart';
import 'api/client.dart';

void main() {
  runApp(ChangeNotifierProvider(
    create: (_) => TaskStore(),
    child: const FlutterDemoApp(),
  ));
}

class FlutterDemoApp extends StatelessWidget {
  const FlutterDemoApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: AppConfig.appTitle,
    theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.deepPurple), useMaterial3: true),
    home: const TaskListPage(),
  );
}

/// TODO: separate state management from API calls — use a repository pattern
class TaskStore extends ChangeNotifier {
  final ApiClient _client = ApiClient();
  List<Task> _tasks = [];
  bool _loading = false;
  String? _error;

  List<Task> get tasks => List.unmodifiable(_tasks);
  bool get loading => _loading;
  String? get error => _error;

  Future<void> loadTasks() async {
    _loading = true; _error = null; notifyListeners();
    try {
      _tasks = await _client.fetchTasks();
    } catch (e) {
      // FIXME: show a proper error UI instead of just storing the message
      _error = e.toString();
    } finally {
      _loading = false; notifyListeners();
    }
  }
}

class TaskListPage extends StatefulWidget {
  const TaskListPage({super.key});
  @override
  State<TaskListPage> createState() => _TaskListPageState();
}

class _TaskListPageState extends State<TaskListPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<TaskStore>().loadTasks();
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<TaskStore>();
    return Scaffold(
      appBar: AppBar(title: const Text(AppConfig.appTitle)),
      body: store.loading
          ? const Center(child: CircularProgressIndicator())
          : store.error != null
              ? Center(child: Text(store.error!))
              : ListView.builder(
                  itemCount: store.tasks.length,
                  itemBuilder: (ctx, i) => ListTile(title: Text(store.tasks[i].title)),
                ),
    );
  }
}
