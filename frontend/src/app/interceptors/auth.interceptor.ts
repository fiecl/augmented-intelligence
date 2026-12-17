import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Attaches the Bearer token to every outgoing API call.
 *
 * On 401 (missing / invalid / expired token), log out and send to /login.
 *
 * On 403 (authenticated but action not allowed — e.g. "Not your session",
 * or a backend constraint rewritten), DO NOT log out. Let the error
 * propagate so the component can display the actual message. Logging out
 * on any 403 was the cause of "delete category sends me to login".
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const token = auth.getToken();
  const authedReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authedReq).pipe(
    catchError(err => {
      if (err.status === 401) {
        auth.logout();
        router.navigate(['/login']);
      }
      return throwError(() => err);
    })
  );
};
