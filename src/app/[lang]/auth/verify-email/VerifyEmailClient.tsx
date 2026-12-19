'use client';

import { useState } from 'react';

export function VerifyEmailClient({ token, email, locale }: { token: string; email: string; locale: string }) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const english = locale === 'en';

  async function verify() {
    setLoading(true);
    try {
      const response = await fetch('/api/auth?action=verify-email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, email }),
      });
      const payload = await response.json();
      setMessage(response.ok
        ? (english ? 'Your email is verified. You can now sign in.' : 'ایمیل شما تأیید شد. اکنون می‌توانید وارد شوید.')
        : (payload.error || (english ? 'The link is invalid or expired.' : 'پیوند نامعتبر یا منقضی شده است.')));
    } catch {
      setMessage(english ? 'Could not verify the email. Try again.' : 'تأیید ایمیل انجام نشد. دوباره تلاش کنید.');
    } finally { setLoading(false); }
  }

  return <main className="mx-auto max-w-lg p-8 text-center" dir={english ? 'ltr' : 'rtl'}>
    <h1 className="mb-4 text-2xl font-bold">{english ? 'Verify your email' : 'تأیید ایمیل'}</h1>
    <p className="mb-6">{english ? 'Confirm your email address to enable sign in.' : 'برای فعال شدن ورود، نشانی ایمیل خود را تأیید کنید.'}</p>
    <button className="rounded-lg bg-violet-700 px-5 py-3 text-white disabled:opacity-50" onClick={verify} disabled={loading || !token || !email}>
      {loading ? (english ? 'Verifying…' : 'در حال تأیید…') : (english ? 'Verify email' : 'تأیید ایمیل')}
    </button>
    {message && <p className="mt-5" role="status">{message}</p>}
    <a className="mt-6 block text-violet-700 underline" href={`/${locale}/auth/login`}>{english ? 'Go to sign in' : 'رفتن به صفحه ورود'}</a>
  </main>;
}
