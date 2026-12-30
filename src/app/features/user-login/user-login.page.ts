import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { SupabaseAuthService } from '../../core/services/supabase-auth.service';

@Component({
  selector: 'app-user-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-login.page.html',
  styleUrl: '../admin-login/admin-login.page.scss',
})
export class UserLoginPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(SupabaseAuthService);
  protected readonly busy = signal(false);
  protected readonly showPassword = signal(false);

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.auth.authError.set('');
    try {
      await this.auth.signInUser(
        this.form.controls.email.value,
        this.form.controls.password.value,
      );
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : '/book');
    } catch (error) {
      this.auth.authError.set(
        error instanceof Error ? error.message : 'Unable to sign in. Please try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
