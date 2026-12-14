import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { verifyOtp, resendOtp, apiMessage } from "../../lib/api";
import type { AuthUser } from "../../lib/api";
import { Brand } from "../../components/ui/Brand";
import { LoginStory } from "./LoginStory";

const schema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the six-digit code."),
});

export function OtpVerification({
  email,
  onVerified,
  onBack,
}: {
  email: string;
  onVerified: (user: AuthUser) => void;
  onBack: () => void;
}) {
  const [seconds, setSeconds] = useState(60);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { code: "" },
  });
  const verify = useMutation({ mutationFn: verifyOtp, onSuccess: onVerified });
  const resend = useMutation({
    mutationFn: resendOtp,
    onSuccess: () => {
      setSeconds(60);
      form.reset();
      verify.reset();
    },
  });
  useEffect(() => {
    const timer = window.setInterval(
      () => setSeconds((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="login-page">
      <header className="login-header">
        <div className="page-container login-header-inner">
          <Link to="/">Back to home</Link>
          <Brand />
        </div>
      </header>
      <main className="login-main page-container">
        <div className="login-card">
          <section className="login-form-panel" aria-labelledby="otp-heading">
            <h1 id="otp-heading">Check your email.</h1>
            <p className="login-intro">
              Enter the code sent to <strong>{email}</strong>. It expires in
              five minutes. Check spam too.
            </p>
            <form
              className="login-form"
              onSubmit={form.handleSubmit((values) =>
                verify.mutate(values.code),
              )}
              noValidate
            >
              <div className="login-field">
                <label htmlFor="auth-otp">Verification code</label>
                <div className="login-input-wrap">
                  <input
                    id="auth-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="6-digit code"
                    autoFocus
                    aria-invalid={Boolean(form.formState.errors.code)}
                    aria-describedby={
                      form.formState.errors.code ? "otp-error" : undefined
                    }
                    {...form.register("code")}
                  />
                </div>
                {form.formState.errors.code && (
                  <p id="otp-error" className="login-field-error" role="alert">
                    {form.formState.errors.code.message}
                  </p>
                )}
              </div>
              <button
                className="button button-primary login-submit"
                disabled={verify.isPending || resend.isPending}
                type="submit"
              >
                {verify.isPending ? "Verifying…" : "Verify & continue"}
              </button>
              {verify.isError && (
                <p className="ws-form-error" role="alert">
                  {apiMessage(verify.error)}
                </p>
              )}
            </form>
            <div className="login-create-account">
              <button
                type="button"
                className="landing-text-link"
                onClick={() => resend.mutate()}
                disabled={seconds > 0 || resend.isPending || verify.isPending}
              >
                {resend.isPending
                  ? "Sending…"
                  : seconds > 0
                    ? "Resend code in " + seconds + "s"
                    : "Resend code"}
              </button>
              <button
                type="button"
                onClick={onBack}
                disabled={verify.isPending || resend.isPending}
              >
                Use another email
              </button>
            </div>
            {resend.isSuccess && (
              <p role="status">
                A new code was requested. Use the latest email.
              </p>
            )}
            {resend.isError && (
              <p className="ws-form-error" role="alert">
                {apiMessage(resend.error)}
              </p>
            )}
          </section>
          <LoginStory />
        </div>
      </main>
    </div>
  );
}
