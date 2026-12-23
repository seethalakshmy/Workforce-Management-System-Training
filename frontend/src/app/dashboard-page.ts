import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth-service';
import { AttendanceTable } from './attendance-table';

@Component({
  selector: 'app-dashboard-page',
  imports: [FormsModule, AttendanceTable],
  template: `
   <div class="topbar">
  @if (isAdmin) {
    <h2>Super Admin Dashboard</h2>
    <div>
      <button class="dept-btn" (click)="goToDepartments()">Add Department</button>
      <button class="dept-btn" (click)="goToTasks()">Tasks</button>
      <button class="dept-btn" (click)="goToLeaves()">Leaves</button>
      <span>{{ userName }}</span>
      <button (click)="logout()">Logout</button>
    </div>
  } @else {
    <h2>Employees</h2>
    <button (click)="goToMyPage()">← Back to My Page</button>
  }
</div>


    <div class="content">
      <div class="header-row">
        <h3>Employees ({{ employees().length }})</h3>
        @if (showForm()) {
          <button class="add-btn" (click)="cancelForm()">Cancel</button>
        } @else {
          <button class="add-btn" (click)="openAdd()">+ Add Employee</button>
        }
      </div>

      @if (showForm()) {
        <form class="form" (ngSubmit)="saveEmployee()">
          <h4 class="form-title">{{ editingId() !== null ? 'Edit Employee' : 'Add Employee' }}</h4>

          <input name="employee_id" [(ngModel)]="newEmp.employee_id" placeholder="Employee" [readonly]="editingId() !== null" required />
          <input name="full_name" [(ngModel)]="newEmp.full_name" placeholder="Full name" required />
          <input name="email" type="email" [(ngModel)]="newEmp.email" placeholder="Email" required />
          <input name="phone" [(ngModel)]="newEmp.phone" placeholder="Phone" />
          <input name="designation" [(ngModel)]="newEmp.designation" placeholder="Designation" />
<select name="department" [(ngModel)]="newEmp.department">
  <option value="">Select department</option>
  @for (d of departments(); track d.id) {
    <option [value]="d.name">{{ d.name }}</option>
  }
</select>
          <input name="joining_date" type="date" [(ngModel)]="newEmp.joining_date" />
          <select name="status" [(ngModel)]="newEmp.status">
          
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          @if (editingId() === null) {
  <select name="role" [(ngModel)]="newEmp.role">
    <option value="employee">Login role: Employee</option>
    <option value="team_lead">Login role: Team Lead</option>
    <option value="hr_manager">Login role: HR Manager</option>
  </select>
}
<div class="perms">
  <strong>Permissions:</strong>
  @for (p of permissionList; track p.key) {
    <label class="perm">
      <input type="checkbox" [checked]="hasPermission(p.key)" (change)="togglePermission(p.key)" />
      {{ p.label }}
    </label>
  }
</div>
          @if (formError()) {
            <p class="error">{{ formError() }}</p>
          }

          <button type="submit" class="save-btn">
            {{ editingId() !== null ? 'Update Employee' : 'Save Employee' }}
          </button>
        </form>
      }

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
@if (info()) {
  <p class="success">{{ info() }}</p>
}

@if (loginEmp(); as emp) {
  <form class="login-form" (ngSubmit)="saveLogin()">
    <strong>Create login for {{ emp.full_name }} ({{ emp.email }})</strong>
    <select name="loginRole" [(ngModel)]="loginRole">
      <option value="employee">Employee</option>
      <option value="team_lead">Team Lead</option>
      <option value="hr_manager">HR Manager</option>
    </select>
    <input name="loginPassword" [(ngModel)]="loginPassword" placeholder="Temporary password (min 6)" required />
    <button type="submit" class="save-btn">Create Login</button>
    <button type="button" (click)="cancelLogin()">Cancel</button>
    @if (loginError()) {
      <span class="error">{{ loginError() }}</span>
    }
  </form>
}
      <table>
        <thead>
          <tr>
            <th>Employee ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Designation</th>
            <th>Department</th>
            <th>Joining Date</th>
            <th>Status</th>
            <th>Permissions</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          @for (e of employees(); track e.id) {
            <tr>
              <td>{{ e.employee_id }}</td>
              <td>{{ e.full_name }}</td>
              <td>{{ e.email }}</td>
              <td>{{ e.phone }}</td>
              <td>{{ e.designation }}</td>
              <td>{{ e.department }}</td>
              <td>{{ e.joining_date }}</td>
              <td>
                <button
                  type="button"
                  class="toggle"
                  [class.on]="e.status === 'Active'"
                  (click)="toggleStatus(e)">
                  <span class="knob"></span>
                </button>
                {{ e.status }}
              </td>
                            <td>{{ permissionText(e) }}</td>
              <td>
                @if (e.has_login) {
                  <span class="role-badge">{{ roleLabel(e.login_role) }}</span>
                }
                <button class="edit-btn" (click)="openEdit(e)">Edit</button>
                <button class="delete-btn" (click)="deleteEmployee(e)">Delete</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="9">No employees found.</td></tr>
          }
        </tbody>
      </table>
      @if (isAdmin) {
  <app-attendance-table />
}
    </div>
  `,
  styles: `
    .topbar { display: flex; justify-content: space-between; align-items: center; background: #3f51b5; color: white; padding: 0 20px; }
    .topbar span { margin-right: 15px; }
    .topbar button { padding: 6px 12px; cursor: pointer; }
    .content { padding: 20px; }
    .header-row { display: flex; justify-content: space-between; align-items: center; }
    .add-btn, .save-btn { padding: 8px 14px; background: #3f51b5; color: white; border: none; border-radius: 4px; cursor: pointer; }
    .edit-btn { padding: 6px 10px; background: #1976d2; color: white; border: none; border-radius: 4px; cursor: pointer; margin-right: 6px; }
    .delete-btn { padding: 6px 10px; background: #d32f2f; color: white; border: none; border-radius: 4px; cursor: pointer; }
    .form { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; background: #f9f9f9; padding: 15px; margin: 10px 0 20px; border-radius: 6px; }
    .form .form-title { grid-column: span 2; margin: 0; }
    .form input, .form select { padding: 8px; border: 1px solid #ccc; border-radius: 4px; }
    .form input[readonly] { background: #eee; color: #666; }
    .form .error, .form .save-btn { grid-column: span 2; }
    table { width: 100%; border-collapse: collapse; background: white; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #ddd; }
    th { background: #f5f5f5; }
    .error { color: red; }
    .toggle { position: relative; width: 44px; height: 24px; border: none; border-radius: 24px; background: #ccc; cursor: pointer; padding: 0; vertical-align: middle; margin-right: 8px; transition: background 0.2s; }
    .toggle .knob { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; background: white; border-radius: 50%; transition: left 0.2s; }
    .toggle.on { background: #4caf50; }
    .toggle.on .knob { left: 23px; }
    .dept-btn { padding: 6px 12px; margin-right: 15px; cursor: pointer; }
.dept-form { display: flex; gap: 10px; align-items: center; padding: 12px 20px; background: #eef0fb; }
.dept-form input { padding: 8px; border: 1px solid #ccc; border-radius: 4px; width: 240px; }
.dept-list { padding: 12px 20px 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.dept-tag { background: #e3e6f8; color: #3f51b5; padding: 4px 10px; border-radius: 14px; font-size: 13px; }
.perms { grid-column: span 2; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; }
.perm { display: flex; align-items: center; gap: 4px; font-size: 13px; }
.login-btn { padding: 6px 10px; background: #00897b; color: white; border: none; border-radius: 4px; cursor: pointer; margin-right: 6px; }
.role-badge { background: #e0f2f1; color: #00695c; padding: 3px 8px; border-radius: 10px; font-size: 12px; margin-right: 6px; }
.login-form { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; background: #e8f5f3; padding: 12px; border-radius: 6px; margin: 10px 0; }
.login-form input, .login-form select { padding: 8px; border: 1px solid #ccc; border-radius: 4px; }
.success { color: green; }
  `,
})
export class DashboardPage implements OnInit {
    
  private auth = inject(AuthService);
  private router = inject(Router);
  info = signal('');
  loginEmp = signal<any>(null);   // the employee we are creating a login for
  loginRole = 'employee';
  loginPassword = '';
  loginError = signal('');
  employees = signal<any[]>([]);
    departments = signal<any[]>([]);
  error = signal('');
  formError = signal('');
  showForm = signal(false);
    permissionList = [
    
    { key: 'manage_employees', label: 'Manage employees' },
    { key: 'manage_departments', label: 'Manage departments' },
    { key: 'approve_leave', label: 'Approve leave' },
    { key: 'manage_tasks', label: 'Manage tasks' },
    { key: 'view_reports', label: 'View reports' },
  ];
  
  editingId = signal<number | null>(null); // null = adding, a number = editing that employee
  userName = this.auth.getUser()?.name;
  isAdmin = this.auth.getUser()?.role === 'super_admin';

  goToMyPage() {
    this.router.navigate(['/my-page']);
  }
  newEmp = this.emptyEmployee();

  emptyEmployee() {
    return {
      employee_id: '',
      full_name: '',
      email: '',
      phone: '',
      designation: '',
      department: '',
      joining_date: '',
      status: 'Active',
            permissions: [] as string[],
                  role: 'employee',
    };
  }

  ngOnInit() {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.loadEmployees();
    this.loadDepartments();
  }

  
  loadEmployees() {
    this.auth.getEmployees().subscribe({
      next: (data) => this.employees.set(data),
      error: () => this.error.set('Failed to load employees'),
    });
  }
    loadDepartments() {
    this.auth.getDepartments().subscribe({
      next: (data) => this.departments.set(data),
    });
  }

  openAdd() {
    this.newEmp = this.emptyEmployee();
    this.editingId.set(null);
    this.formError.set('');
    this.showForm.set(true);
  }

  openEdit(emp: any) {
        this.newEmp = {
      ...emp,
      permissions: emp.permissions ? emp.permissions.split(',') : [],
    };
    this.editingId.set(emp.id);
    this.formError.set('');
    this.showForm.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelForm() {
    this.showForm.set(false);
    this.editingId.set(null);
    this.newEmp = this.emptyEmployee();
    this.formError.set('');
  }
   saveEmployee() {
    this.formError.set('');
    this.info.set('');

    const id = this.editingId();
    const request =
      id !== null
        ? this.auth.updateEmployee(id, this.newEmp)
        : this.auth.addEmployee(this.newEmp);

    request.subscribe({
      next: (res: any) => {
        const wasAdding = id === null;
        this.cancelForm();
        this.loadEmployees();

        if (wasAdding && res.temp_password) {
          this.info.set(
            '' + res.login_email +
            '  |  Paswrd: ' + res.temp_password 
          );
        }
      },
      error: (err) => {
        this.formError.set(err.error?.message || 'Could not save employee');
      },
    });
  }

  toggleStatus(emp: any) {
    const newStatus = emp.status === 'Active' ? 'Inactive' : 'Active';

    this.error.set('');
    this.auth.updateStatus(emp.id, newStatus).subscribe({
      next: () => this.loadEmployees(),
      error: () => {
        this.error.set('Could not update status');
        this.loadEmployees();
      },
    });
  }

  deleteEmployee(emp: any) {
    

    this.error.set('');
    this.auth.deleteEmployee(emp.id).subscribe({
      next: () => this.loadEmployees(),
      error: () => this.error.set('Could not delete employee'),
    });
  }
    goToDepartments() {
    this.router.navigate(['/departments']);
  }
    goToLeaves() {
    this.router.navigate(['/leaves']);
  }

    hasPermission(key: string) {
    return this.newEmp.permissions.includes(key);
  }

  togglePermission(key: string) {
    if (this.hasPermission(key)) {
      this.newEmp.permissions = this.newEmp.permissions.filter((p: string) => p !== key);
    } else {
      this.newEmp.permissions = [...this.newEmp.permissions, key];
    }
  }

  permissionText(emp: any) {
    if (!emp.permissions) return '-';
    const labels = emp.permissions
      .split(',')
      .map((k: string) => this.permissionList.find((p) => p.key === k)?.label)
      .filter((label: string | undefined) => !!label);
    return labels.length ? labels.join(', ') : '-';
  }
  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
  goToTasks() {
    this.router.navigate(['/tasks']);
  }
    openLogin(emp: any) {
    this.loginEmp.set(emp);
    this.loginRole = 'employee';
    this.loginPassword = '';
    this.loginError.set('');
    this.info.set('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelLogin() {
    this.loginEmp.set(null);
  }

  saveLogin() {
    const emp = this.loginEmp();
    if (!emp) return;

    this.loginError.set('');
    this.auth.createLogin(emp.id, this.loginRole, this.loginPassword).subscribe({
      next: () => {
        this.info.set('Login created for ' + emp.full_name + ' (' + emp.email + '). Share the password with them.');
        this.loginEmp.set(null);
        this.loadEmployees();
      },
      error: (err) => {
        this.loginError.set(err.error?.message || 'Could not create login (code ' + err.status + ')');
      },
    });
  }

  roleLabel(role: string) {
    const labels: any = {
      super_admin: 'Super Admin',
      hr_manager: 'HR Manager',
      team_lead: 'Team Lead',
      employee: 'Employee',
    };
    return labels[role] || role;
  }
   
  }

 
