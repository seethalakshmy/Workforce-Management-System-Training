import { Component, inject, signal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-my-page',
  imports: [RouterLink],
  template: `
    <div class="topbar">
      <h2>{{ roleLabel() }} Dashboard</h2>
      <div>
        <span>{{ user?.name }}</span>
        <button (click)="logout()">Logout</button>
      </div>
    </div>

    <div class="content">
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (user?.role !== 'super_admin') {
        <p>
          <button class="nav-btn" [disabled]="working()" (click)="mark('in')">Log in</button>
          <button class="nav-btn" [disabled]="!working()" (click)="mark('out')">Out</button>
          {{ working() ? 'You are logged in' : 'You are not logged in' }}
        </p>
      }

      <!-- Buttons shown by permission -->
      <div class="cards">
        @if (can('manage_employees')) {
          <button class="nav-btn" routerLink="/employees">Employees</button>
        }
        @if (can('manage_departments')) {
          <button class="nav-btn" routerLink="/departments">Departments</button>
        }
        @if (user?.role !== 'super_admin') {
          <button class="nav-btn" routerLink="/leaves">Leaves</button>
        }
        @if (can('manage_tasks')) {
          <button class="nav-btn" routerLink="/tasks">Tasks</button>
        }
      </div>

      @if (can('view_reports')) {
        <h3>Reports</h3>
        <p>Active employees: {{ activeCount() }} of {{ employees().length }}</p>
        <p>Completed tasks: {{ completedCount() }} of {{ tasks().length }}</p>
      }

      @if (!user?.permissions) {
        <p>No other sections are assigned to you yet.</p>
      }
    </div>
  `,
  styles: `
    .topbar { display: flex; justify-content: space-between; align-items: center; background: #3f51b5; color: white; padding: 0 20px; }
    .topbar span { margin-right: 15px; }
    .topbar button { padding: 6px 12px; cursor: pointer; }
    .content { padding: 20px; }
    .cards { display: flex; flex-wrap: wrap; gap: 12px; }
    .nav-btn { padding: 10px 18px; background: #3f51b5; color: white; border: none; border-radius: 4px; cursor: pointer; }
    .nav-btn:disabled { opacity: .4; cursor: default; }
    .error { color: red; }
  `,
})
export class MyPage implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  user = this.auth.getUser();
  employees = signal<any[]>([]);
  departments = signal<any[]>([]);
  tasks = signal<any[]>([]);
  error = signal('');

  ngOnInit() {
    const failed = () => this.error.set('Could not load some data');
    this.loadAttendance();
    // Load only what this user is allowed to see
    const reports = this.can('view_reports');
    if (reports || this.can('manage_employees')) this.auth.getEmployees().subscribe({ next: (d) => this.employees.set(d), error: failed });
    if (this.can('manage_departments')) this.auth.getDepartments().subscribe({ next: (d) => this.departments.set(d), error: failed });
    if (reports || this.can('manage_tasks')) this.auth.getTasks().subscribe({ next: (d) => this.tasks.set(d), error: failed });
  }

  working = signal(false);

  loadAttendance() {
    this.auth.getAttendance().subscribe((rows) =>
      this.working.set(rows.some((r) => r.emp_id === this.user?.employee_ref && !r.check_out)),
    );
  }

  mark(action: 'in' | 'out') {
    this.error.set('');
    this.auth.markAttendance(action).subscribe({
      next: () => this.loadAttendance(),
      error: (err) => this.error.set(err.error?.message || 'Could not save attendance'),
    });
  }

  can(key: string) {
    return this.auth.can(key);
  }

  activeCount() {
    return this.employees().filter((e) => e.status === 'Active').length;
  }

  completedCount() {
    return this.tasks().filter((t) => t.status === 'Completed').length;
  }

  roleLabel() {
    const labels: any = { hr_manager: 'HR Manager', team_lead: 'Team Lead', employee: 'Employee', super_admin: 'Super Admin' };
    return labels[this.user?.role] || this.user?.role;
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}