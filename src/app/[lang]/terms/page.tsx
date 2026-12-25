'use client';

import { Header, Card, CardContent } from '@/components';
import { useLocale } from '@/components/LocaleProvider';
import { ShieldCheck, FileText, Scale } from 'lucide-react';
import { useEditablePageContent } from '@/components/InlineContentEditor';
import { useEditablePageSettings } from '@/components/usePublicSettings';

export default function TermsPage() {
  const { locale } = useLocale();
  const isEnglish = locale === 'en';
  const pageSettings = useEditablePageSettings('terms', locale);
  const content = useEditablePageContent('/terms', locale, isEnglish ? {
    titleStart: 'Terms & ', titleEnd: 'Conditions', updated: 'Last updated: June 8, 2026',
    section1Title: '1. Acceptance of Terms', section1Body: 'By accessing and using Mousavi Investment, you agree to these terms. If you do not agree with any part of these terms, please do not use our services.',
    section2Title: '2. Use of Services', section2Body: 'This platform provides market analysis and investment signals for informational purposes only. You are responsible for keeping your account and password secure.',
    section3Title: '3. Subscriptions and Payments', section3Body: 'Subscription fees are charged periodically before each billing period begins. You may cancel your subscription at any time, but unused time in the current period is non-refundable.',
    section4Title: '4. Intellectual Property', section4Body: 'All content, analyses, and signals provided by Mousavi Investment belong to the platform and may not be redistributed, sold, or shared without explicit written permission.',
  } : {
    titleStart: 'قوانین و ', titleEnd: 'مقررات', updated: 'آخرین به‌روزرسانی: ۱۸ خرداد ۱۴۰۵',
    section1Title: '۱. پذیرش قوانین', section1Body: 'با دسترسی و استفاده از سرمایه گذاری موسوی، شما این قوانین را می‌پذیرید. اگر با هر بخش از این شرایط موافق نیستید، لطفاً از خدمات ما استفاده نکنید.',
    section2Title: '۲. استفاده از خدمات', section2Body: 'این پلتفرم تحلیل بازار و سیگنال‌های سرمایه‌گذاری را فقط با هدف اطلاع‌رسانی ارائه می‌کند. نگهداری امن حساب کاربری و رمز عبور بر عهده شماست.',
    section3Title: '۳. اشتراک و پرداخت', section3Body: 'هزینه اشتراک‌ها به‌صورت دوره‌ای و پیش از شروع دوره دریافت می‌شود. شما می‌توانید هر زمان اشتراک خود را لغو کنید، اما بابت بخش استفاده‌نشده دوره جاری بازپرداختی انجام نمی‌شود.',
    section4Title: '۴. مالکیت فکری', section4Body: 'همه محتواها، تحلیل‌ها و سیگنال‌های ارائه‌شده در سرمایه گذاری موسوی متعلق به پلتفرم هستند و بدون اجازه کتبی صریح نباید بازنشر، فروش یا در اختیار دیگران قرار داده شوند.',
  });

  return (
    <div className="site-page min-h-screen bg-[#160022] text-white">
      <Header isAuthenticated={false} />

      <main className="py-20 md:py-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tight mb-6">
              {pageSettings.title || <>{content.titleStart}<span className="text-primary-200">{content.titleEnd}</span></>}
            </h1>
            <p className="text-xl text-slate-300 font-medium">
              {content.updated}
            </p>
          </div>

          <Card className="border-none shadow-xl bg-white overflow-hidden rounded-3xl">
            <CardContent className="p-8 md:p-12 space-y-10">
              {pageSettings.body ? (
                <div className="whitespace-pre-line text-lg leading-relaxed text-secondary-600">{pageSettings.body}</div>
              ) : <>
              <section>
                <div className="flex items-center gap-3 mb-4">
                  <FileText className="w-6 h-6 text-primary-600" />
                  <h2 className="text-2xl font-bold text-secondary-900">{content.section1Title}</h2>
                </div>
                <p className="text-secondary-600 leading-relaxed text-lg">
                  {content.section1Body}
                </p>
              </section>

              <section>
                <div className="flex items-center gap-3 mb-4">
                  <ShieldCheck className="w-6 h-6 text-primary-600" />
                  <h2 className="text-2xl font-bold text-secondary-900">{content.section2Title}</h2>
                </div>
                <p className="text-secondary-600 leading-relaxed text-lg">
                  {content.section2Body}
                </p>
              </section>

              <section>
                <div className="flex items-center gap-3 mb-4">
                  <Scale className="w-6 h-6 text-primary-600" />
                  <h2 className="text-2xl font-bold text-secondary-900">{content.section3Title}</h2>
                </div>
                <p className="text-secondary-600 leading-relaxed text-lg">
                  {content.section3Body}
                </p>
              </section>

              <section className="bg-secondary-50 p-8 rounded-2xl border border-secondary-100">
                <h2 className="text-xl font-bold text-secondary-900 mb-4">{content.section4Title}</h2>
                <p className="text-secondary-600 leading-relaxed italic">
                  {content.section4Body}
                </p>
              </section>
              </>}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

