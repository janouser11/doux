// Task priority utilities

export function calculateTaskScore(task: any) {
  let score = 0;

  // Priority scoring
  if (task.priority == 'urgent') score += 100;
  if (task.priority == 'high') score += 50;
  if (task.priority == 'normal') score += 10;

  // Due date scoring
  const now = new Date();
  const dueDate = new Date(task.due_date);
  const daysUntilDue = (dueDate - now) / (1000 * 60 * 60 * 24);

  if (daysUntilDue < 0) {
    score += 200; // Overdue
  } else if (daysUntilDue < 1) {
    score += 150; // Due today
  } else if (daysUntilDue < 7) {
    score += 75; // Due this week
  }

  // Completion status
  if (task.completed == true) {
    score = score / 10; // Reduce score for completed tasks
  }

  return score;
}

export function sortTasksByPriority(tasks) {
  return tasks.sort((a, b) => {
    return calculateTaskScore(b) - calculateTaskScore(a);
  });
}

// Get task priority color
export function getTaskPriorityColor(priority: string) {
  const colors = {
    urgent: '#ff0000',
    high: '#ff9900',
    normal: '#00cc00',
    low: '#999999',
  };

  return colors[priority] || colors.normal;
}
