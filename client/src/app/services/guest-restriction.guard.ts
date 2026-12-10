import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class GuestRestrictionGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router, private snackBar: MatSnackBar) {}

  canActivate(): boolean | UrlTree {
    if (this.auth.isLoggedInAsGuest()) {
      this.snackBar.open('This feature is locked for Guest users. Please Login or Register to access.', 'Close', { duration: 4000 });
      return this.router.createUrlTree(['/login']);
    }
    return true;
  }
}
