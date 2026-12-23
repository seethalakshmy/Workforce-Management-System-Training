const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const db = new Database('company.db'); // file is created automatically


db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    designation TEXT,
    department TEXT,
    joining_date TEXT,
    status TEXT NOT NULL DEFAULT 'Active'
  );
    CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

    CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    assigned_to INTEGER,
    priority TEXT NOT NULL DEFAULT 'Medium',
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'To Do'
  );

    CREATE TABLE IF NOT EXISTS leaves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emp_id INTEGER NOT NULL,
    leave_type TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    days INTEGER NOT NULL,
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'Pending'
  );

  
`);

const userColumns = db.prepare('PRAGMA table_info(users)').all();
if (!userColumns.some((c) => c.name === 'employee_ref')) {
  db.exec('ALTER TABLE users ADD COLUMN employee_ref INTEGER');
  console.log('employee_ref column added');
}

const empColumns = db.prepare('PRAGMA table_info(employees)').all();
if (!empColumns.some((c) => c.name === 'permissions')) {
  db.exec("ALTER TABLE employees ADD COLUMN permissions TEXT DEFAULT ''");
  console.log('permissions column added');
}
const admin = db.prepare('SELECT id FROM users WHERE role = ?').get('super_admin');
if (!admin) {
  const hash = bcrypt.hashSync('Admin@123', 10);
  db.prepare(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  ).run('Super Admin', 'admin@company.com', hash, 'super_admin');
  console.log('Super admin created: admin@company.com / Admin@123');
}


const count = db.prepare('SELECT COUNT(*) AS c FROM employees').get().c;
if (count === 0) {
  const insert = db.prepare(`
    INSERT INTO employees (employee_id, full_name, email, phone, designation, department, joining_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run('1', 'Devika Madhu', 'devika@seeroo.com', '9876578991', 'Developer', 'IT', '2024-01-15', 'Active');
  insert.run('2', 'Rahul', 'rahul@company.com', '9876500002', 'HR Executive', 'HR', '2023-06-01', 'Active');
  insert.run('3', 'Sneha Nair', 'sneha@company.com', '9876534343', 'Designer', 'Design', '2022-11-20', 'Inactive');
}
const deptColumns = db.prepare('PRAGMA table_info(departments)').all();
if (!deptColumns.some((c) => c.name === 'head_id')) {
  db.exec('ALTER TABLE departments ADD COLUMN head_id INTEGER');
}


const leaveCount = db.prepare('SELECT COUNT(*) AS c FROM leaves').get().c;
if (leaveCount === 0) {
  const emps = db.prepare('SELECT id FROM employees ORDER BY id LIMIT 2').all();
  const insertLeave = db.prepare(`
    INSERT INTO leaves (emp_id, leave_type, start_date, end_date, days, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  if (emps[0]) insertLeave.run(emps[0].id, 'Annual', '2026-12-28', '2026-12-30', 3, 'Family trip');
  if (emps[1]) insertLeave.run(emps[1].id, 'Sick', '2026-12-22', '2026-12-22', 1, 'Fever');
}
db.exec(`
  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emp_id INTEGER NOT NULL,
    check_in TEXT NOT NULL,
    check_out TEXT
  )
`);
module.exports = db;