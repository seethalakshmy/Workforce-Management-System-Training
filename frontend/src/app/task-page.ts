import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-task-page',
  imports: [FormsModule],
  template: `
    <div class="topbar">
      <h2>Tasks</h2>
      <button (click)="goBack()">← Back to Dashboard</button>
    </div>

    <div class="content">
      <form class="form" (ngSubmit)="saveTask()">
        <input name="title" [(ngModel)]="newTask.title" placeholder="Task title" required />

        <select name="assigned_to" [(ngModel)]="newTask.assigned_to">
          <option [ngValue]="null">-- Assign to --</option>
          @for (e of activeEmployees(); track e.id) {
            <option [ngValue]="e.id">{{ e.full_name }}</option>
          }
        </select>

        <select name="priority" [(ngModel)]="newTask.priority">
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>

        <input name="due_date" type="date" [(ngModel)]="newTask.due_date" />

        <button type="submit" class="save-btn">Add Task</button>
      </form>

      @if (message()) {
        <p class="success">{{ message() }}</p>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Assigned To</th>
            <th>Priority</th>
            <th>Due Date</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          @for (t of tasks(); track t.id) {
            <tr>
              <td>{{ t.title }}</td>
              <td>{{ t.assigned_name || 'Unassigned' }}</td>
              <td>
                <span class="prio" [class.high]="t.priority === 'High'" [class.medium]="t.priority === 'Medium'" [class.low]="t.priority === 'Low'">
                  {{ t.priority }}
                </span>
              </td>
              <td>{{ t.due_date || '-' }}</td>
              <td>
                <select [ngModel]="t.status" (ngModelChange)="changeStatus(t, $event)">
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Completed">Completed</option>
                </select>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5">No tasks yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .topbar { display: flex; justify-content: space-between; align-items: center; background: #3f51b5; color: white; padding: 0 20px; }
    .topbar button { padding: 6px 12px; cursor: pointer; }
    .content { padding: 20px; }
    .form { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 15px; }
    .form input, .form select, td select { padding: 8px; border: 1px solid #ccc; border-radius: 4px; }
    .form input[name="title"] { width: 260px; }
    .save-btn { padding: 8px 14px; background: #3f51b5; color: white; border: none; border-radius: 4px; cursor: pointer; }
    table { width: 100%; border-collapse: collapse; background: white; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #ddd; }
    th { background: #f5f5f5; }
    .prio { padding: 2px 10px; border-radius: 10px; font-size: 12px; color: white; }
    .prio.high { background: #d32f2f; }
    .prio.medium { background: #f57c00; }
    .prio.low { background: #388e3c; }
    .error { color: red; }
    .success { color: green; }
  `,
})
export class TaskPage implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  tasks = signal<any[]>([]);
  employees = signal<any[]>([]);
  error = signal('');
  message = signal('');

  newTask = this.emptyTask();

  emptyTask() {
    return {
      title: '',
      assigned_to: null as number | null,
      priority: 'Medium',
      due_date: '',
    };
  }

  ngOnInit() {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.loadData();
  }

  loadData() {
    this.auth.getTasks().subscribe({
      next: (data) => this.tasks.set(data),
      error: (err) => this.error.set('Could not load tasks (code ' + err.status + ')'),
    });
    this.auth.getEmployees().subscribe({
      next: (data) => this.employees.set(data),
      error: (err) => this.error.set('Could not load employees (code ' + err.status + ')'),
    });
  }

  // Only active employees can be given tasks
  activeEmployees() {
    return this.employees().filter((e) => e.status === 'Active');
  }

  saveTask() {
    this.error.set('');
    this.message.set('');

    this.auth.addTask(this.newTask).subscribe({
      next: () => {
        this.message.set('Task added');
        this.newTask = this.emptyTask();
        this.loadData();
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Could not add task (code ' + err.status + ')');
      },
    });
  }

  changeStatus(task: any, status: string) {
    this.error.set('');
    this.message.set('');

    this.auth.updateTaskStatus(task.id, status).subscribe({
      next: () => this.loadData(),
      error: (err) => {
        this.error.set(err.error?.message || 'Could not update status (code ' + err.status + ')');
        this.loadData();
      },
    });
  }

  goBack() {
    this.router.navigate(['/dashboard']);
  }
}