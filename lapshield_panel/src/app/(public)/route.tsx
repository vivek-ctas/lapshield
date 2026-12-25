import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, Button, FormField, LapShieldLoaderSVG, OtpInput, useMinimumLoaderTime } from '@/components/ui';
import { AuthShowcase } from '@/components/auth/AuthShowcase';
import { getAccessToken } from '@/utils/apiFetch';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_LENGTH = 6;
const DEFAULT_COOLDOWN_SECONDS = 60;

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function LoginPage() {
  const { isAuthenticated, isLoading, sendOtp, verifyOtp } = useAuth();
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [cooldown, setCooldown] = useState<{ email: string; until: number } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [otpTouched, setOtpTouched] = useState(false);
  const [otpSubmitted, setOtpSubmitted] = useState(false);
  const [attemptsExceeded, setAttemptsExceeded] = useState(false);

  const trimmedEmail = email.trim();
  const normalizedEmail = trimmedEmail.toLowerCase();
  const emailValidationError = !trimmedEmail
    ? 'Work email is required.'
    : !EMAIL_RE.test(trimmedEmail)
      ? 'Please enter a valid work email address.'
      : '';
  const showEmailError = (emailSubmitted || emailTouched) && Boolean(emailValidationError);

  const otpValidationError =
    otp.length !== OTP_LENGTH ? `Enter the ${OTP_LENGTH}-digit verification code.` : '';
  const showOtpError = (otpSubmitted || otpTouched) && Boolean(otpValidationError);

  const cooldownSec =
    cooldown && cooldown.email === normalizedEmail
      ? Math.max(0, Math.ceil((cooldown.until - nowTick) / 1000))
      : 0;

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [cooldownSec]);

  // Show the loader only while verifying an existing session on the login page;
  // a fresh no-token visit must not flash it.
  const showInitialLoader = useMinimumLoaderTime(isLoading && Boolean(getAccessToken()));

  if (showInitialLoader) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] p-6">
        <LapShieldLoaderSVG theme="light" label="ADMIN PANEL" className="h-64 sm:h-72 w-auto" />
      </div>
    );
  }

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const startCooldown = (waitSec: number, targetEmail: string) => {
    const now = Date.now();
    setCooldown({
      email: targetEmail.trim().toLowerCase(),
      until: now + Math.max(1, Math.round(waitSec)) * 1000,
    });
    setNowTick(now);
  };

  const requestOtp = async (targetEmail: string, isResend = false) => {
    const trimmed = targetEmail.trim();
    if (!trimmed || !EMAIL_RE.test(trimmed)) {
      setError('Please enter a valid work email address.');
      return false;
    }

    setSubmitting(true);
    setError('');
    setInfo('');
    try {
      const res = await sendOtp(trimmed);
      setOtp('');
      setOtpTouched(false);
      setOtpSubmitted(false);
      setAttemptsExceeded(false);
      setChallengeId(res.challengeId || '');
      setInfo(res.message || (isResend ? `New OTP sent to ${trimmed}` : `OTP sent to ${trimmed}`));
      startCooldown(res.cooldownSeconds ?? DEFAULT_COOLDOWN_SECONDS, trimmed);
      return true;
    } catch (err: unknown) {
      const msg = errorMessage(err, 'Unable to send code. Please try again.');
      const waitMatch = msg.match(/(\d+)\s*s\b/i);
      if (waitMatch) startCooldown(Number(waitMatch[1]), trimmed);
      setError(msg);
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailSubmitted(true);
    setError('');
    if (emailValidationError) return;
    if (await requestOtp(trimmedEmail)) {
      setStep('otp');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpSubmitted(true);
    if (otpValidationError) {
      setError(otpValidationError);
      return;
    }
    if (!challengeId) {
      setError('OTP session is missing. Please resend OTP.');
      return;
    }
    if (attemptsExceeded) {
      setError('Too many invalid attempts. Please resend OTP to continue.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await verifyOtp(trimmedEmail, otp, challengeId);
    } catch (err: unknown) {
      const msg = errorMessage(err, 'Invalid or expired code.');
      const isMaxAttempts =
        /too many invalid attempts|maximum attempts|too many attempts/i.test(msg);
      if (isMaxAttempts) {
        setAttemptsExceeded(true);
        setChallengeId('');
        setError('Too many invalid attempts. This OTP is no longer valid. Please resend OTP.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-6xl rounded-3xl border border-border bg-white shadow-[0_20px_60px_-15px_rgba(11,23,42,0.18)] overflow-hidden grid lg:grid-cols-2">
        {/* Left showcase */}
        <AuthShowcase />

        {/* Right auth card */}
        <div className="relative flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-slate-50/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/3 right-1/4 h-64 w-64 rounded-full bg-[#2D4DE0]/10 blur-3xl"
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
            {/* Top Lapshield primary gradient accent bar */}
            <div className="h-[3px] w-full bg-gradient-to-r from-[#2D4DE0] via-[#4C2CE8] to-[#38BDF8]" />

            <div className="p-6 sm:p-8">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary mb-3">
                <ShieldCheck size={13} />
                RBAC &amp; OTP ACCESS
              </div>

              <h1 className="font-display text-2xl font-bold text-foreground">Welcome back</h1>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                {step === 'email'
                  ? 'Sign in with your authorized work email to receive a one-time OTP.'
                  : `Enter the ${OTP_LENGTH}-digit verification code sent to ${trimmedEmail}.`}
              </p>

              {error && (
                <Alert
                  tone="error"
                  message={error}
                  className="mt-5"
                />
              )}

              {step === 'email' ? (
                <form onSubmit={handleSendOtp} noValidate className="mt-6 space-y-5">
                  <FormField
                    label="Work Email"
                    required
                    error={showEmailError ? emailValidationError : undefined}
                  >
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError('');
                      }}
                      onBlur={() => setEmailTouched(true)}
                      aria-invalid={showEmailError || undefined}
                      placeholder="you@lapshield.in"
                      className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 transition-all ${
                        showEmailError
                          ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
                          : 'border-input focus:border-primary focus:ring-primary/20'
                      }`}
                    />
                  </FormField>

                  <Button
                    type="submit"
                    loading={submitting}
                    size="lg"
                    className="w-full bg-gradient-to-r from-[#2D4DE0] to-[#4C2CE8] hover:opacity-95 text-white font-semibold rounded-xl shadow-sm"
                  >
                    Continue
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} noValidate className="mt-5 space-y-5">
                  {info && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800">
                      <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-600" />
                      <span>{info}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <FormField
                      label="Verification Code"
                      required
                      error={showOtpError ? otpValidationError : undefined}
                    >
                      <OtpInput
                        value={otp}
                        onChange={(val) => {
                          setOtp(val);
                          if (error) setError('');
                        }}
                        disabled={submitting}
                        autoFocus
                        invalid={showOtpError}
                        variant="light"
                      />
                    </FormField>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Sent to {trimmedEmail}</span>
                      <span>Expires in 10 min</span>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    loading={submitting}
                    disabled={attemptsExceeded}
                    size="lg"
                    className="w-full bg-gradient-to-r from-[#2D4DE0] to-[#4C2CE8] hover:opacity-95 text-white font-semibold uppercase tracking-wide rounded-xl shadow-sm"
                  >
                    Verify &amp; Login
                  </Button>

                  {attemptsExceeded && (
                    <p className="text-xs text-amber-700 text-center -mt-1">
                      This code was locked after too many invalid attempts. Resend OTP to get a new code.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={cooldownSec > 0 || submitting}
                      onClick={() => {
                        setOtpTouched(false);
                        setOtpSubmitted(false);
                        setAttemptsExceeded(false);
                        setChallengeId('');
                        setError('');
                        void requestOtp(trimmedEmail, true);
                      }}
                      className="rounded-xl border border-border bg-white px-3 py-2.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary disabled:opacity-50 transition-colors"
                    >
                      {cooldownSec > 0 ? `Resend OTP (${cooldownSec}s)` : 'Resend OTP'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setStep('email');
                        setOtp('');
                        setError('');
                        setInfo('');
                        setChallengeId('');
                        setAttemptsExceeded(false);
                        setEmailTouched(false);
                        setEmailSubmitted(false);
                        setOtpTouched(false);
                        setOtpSubmitted(false);
                      }}
                      className="rounded-xl border border-border bg-white px-3 py-2.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                    >
                      Use another email
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-6 border-t border-border pt-4 text-center text-[11px] text-muted-foreground">
                Role-based permissions &amp; authentication activity logged
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
