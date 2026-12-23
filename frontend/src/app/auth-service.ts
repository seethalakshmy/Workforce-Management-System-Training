import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private api = 'http://localhost:3000/api';

  login(email: string, password: string) {
    return this.http
      .post<{ user: any }>(`${this.api}/auth/login`, { email, password })
      .pipe(tap((res) => localStorage.setItem('user', JSON.stringify(res.user))));
  }
  logout() {
    localStorage.removeItem('user');
  }
  isLoggedIn() {
    return !!localStorage.getItem('user');
  }
  getUser() {
    return JSON.parse(localStorage.getItem('user') || 'null');
  }
  can(key: string) {
    const user = this.getUser();
    if (user?.role === 'super_admin') return true;
    return (user?.permissions || '').split(',').includes(key);
  }

  getEmployees() {
    return this.http.get<any[]>(`${this.api}/employees`);
  }
  addEmployee(employee: any) {
    return this.http.post(`${this.api}/employees`, employee);
  }
  deleteEmployee(id: number) {
    return this.http.delete(`${this.api}/employees/${id}`);
  }
  updateStatus(id: number, status: string) {
    return this.http.put(`${this.api}/employees/${id}/status`, { status });
  }
  updateEmployee(id: number, employee: any) {
    return this.http.put(`${this.api}/employees/${id}`, employee);
  }
  getDepartments() {
    return this.http.get<any[]>(`${this.api}/departments`);
  }
  addDepartment(name: string) {
    return this.http.post(`${this.api}/departments`, { name });
  }
  setDepartmentHead(id: number, headId: number | null) {
    return this.http.put(`${this.api}/departments/${id}/head`, { head_id: headId });
  }
  getTasks() {
    return this.http.get<any[]>(`${this.api}/tasks`);
  }
  addTask(task: any) {
    return this.http.post(`${this.api}/tasks`, task);
  }
  updateTaskStatus(id: number, status: string) {
    return this.http.put(`${this.api}/tasks/${id}/status`, { status });
  }
  getLeaves() {
    return this.http.get<any[]>(`${this.api}/leaves`);
  }
  applyLeave(leave: any) {
    return this.http.post(`${this.api}/leaves`, { ...leave, user_id: this.getUser()?.id });
  }
  approveLeave(id: number) {
    return this.http.put(`${this.api}/leaves/${id}/approve`, { user_id: this.getUser()?.id });
  }
  rejectLeave(id: number) {
    return this.http.put(`${this.api}/leaves/${id}/reject`, { user_id: this.getUser()?.id });
  }
  getAttendance() {
    return this.http.get<any[]>(`${this.api}/attendance`);
  }
  markAttendance(action: 'in' | 'out') {
    return this.http.post(`${this.api}/attendance/${action}`, { user_id: this.getUser()?.id });
  }
  createLogin(id: number, role: string, password: string) {
    return this.http.post(`${this.api}/employees/${id}/login`, { role, password });
  }
}