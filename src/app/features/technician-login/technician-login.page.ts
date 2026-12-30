import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { SupabaseAuthService } from '../../core/services/supabase-auth.service';

@Component({
  selector: 'app-technician-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './technician-login.page.html',
  styleUrl: '../admin-login/admin-login.page.scss',
})
export class TechnicianLoginPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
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
      await this.auth.signInTechnician(
        this.form.controls.email.value,
        this.form.controls.password.value,
      );
      await this.router.navigateByUrl('/technician-dashboard');
    } catch (error) {
      this.auth.authError.set(
        error instanceof Error ? error.message : 'Unable to sign in. Please try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
