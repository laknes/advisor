'use client';

import { Header, Card, CardContent } from '@/components';
import { useLocale } from '@/components/LocaleProvider';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import { useEditablePageContent } from '@/components/InlineContentEditor';
import { useEditablePageSettings } from '@/components/usePublicSettings';

export default function DisclaimerPage() {
  const { locale } = useLocale();
  const isEnglish = locale === 'en';
  const pageSettings = useEditablePageSettings('disclaimer', locale);
  const content = useEditablePageContent('/disclaimer', locale, isEnglish ? {
    titleStart: 'Risk ', titleEnd: 'Disclaimer', subtitle: 'Please read this financial risk notice carefully.',
    warningTitle: 'High Risk Warning', warningBody: 'Trading in financial markets carries high risk and is not suitable for everyone. You may lose part or all of your initial capital.',
    section1Title: 'Not Financial Advice', section1Body: 'All content, analysis, and signals from Mousavi Investment are for educational and informational purposes only. Your investment decisions are solely your responsibility.',
    section2Title: 'Past Performance', section2Body: 'Past performance does not guarantee future results. No statistic or performance example on this site guarantees similar profits or outcomes for you.',
    section3Title: 'Information Accuracy', section3Body: 'We strive for accuracy, but market conditions can change rapidly. Mousavi Investment does not guarantee completeness or absolute accuracy of all information and is not liable for losses caused by reliance on this content.',
  } : {
    titleStart: 'سلب ', titleEnd: 'مسئولیت', subtitle: 'لطفاً این توضیح درباره ریسک مالی را با دقت بخوانید.',
    warningTitle: 'هشدار ریسک بالا', warningBody: 'معامله در بازارهای مالی با ریسک بالا همراه است و برای همه سرمایه‌گذاران مناسب نیست. ممکن است بخشی یا همه سرمایه اولیه خود را از دست بدهید.',
    section1Title: 'توصیه مالی نیست', section1Body: 'محتوا، تحلیل‌ها و سیگنال‌های سرمایه گذاری موسوی فقط برای آموزش و اطلاع‌رسانی ارائه می‌شوند. تصمیم‌های سرمایه‌گذاری شما کاملاً بر عهده خودتان است.',
    section2Title: 'عملکرد گذشته', section2Body: 'عملکرد گذشته تضمینی برای نتیجه آینده نیست. هیچ آمار یا نمونه عملکردی در سایت، سود یا نتیجه مشابه را برای شما تضمین نمی‌کند.',
    section3Title: 'دقت اطلاعات', section3Body: 'ما برای دقت اطلاعات تلاش می‌کنیم، اما شرایط بازار می‌تواند سریع تغییر کند. سرمایه گذاری موسوی کامل بودن یا دقت قطعی همه اطلاعات را تضمین نمی‌کند و مسئول زیان ناشی از اتکا به محتوا نیست.',
  });

  return (
    <div className="site-page min-h-screen bg-[#160022] text-white">
      <Header isAuthenticated={false} />

      <main className="py-20 md:py-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tight mb-6">
              {pageSettings.title || <>{content.titleStart}<span className="text-red-300">{content.titleEnd}</span></>}
            </h1>
            <p className="text-xl text-slate-300 font-medium">
              {content.subtitle}
            </p>
          </div>

          <Card className="border-none shadow-xl bg-white overflow-hidden rounded-3xl">
            <CardContent className="p-8 md:p-12 space-y-10">
              {pageSettings.body ? (
                <div className="whitespace-pre-line text-lg leading-relaxed text-secondary-600">{pageSettings.body}</div>
              ) : <>
              <div className="bg-red-50 border-l-4 border-red-500 p-6 rounded-r-2xl mb-10">
                <div className="flex items-center gap-3 mb-2">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                  <h2 className="text-xl font-bold text-red-900">{content.warningTitle}</h2>
                </div>
                <p className="text-red-800 font-medium">
                  {content.warningBody}
                </p>
              </div>

              <section>
                <div className="flex items-center gap-3 mb-4">
                  <Info className="w-6 h-6 text-primary-600" />
                  <h2 className="text-2xl font-bold text-secondary-900">{content.section1Title}</h2>
                </div>
                <p className="text-secondary-600 leading-relaxed text-lg">
                  {content.section1Body}
                </p>
              </section>

              <section>
                <div className="flex items-center gap-3 mb-4">
                  <ShieldAlert className="w-6 h-6 text-primary-600" />
                  <h2 className="text-2xl font-bold text-secondary-900">{content.section2Title}</h2>
                </div>
                <p className="text-secondary-600 leading-relaxed text-lg">
                  {content.section2Body}
                </p>
              </section>

              <section className="bg-secondary-50 p-8 rounded-2xl border border-secondary-100">
                <h2 className="text-xl font-bold text-secondary-900 mb-4">{content.section3Title}</h2>
                <p className="text-secondary-600 leading-relaxed italic">
                  {content.section3Body}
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

