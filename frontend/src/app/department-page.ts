import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-department-page',
  imports: [FormsModule],
  template: `
    <div class="topbar">
      <h2>Departments</h2>
      <button (click)="goBack()">← Back to Dashboard</button>
    </div>

    <div class="layout">
      <!-- LEFT: add + list of departments -->
      <div class="left">
        <form class="form" (ngSubmit)="saveDepartment()">
          <input name="deptName" [(ngModel)]="deptName" placeholder="New department" required />
          <button type="submit" class="save-btn">Add</button>
        </form>

        @if (message()) {
          <p class="success">{{ message() }}</p>
        }
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }

        <ul class="dept-list">
          @for (d of departments(); track d.id) {
<li [class.active]="d.id === selectedId()" (click)="selectDept(d)">
              <span>{{ d.name }}</span>
              <span class="count">{{ employeesOf(d.name).length }}</span>
            </li>
          } @empty {
            <li class="empty">No departments yet.</li>
          }
        </ul>
      </div>

      <!-- RIGHT: employees of the selected department -->
      <div class="right">
        @if (selectedDept(); as dept) {
          <h3>{{ dept.name }}</h3>

          <div class="add-emp">
  <select [(ngModel)]="employeeToAdd">
    <option [ngValue]="null">-- Select employee to add --</option>
    @for (e of employeesNotIn(dept.name); track e.id) {
      <option [ngValue]="e.id">{{ e.full_name }} ({{ e.department || 'No department' }})</option>
    }
  </select>
  <button class="save-btn" (click)="addEmployeeToDept(dept)">Add to {{ dept.name }}</button>
</div>
<table>
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Status</th>
                <th>Head</th>
              </tr>
            </thead>
            <tbody>
              @for (e of employeesOf(dept.name); track e.id) {
                <tr>
                  <td>{{ e.employee_id }}</td>
                  <td>{{ e.full_name }}</td>
                  <td>{{ e.designation }}</td>
                  <td>{{ e.status }}</td>
                  <td>
                    @if (e.id === dept.head_id) {
                      <span class="badge">Head</span>
                      <button class="small-btn" (click)="setHead(dept, null)">Remove</button>
                    } @else {
                      <button class="small-btn" (click)="setHead(dept, e.id)">Make Head</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5">No employees in this department yet.</td></tr>
              }
            </tbody>
          </table>
        } @else {
          <p class="placeholder">Select a department on the left to see its employees.</p>
        }
      </div>
    </div>
  `,
  styles: `
    .topbar { display: flex; justify-content: space-between; align-items: center; background: #3f51b5; color: white; padding: 0 20px; }
    .topbar button { padding: 6px 12px; cursor: pointer; }
    .layout { display: flex; gap: 20px; padding: 20px; align-items: flex-start; }
    .left { width: 300px; }
    .right { flex: 1; }
    .form { display: flex; gap: 8px; margin-bottom: 12px; }
    .form input { flex: 1; padding: 8px; border: 1px solid #ccc; border-radius: 4px; }
    .save-btn { padding: 8px 14px; background: #3f51b5; color: white; border: none; border-radius: 4px; cursor: pointer; }
    .dept-list { list-style: none; margin: 0; padding: 0; border: 1px solid #ddd; border-radius: 6px; }
    .dept-list li { display: flex; justify-content: space-between; padding: 12px; cursor: pointer; border-bottom: 1px solid #eee; }
    .dept-list li:last-child { border-bottom: none; }
    .dept-list li:hover { background: #f5f6fd; }
    .dept-list li.active { background: #3f51b5; color: white; }
    .dept-list li.empty { cursor: default; color: #888; }
    .count { background: #e3e6f8; color: #3f51b5; border-radius: 12px; padding: 0 8px; font-size: 13px; }
    .active .count { background: white; }
    table { width: 100%; border-collapse: collapse; background: white; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #ddd; }
    th { background: #f5f5f5; }
    .badge { background: #4caf50; color: white; padding: 2px 8px; border-radius: 10px; font-size: 12px; margin-right: 6px; }
    .small-btn { padding: 4px 10px; cursor: pointer; }
    .placeholder { color: #888; }
    .error { color: red; }
    .success { color: green; }
    .add-emp { display: flex; gap: 8px; margin: 10px 0 15px; }
.add-emp select { padding: 8px; border: 1px solid #ccc; border-radius: 4px; min-width: 280px; }
  `,
})
export class DepartmentPage implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  departments = signal<any[]>([]);
  employees = signal<any[]>([]);
  selectedId = signal<number | null>(null); 
  error = signal('');
  message = signal('');
  deptName = '';
    employeeToAdd: number | null = null; 

  ngOnInit() {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.loadData();
  }

  loadData() {
    this.auth.getDepartments().subscribe({
      next: (data) => this.departments.set(data),
      error: (err) => this.error.set('Could not load departments (code ' + err.status + ')'),
    });
    this.auth.getEmployees().subscribe({
      next: (data) => this.employees.set(data),
      error: (err) => this.error.set('Could not load employees (code ' + err.status + ')'),
    });
  }

  selectedDept() {
    return this.departments().find((d) => d.id === this.selectedId());
  }

  employeesOf(deptName: string) {
    return this.employees().filter((e) => e.department === deptName);
  }

  saveDepartment() {
    this.error.set('');
    this.message.set('');

    this.auth.addDepartment(this.deptName).subscribe({
      next: () => {
        this.message.set('Department added');
        this.deptName = '';
        this.loadData();
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Could not add department (code ' + err.status + ')');
      },
    });
  }

  setHead(dept: any, headId: number | null) {
    this.error.set('');
    this.message.set('');

    this.auth.setDepartmentHead(dept.id, headId).subscribe({
      next: () => {
        this.message.set(headId ? 'Head updated' : 'Head removed');
        this.loadData();
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Could not update head (code ' + err.status + ')');
      },
    });
  }

  goBack() {
    this.router.navigate(['/dashboard']);
  }

    selectDept(dept: any) {
    this.selectedId.set(dept.id);
    this.employeeToAdd = null;
  }

  employeesNotIn(deptName: string) {
    return this.employees().filter((e) => e.department !== deptName);
  }

  addEmployeeToDept(dept: any) {
    if (this.employeeToAdd === null) {
      this.error.set('Select an employee first');
      return;
    }

    const emp = this.employees().find((e) => e.id === this.employeeToAdd);
    if (!emp) return;

    this.error.set('');
    this.message.set('');

    this.auth.updateEmployee(emp.id, { ...emp, department: dept.name }).subscribe({
      next: () => {
        this.message.set(emp.full_name + ' added to ' + dept.name);
        this.employeeToAdd = null;
        this.loadData();
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Could not add employee (code ' + err.status + ')');
      },
    });
  }
}