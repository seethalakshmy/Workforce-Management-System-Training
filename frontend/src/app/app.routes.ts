import { Routes } from '@angular/router';
import { LoginPage } from './login-page';
import { DashboardPage } from './dashboard-page';
import { DepartmentPage } from './department-page';
import { TaskPage } from './task-page';
import { LeavePage } from './leave-page';
import { MyPage } from './my-page';
import { permissionGuard, loggedInGuard, superAdminGuard } from './guards';
export const routes: Routes = [
    { path: 'login', component: LoginPage },
{ path: 'dashboard', component: DashboardPage, canActivate: [superAdminGuard] },
{ path: 'employees', component: DashboardPage, canActivate: [permissionGuard('manage_employees')] },  { path: 'departments', component: DepartmentPage, canActivate: [permissionGuard] },
  { path: 'tasks', component: TaskPage, canActivate: [permissionGuard] },
{ path: 'leaves', component: LeavePage, canActivate: [loggedInGuard] },
  { path: 'my-page', component: MyPage, canActivate: [loggedInGuard] },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' },
];