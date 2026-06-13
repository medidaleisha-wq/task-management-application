import { useEffect, useMemo, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || '/api';

function getAuthToken() {
  return window.localStorage.getItem('task_manager_token');
}

function getUserData() {
  const stored = window.localStorage.getItem('task_manager_user');
  return stored ? JSON.parse(stored) : null;
}

function App() {
  const [user, setUser] = useState(getUserData());
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', description: '', dueDate: '', status: 'todo' });
  const [editingTask, setEditingTask] = useState(null);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [isRegister, setIsRegister] = useState(false);

  const authorizationHeader = useMemo(() => {
    const token = getAuthToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetch(`${API_URL}/tasks`, {
      headers: {
        'Content-Type': 'application/json',
        ...authorizationHeader,
      },
    })
      .then((res) => res.json())
      .then((data) => {
        setTasks(data);
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load tasks');
        setLoading(false);
      });
  }, [user, authorizationHeader]);

  const saveSession = (token, userData) => {
    window.localStorage.setItem('task_manager_token', token);
    window.localStorage.setItem('task_manager_user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const endpoint = isRegister ? 'register' : 'login';
    const body = isRegister ? authForm : { email: authForm.email, password: authForm.password };
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Authentication failed');
      saveSession(data.token, data.user);
      setLoading(false);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleLogout = () => {
    window.localStorage.removeItem('task_manager_token');
    window.localStorage.removeItem('task_manager_user');
    setUser(null);
    setTasks([]);
  };

  const refreshTasks = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/tasks`, {
        headers: {
          'Content-Type': 'application/json',
          ...authorizationHeader,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load tasks');
      setTasks(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddOrUpdateTask = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const method = editingTask ? 'PUT' : 'POST';
    const url = editingTask ? `${API_URL}/tasks/${editingTask.id}` : `${API_URL}/tasks`;
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authorizationHeader,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save task');
      setForm({ title: '', description: '', dueDate: '', status: 'todo' });
      setEditingTask(null);
      await refreshTasks();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setForm({ title: task.title, description: task.description, dueDate: task.dueDate || '', status: task.status });
  };

  const handleDeleteTask = async (taskId) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/tasks/${taskId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...authorizationHeader,
        },
      });
      if (!res.ok) throw new Error('Failed to delete task');
      await refreshTasks();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const taskCount = tasks.length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Task Manager</h1>
          <p>Plan, track, and complete tasks.</p>
        </div>
        {user && (
          <div className="profile-box">
            <span>{user.name}</span>
            <button onClick={handleLogout}>Logout</button>
          </div>
        )}
      </header>

      {!user ? (
        <main className="auth-panel">
          <h2>{isRegister ? 'Create account' : 'Sign in'}</h2>
          <form onSubmit={handleAuthSubmit} className="auth-form">
            {isRegister && (
              <label>
                Name
                <input
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  required
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                required
              />
            </label>
            <button type="submit" disabled={loading}>{isRegister ? 'Register' : 'Login'}</button>
          </form>
          <div className="auth-toggle">
            <button type="button" onClick={() => setIsRegister(!isRegister)}>
              {isRegister ? 'Have an account? Login' : 'Need an account? Register'}
            </button>
          </div>
          {error && <div className="error-box">{error}</div>}
        </main>
      ) : (
        <main className="content-grid">
          <section className="task-panel">
            <div className="panel-header">
              <h2>{editingTask ? 'Edit task' : 'New task'}</h2>
              <span>{taskCount} tasks</span>
            </div>
            <form onSubmit={handleAddOrUpdateTask} className="task-form">
              <label>
                Title
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </label>
              <label>
                Description
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>
              <div className="row-inputs">
                <label>
                  Due date
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  />
                </label>
                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="todo">To do</option>
                    <option value="in-progress">In progress</option>
                    <option value="done">Done</option>
                  </select>
                </label>
              </div>
              <div className="form-actions">
                <button type="submit" disabled={loading}>{editingTask ? 'Save changes' : 'Create task'}</button>
                {editingTask && (
                  <button type="button" className="secondary" onClick={() => {
                    setEditingTask(null);
                    setForm({ title: '', description: '', dueDate: '', status: 'todo' });
                  }}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
            {error && <div className="error-box">{error}</div>}
          </section>

          <section className="task-list-panel">
            <div className="panel-header">
              <h2>Your tasks</h2>
              <button type="button" onClick={refreshTasks} disabled={loading}>Refresh</button>
            </div>
            {loading ? (
              <div className="loading-state">Loading …</div>
            ) : tasks.length === 0 ? (
              <div className="empty-state">No tasks yet. Create one to get started.</div>
            ) : (
              <ul className="task-list">
                {tasks.map((task) => (
                  <li key={task.id} className={`task-item status-${task.status}`}>
                    <div>
                      <h3>{task.title}</h3>
                      <p>{task.description || 'No description yet.'}</p>
                      <div className="meta-row">
                        <span>{task.status.replace('-', ' ')}</span>
                        <span>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</span>
                      </div>
                    </div>
                    <div className="task-actions">
                      <button type="button" onClick={() => handleEditTask(task)}>Edit</button>
                      <button type="button" className="danger" onClick={() => handleDeleteTask(task.id)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

export default App;
