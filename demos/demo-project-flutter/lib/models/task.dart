class Task {
  final String id;
  final String title;
  final bool completed;
  final DateTime createdAt;

  const Task({
    required this.id,
    required this.title,
    this.completed = false,
    required this.createdAt,
  });

  Map<String, dynamic> toJson() => {
    'id': id, 'title': title,
    'completed': completed, 'createdAt': createdAt.toIso8601String(),
  };

  factory Task.fromJson(Map<String, dynamic> json) => Task(
    id: json['id'] as String,
    title: json['title'] as String,
    completed: json['completed'] as bool? ?? false,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}
