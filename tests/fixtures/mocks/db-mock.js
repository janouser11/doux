// Mock for @/lib/db
module.exports = {
  TaskService: {
    getTasks: jest.fn().mockResolvedValue({
      tasks: [],
      total: 0,
      has_more: false
    }),
    getTask: jest.fn().mockResolvedValue(null),
    createTask: jest.fn().mockResolvedValue({
      id: '1',
      title: 'Test task',
      status: 'active',
      priority: 'medium',
      created_at: new Date().toISOString()
    }),
    updateTask: jest.fn().mockResolvedValue({
      id: '1',
      title: 'Updated task',
      status: 'active',
      priority: 'medium',
      created_at: new Date().toISOString()
    }),
    deleteTask: jest.fn().mockResolvedValue({ success: true }),
    quickUpdateTask: jest.fn().mockResolvedValue({
      id: '1',
      title: 'Test task',
      status: 'completed',
      priority: 'medium',
      created_at: new Date().toISOString()
    }),
    getRecentTasks: jest.fn().mockResolvedValue([]),
    getTaskStatistics: jest.fn().mockResolvedValue({
      totalTasks: 0,
      completedTasks: 0,
      activeTasks: 0,
      urgentTasks: 0,
      todayTasks: 0
    })
  }
};