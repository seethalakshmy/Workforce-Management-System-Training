import { Component, inject, signal, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-attendance-table',
  imports: [DatePipe],
  template: `
    <h3>Attendance</h3>
    <table>
      <tr><th>Date</th><th>Employee ID</th><th>Name</th><th>Department</th><th>Designation</th><th>In</th><th>Out</th><th>Hours</th></tr>
      @for (a of rows(); track a.id) {
        <tr>
          <td>{{ a.check_in | date: 'dd-MM-yyyy' }}</td>
          <td>{{ a.code }}</td>
          <td>{{ a.full_name }}</td>
          <td>{{ a.department }}</td>
          <td>{{ a.designation }}</td>
          <td>{{ a.check_in | date: 'shortTime' }}</td>
          <td>{{ a.check_out ? (a.check_out | date: 'shortTime') : '-' }}</td>
          <td>{{ hours(a) }}</td>
        </tr>
      } @empty {
        <tr><td colspan="8">No attendance yet.</td></tr>
      }
    </table>
  `,
  styles: `
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #ddd; }
    th { background: #f5f5f5; }
  `,
})
export class AttendanceTable implements OnInit {
  private auth = inject(AuthService);
  rows = signal<any[]>([]);

  ngOnInit() {
    this.auth.getAttendance().subscribe((data) => this.rows.set(data));
  }

  hours(a: any) {
    if (!a.check_out) return 'Working';
    return Math.floor(a.minutes / 60) + 'h ' + (a.minutes % 60) + 'm';
  }
}