import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule],
  template: `
    <div class="wrapper">
      <form class="card" (ngSubmit)="onLogin()">
        <h2>Login</h2>
        <label>Email</label>
        <input type="email" name="email" [(ngModel)]="email" required />
        <label>Password</label>
        <input type="password" name="password" [(ngModel)]="password" required />
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        <button type="submit" [disabled]="loading()">
          {{ loading() ? 'Logging in...' : 'Login' }}
        </button>
      </form>
    </div>
  `,
  styles: `
    .wrapper { display: flex; justify-content: center; align-items: center; height: 100vh; background: #f0f2f5; }
    .card { background: white; padding: 30px; width: 320px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,.1); display: flex; flex-direction: column; gap: 10px; }
    input { padding: 10px; border: 1px solid #ccc; border-radius: 4px; }
    button { padding: 10px; background: #3f51b5; color: white; border: none; border-radius: 4px; cursor: pointer; }
    button:disabled { opacity: .6; }
    .error { color: red; margin: 0; }
  `,
})
export class LoginPage {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  error = signal('');
  loading = signal(false);

  onLogin() {
    this.error.set('');
    this.loading.set(true);

    this.auth.login(this.email, this.password).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.router.navigate([res.user.role === 'super_admin' ? '/dashboard' : '/my-page']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Could not connect to server');
      },
    });
  }
}