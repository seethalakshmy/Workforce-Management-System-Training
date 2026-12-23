const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');
const app = express();

app.use(cors({ origin: 'http://localhost:4200' }));
app.use(express.json());

const ALLOWED_PERMISSIONS = ['manage_employees', 'manage_departments', 'approve_leave', 'manage_tasks', 'view_reports'];
const ANNUAL_LEAVES = 20;

function cleanPermissions(p) {
  const list = Array.isArray(p) ? p : String(p || '').split(',');
  const valid = list.map((x) => x.trim()).filter((x) => ALLOWED_PERMISSIONS.includes(x));
  return [...new Set(valid)].join(',');
}

// ---------- Login ----------
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (!user.is_active) {
    return res.status(403).json({ message: 'Account is deactivated' });
  }

  const emp = user.employee_ref
    ? db.prepare('SELECT permissions FROM employees WHERE id = ?').get(user.employee_ref)
    : null;

  res.json({
    user: {
      id: user.id,
      name: user.full_name,
      email: user.email,
      role: user.role,
      employee_ref: user.employee_ref,
      permissions: emp ? emp.permissions || '' : '',
    },
  });
});

// ---------- Employees ----------
app.get('/api/employees', (req, res) => {
  res.json(db.prepare(`
    SELECT e.*,
           (SELECT COUNT(*) FROM users u WHERE u.employee_ref = e.id) AS has_login,
           (SELECT u.role FROM users u WHERE u.employee_ref = e.id) AS login_role
    FROM employees e
    ORDER BY e.id
  `).all());
});

app.post('/api/employees', (req, res) => {
  const { employee_id, full_name, email, phone, designation, department, joining_date, status, permissions, role } = req.body;

  if (!employee_id || !full_name || !email) {
    return res.status(400).json({ message: 'Employee ID, name and email are required' });
  }
  const loginRole = role || 'employee';
  if (!['hr_manager', 'team_lead', 'employee'].includes(loginRole)) {
    return res.status(400).json({ message: 'Choose a valid role' });
  }
  if (db.prepare('SELECT id FROM employees WHERE employee_id = ?').get(employee_id)) {
    return res.status(409).json({ message: 'Employee ID already exists' });
  }
  if (db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').get(email)) {
    return res.status(409).json({ message: 'A login with this email already exists' });
  }

  const tempPassword = crypto.randomBytes(4).toString('hex');
  const hash = bcrypt.hashSync(tempPassword, 10);
  const empStatus = status || 'Active';

  db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO employees (employee_id, full_name, email, phone, designation, department, joining_date, status, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(employee_id, full_name, email, phone || '', designation || '', department || '', joining_date || '', empStatus, cleanPermissions(permissions));

    db.prepare('INSERT INTO users (full_name, email, password_hash, role, is_active, employee_ref) VALUES (?, ?, ?, ?, ?, ?)')
      .run(full_name, email, hash, loginRole, empStatus === 'Active' ? 1 : 0, info.lastInsertRowid);
  })();

  res.status(201).json({ message: 'Employee added', login_email: email, temp_password: tempPassword });
});

app.put('/api/employees/:id/status', (req, res) => {
  const { status } = req.body;
  if (status !== 'Active' && status !== 'Inactive') {
    return res.status(400).json({ message: 'Status must be Active or Inactive' });
  }
  const result = db.prepare('UPDATE employees SET status = ? WHERE id = ?').run(status, req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ message: 'Employee not found' });
  }
  db.prepare('UPDATE users SET is_active = ? WHERE employee_ref = ?').run(status === 'Active' ? 1 : 0, req.params.id);
  res.json({ message: 'Status updated' });
});

app.put('/api/employees/:id', (req, res) => {
  const { full_name, email, phone, designation, department, joining_date, status, permissions } = req.body;
  if (!full_name || !email) {
    return res.status(400).json({ message: 'Name and email are required' });
  }
  const emailTaken = db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE AND (employee_ref IS NULL OR employee_ref != ?)')
    .get(email, req.params.id);
  if (emailTaken) {
    return res.status(409).json({ message: 'A login with this email already exists' });
  }
  const result = db.prepare(`
    UPDATE employees
    SET full_name = ?, email = ?, phone = ?, designation = ?, department = ?, joining_date = ?, status = ?, permissions = ?
    WHERE id = ?
  `).run(full_name, email, phone || '', designation || '', department || '', joining_date || '', status || 'Active', cleanPermissions(permissions), req.params.id);

  if (result.changes === 0) {
    return res.status(404).json({ message: 'Employee not found' });
  }
  db.prepare('UPDATE users SET email = ?, full_name = ?, is_active = ? WHERE employee_ref = ?')
    .run(email, full_name, (status || 'Active') === 'Active' ? 1 : 0, req.params.id);
  res.json({ message: 'Employee updated' });
});

app.delete('/api/employees/:id', (req, res) => {
  const id = req.params.id;
  const result = db.transaction(() => {
    db.prepare('UPDATE departments SET head_id = NULL WHERE head_id = ?').run(id);
    db.prepare('UPDATE tasks SET assigned_to = NULL WHERE assigned_to = ?').run(id);
    db.prepare('DELETE FROM leaves WHERE emp_id = ?').run(id);
    db.prepare('DELETE FROM attendance WHERE emp_id = ?').run(id);
    db.prepare('DELETE FROM users WHERE employee_ref = ?').run(id);
    return db.prepare('DELETE FROM employees WHERE id = ?').run(id);
  })();

  if (result.changes === 0) {
    return res.status(404).json({ message: 'Employee not found' });
  }
  res.json({ message: 'Employee deleted' });
});

// ---------- Departments ----------
app.get('/api/departments', (req, res) => {
  res.json(db.prepare(`
    SELECT d.id, d.name, h.id AS head_id, h.full_name AS head_name,
           (SELECT COUNT(*) FROM employees e WHERE e.department = d.name) AS employee_count
    FROM departments d
    LEFT JOIN employees h ON h.id = d.head_id AND h.department = d.name
    ORDER BY d.name
  `).all());
});

app.post('/api/departments', (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) {
    return res.status(400).json({ message: 'Department name is required' });
  }
  if (db.prepare('SELECT id FROM departments WHERE name = ? COLLATE NOCASE').get(name)) {
    return res.status(409).json({ message: 'Department already exists' });
  }
  db.prepare('INSERT INTO departments (name) VALUES (?)').run(name);
  res.status(201).json({ message: 'Department added' });
});

app.put('/api/departments/:id/head', (req, res) => {
  const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(req.params.id);
  if (!dept) {
    return res.status(404).json({ message: 'Department not found' });
  }
  const headId = req.body.head_id || null;
  if (headId && !db.prepare('SELECT id FROM employees WHERE id = ? AND department = ?').get(headId, dept.name)) {
    return res.status(400).json({ message: 'Head must be an employee of this department' });
  }
  db.prepare('UPDATE departments SET head_id = ? WHERE id = ?').run(headId, dept.id);
  res.json({ message: 'Head updated' });
});

// ---------- Tasks ----------
app.get('/api/tasks', (req, res) => {
  res.json(db.prepare(`
    SELECT t.*, e.full_name AS assigned_name
    FROM tasks t LEFT JOIN employees e ON e.id = t.assigned_to
    ORDER BY t.id DESC
  `).all());
});

app.post('/api/tasks', (req, res) => {
  const { title, assigned_to, priority, due_date } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ message: 'Task title is required' });
  }
  if (!['Low', 'Medium', 'High'].includes(priority || 'Medium')) {
    return res.status(400).json({ message: 'Priority must be Low, Medium or High' });
  }
  db.prepare('INSERT INTO tasks (title, assigned_to, priority, due_date) VALUES (?, ?, ?, ?)')
    .run(title.trim(), assigned_to || null, priority || 'Medium', due_date || '');
  res.status(201).json({ message: 'Task added' });
});

app.put('/api/tasks/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['To Do', 'In Progress', 'Under Review', 'Completed'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }
  const result = db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ message: 'Task not found' });
  }
  res.json({ message: 'Status updated' });
});

// ---------- Leaves ----------
function leaveBalance(empId) {
  const used = db.prepare("SELECT COALESCE(SUM(days), 0) AS used FROM leaves WHERE emp_id = ? AND status = 'Approved'").get(empId).used;
  return { total: ANNUAL_LEAVES, used, remaining: ANNUAL_LEAVES - used };
}

const getUser = (id) => db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(id || 0);

app.get('/api/leaves', (req, res) => {
  res.json(db.prepare(`
    SELECT l.*, e.full_name AS employee_name, e.employee_id AS employee_code,
           (SELECT u.role FROM users u WHERE u.employee_ref = l.emp_id) AS applicant_role
    FROM leaves l JOIN employees e ON e.id = l.emp_id
    ORDER BY l.id DESC
  `).all());
});

app.post('/api/leaves', (req, res) => {
  const { user_id, leave_type, start_date, end_date, reason } = req.body;
  const user = getUser(user_id);
  if (!user || !user.employee_ref) {
    return res.status(403).json({ message: 'You cannot apply for leave' });
  }
  const days = (new Date(end_date) - new Date(start_date)) / 86400000 + 1;
  if (!leave_type || !(days >= 1)) {
    return res.status(400).json({ message: 'Choose valid dates' });
  }
  db.prepare('INSERT INTO leaves (emp_id, leave_type, start_date, end_date, days, reason) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user.employee_ref, leave_type, start_date, end_date, days, reason || '');
  res.status(201).json({ message: 'Leave applied' });
});

function decideLeave(status) {
  return (req, res) => {
    const leave = db.prepare('SELECT * FROM leaves WHERE id = ?').get(req.params.id);
    if (!leave || leave.status !== 'Pending') {
      return res.status(400).json({ message: 'This request is not pending' });
    }
    const user = getUser(req.body.user_id);
    const applicant = db.prepare('SELECT role FROM users WHERE employee_ref = ?').get(leave.emp_id);
    const approvers = {
      employee: ['team_lead', 'hr_manager', 'super_admin'],
      team_lead: ['hr_manager', 'super_admin'],
      hr_manager: ['super_admin'],
    }[applicant?.role || 'employee'] || [];

    if (!user || user.employee_ref === leave.emp_id || !approvers.includes(user.role)) {
      return res.status(403).json({ message: 'You cannot decide this request' });
    }
    if (status === 'Approved' && leave.days > leaveBalance(leave.emp_id).remaining) {
      return res.status(400).json({ message: 'Not enough leave balance' });
    }
    db.prepare('UPDATE leaves SET status = ? WHERE id = ?').run(status, leave.id);
    res.json({ message: 'Leave ' + status.toLowerCase() });
  };
}

app.put('/api/leaves/:id/approve', decideLeave('Approved'));
app.put('/api/leaves/:id/reject', decideLeave('Rejected'));

// ---------- Attendance ----------
const openSession = (empId) => db.prepare('SELECT * FROM attendance WHERE emp_id = ? AND check_out IS NULL').get(empId);

app.get('/api/attendance', (req, res) => {
  res.json(db.prepare(`
    SELECT a.*, e.employee_id AS code, e.full_name, e.department, e.designation,
           CAST(ROUND((julianday(a.check_out) - julianday(a.check_in)) * 1440) AS INTEGER) AS minutes
    FROM attendance a JOIN employees e ON e.id = a.emp_id
    ORDER BY a.id DESC
  `).all());
});

app.post('/api/attendance/:action', (req, res) => {
  const user = getUser(req.body.user_id);
  if (!user || !user.employee_ref) {
    return res.status(403).json({ message: 'Attendance is only for employees' });
  }
  const open = openSession(user.employee_ref);
  const now = new Date().toISOString();
  if (req.params.action === 'in') {
    if (open) return res.status(409).json({ message: 'You are already logged in' });
    db.prepare('INSERT INTO attendance (emp_id, check_in) VALUES (?, ?)').run(user.employee_ref, now);
    return res.json({ message: 'Logged in' });
  }
  if (!open) return res.status(409).json({ message: 'Log in first' });
  db.prepare('UPDATE attendance SET check_out = ? WHERE id = ?').run(now, open.id);
  res.json({ message: 'Logged out' });
});

app.listen(3000, () => console.log('API running on http://localhost:3000'));