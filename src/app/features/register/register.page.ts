import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { SupabaseAuthService } from '../../core/services/supabase-auth.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return password && confirmPassword && password !== confirmPassword
    ? { passwordsMismatch: true }
    : null;
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.page.html',
  styleUrl: './register.page.scss',
})
export class RegisterPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  protected readonly auth = inject(SupabaseAuthService);
  protected readonly busy = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly success = signal(false);

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, Validators.pattern(/^[0-9+() -]{7,18}$/)]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
      terms: [false, Validators.requiredTrue],
    },
    { validators: passwordsMatch },
  );

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.auth.authError.set('');
    try {
      await this.auth.signUp(
        this.form.controls.email.value,
        this.form.controls.password.value,
        this.form.controls.fullName.value,
        this.form.controls.phone.value,
      );
      this.success.set(true);
    } catch (error) {
      this.auth.authError.set(
        error instanceof Error ? error.message : 'Unable to create your account. Please try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected async goToSignIn(): Promise<void> {
    await this.router.navigateByUrl('/login');
  }
}
