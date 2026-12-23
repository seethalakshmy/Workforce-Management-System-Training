const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

// Every employee who has no login yet
const employees = db.prepare(`
  SELECT * FROM employees
  WHERE id NOT IN (SELECT employee_ref FROM users WHERE employee_ref IS NOT NULL)
`).all();

if (employees.length === 0) {
  console.log('Everyone already has a login');
}

for (const e of employees) {
  const taken = db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').get(e.email);
  if (taken) {
    console.log('SKIPPED (email already used):', e.email);
    continue;
  }

  const password = crypto.randomBytes(4).toString('hex');
  db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, is_active, employee_ref)
    VALUES (?, ?, ?, 'employee', ?, ?)
  `).run(e.full_name, e.email, bcrypt.hashSync(password, 10), e.status === 'Active' ? 1 : 0, e.id);

  console.log(e.full_name + ' | ' + e.email + ' | password: ' + password);
}