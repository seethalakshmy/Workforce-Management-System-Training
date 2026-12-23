import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth-service';

// Who can approve or reject, based on the role of the person who applied
const APPROVERS: any = {
  employee: ['team_lead', 'hr_manager', 'super_admin'],
  team_lead: ['hr_manager', 'super_admin'],
  hr_manager: ['super_admin'],
};

@Component({
  selector: 'app-leave-page',
  imports: [FormsModule],
  template: `
    <div class="topbar">
      <h2>Leaves</h2>
      <button (click)="goBack()">Back</button>
    </div>
    <div class="content">
      @if (user?.role !== 'super_admin') {
        <form (ngSubmit)="apply()">
          <select name="type" [(ngModel)]="form.leave_type">
            <option>Annual</option>
            <option>Sick</option>
            <option>Casual</option>
          </select>
          <label>From <input type="date" name="from" [(ngModel)]="form.start_date" required /></label>
          <label>To <input type="date" name="to" [(ngModel)]="form.end_date" required /></label>
          <input name="reason" [(ngModel)]="form.reason" placeholder="Reason" />
          <button type="submit">Apply leave</button>
        </form>
      }
      @if (message()) { <p class="success">{{ message() }}</p> }
      @if (error()) { <p class="error">{{ error() }}</p> }

      <table>
        <tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th><th>Action</th></tr>
        @for (l of visibleLeaves(); track l.id) {
          <tr>
            <td>{{ l.employee_name }}</td>
            <td>{{ l.leave_type }}</td>
            <td>{{ l.start_date }}</td>
            <td>{{ l.end_date }}</td>
            <td>{{ l.days }}</td>
            <td>{{ l.reason || '-' }}</td>
            <td>{{ l.status }}</td>
            <td>
              @if (l.status === 'Pending' && canDecide(l)) {
                <button (click)="decide(l, true)">Approve</button>
                <button (click)="decide(l, false)">Reject</button>
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="8">No leave requests yet.</td></tr>
        }
      </table>
    </div>
  `,
  styles: `
    .topbar { display: flex; justify-content: space-between; align-items: center; background: #3f51b5; color: white; padding: 0 20px; }
    .content { padding: 20px; }
    form { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 15px; }
    input, select, button { padding: 6px 10px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #ddd; }
    .error { color: red; }
    .success { color: green; }
  `,
})
export class LeavePage implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  user = this.auth.getUser();
  leaves = signal<any[]>([]);
  error = signal('');
  message = signal('');
  form = { leave_type: 'Annual', start_date: '', end_date: '', reason: '' };

  ngOnInit() {
    this.loadLeaves();
  }

  loadLeaves() {
    this.auth.getLeaves().subscribe({
      next: (data) => this.leaves.set(data),
      error: () => this.error.set('Could not load leaves'),
    });
  }

  canDecide(l: any) {
    const allowed = APPROVERS[l.applicant_role || 'employee'] || [];
    return l.emp_id !== this.user?.employee_ref && allowed.includes(this.user?.role);
  }

  // Own leaves, plus the ones this user can decide
  visibleLeaves() {
    return this.leaves().filter((l) => l.emp_id === this.user?.employee_ref || this.canDecide(l));
  }

  apply() {
    this.send(this.auth.applyLeave(this.form), 'Leave applied');
  }

  decide(l: any, approve: boolean) {
    const request = approve ? this.auth.approveLeave(l.id) : this.auth.rejectLeave(l.id);
    this.send(request, approve ? 'Leave approved' : 'Leave rejected');
  }

  private send(request: any, done: string) {
    this.error.set('');
    this.message.set('');
    request.subscribe({
      next: () => {
        this.message.set(done);
        this.loadLeaves();
      },
      error: (err: any) => this.error.set(err.error?.message || 'Something went wrong'),
    });
  }

  goBack() {
    this.router.navigate(['/dashboard']);
  }
}