'use client';

import { Header, Button } from '@/components';
import { useLocale } from '@/components/LocaleProvider';
import Link from 'next/link';
import { useEditablePageContent } from '@/components/InlineContentEditor';
import { useEditablePageSettings } from '@/components/usePublicSettings';

export default function PrivacyPage() {
  const { locale } = useLocale();
  const isEnglish = locale === 'en';
  const pageSettings = useEditablePageSettings('privacy', locale);
  const content = useEditablePageContent('/privacy', locale, isEnglish ? {
    title: 'Privacy Policy', section1Title: '1. Introduction', section1Body: 'Mousavi Investment provides a website and services related to portfolio management. This page explains what data we collect and how we protect it when you use our services.',
    section2Title: '2. Data Collection and Use', section2Intro: 'To provide and improve services, we may collect:',
    section2Item1: 'Identity information such as name, email, and phone number', section2Item2: 'Usage information such as visited pages and visit duration', section2Item3: 'Investment information such as portfolio assets and watched symbols', section2Item4: 'Technical device identifiers and analytics data',
    section3Title: '3. How We Use Data', section3Intro: 'Mousavi Investment uses collected data to:',
    section3Item1: 'Provide, maintain, and improve services', section3Item2: 'Notify users about important changes', section3Item3: 'Support users', section3Item4: 'Analyze platform performance and improve user experience', section3Item5: 'Send informational messages with your consent',
    section4Title: '4. Data Security', section4Body: 'Your data security is important to us, but no electronic transfer or storage method is completely risk-free. We apply reasonable safeguards to protect your data.',
    section5Title: '5. Contact Us', section5Body: 'If you have any privacy-related questions, contact us at:',
  } : {
    title: 'حریم خصوصی', section1Title: '۱. مقدمه', section1Body: 'سرمایه گذاری موسوی وب‌سایت و خدمات مرتبط با مدیریت پورتفو را ارائه می‌کند. این صفحه توضیح می‌دهد هنگام استفاده از خدمات، چه داده‌هایی جمع‌آوری می‌شود و چگونه از آن‌ها محافظت می‌کنیم.',
    section2Title: '۲. گردآوری و استفاده از اطلاعات', section2Intro: 'برای ارائه و بهبود خدمات، این اطلاعات ممکن است ثبت شود:',
    section2Item1: 'اطلاعات هویتی مانند نام، ایمیل و شماره تماس', section2Item2: 'اطلاعات استفاده مانند صفحات مشاهده‌شده و زمان بازدید', section2Item3: 'اطلاعات سرمایه‌گذاری مانند دارایی‌های پورتفو و نمادهای تحت نظر', section2Item4: 'شناسه‌های فنی دستگاه و داده‌های تحلیلی',
    section3Title: '۳. کاربرد داده‌ها', section3Intro: 'سرمایه گذاری موسوی از داده‌های ثبت‌شده برای این موارد استفاده می‌کند:',
    section3Item1: 'ارائه، نگهداری و بهبود خدمات', section3Item2: 'اطلاع‌رسانی درباره تغییرات مهم', section3Item3: 'پشتیبانی از کاربران', section3Item4: 'تحلیل عملکرد پلتفرم و بهبود تجربه کاربری', section3Item5: 'ارسال پیام‌های اطلاع‌رسانی با رضایت شما',
    section4Title: '۴. امنیت داده‌ها', section4Body: 'امنیت اطلاعات شما برای ما مهم است، اما هیچ روش انتقال یا نگهداری الکترونیکی کاملاً بدون ریسک نیست. ما از روش‌های معقول برای محافظت از داده‌ها استفاده می‌کنیم.',
    section5Title: '۵. تماس با ما', section5Body: 'اگر درباره حریم خصوصی پرسشی دارید، از این نشانی با ما تماس بگیرید:',
  });

  return (
    <div className="site-page min-h-screen bg-[#160022] text-white">
      <Header isAuthenticated={false} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link href={`/${locale}`} className="text-primary-200 hover:text-white mb-8 inline-block">
          {isEnglish ? 'Back to home' : 'بازگشت به خانه'}
        </Link>

        <h1 className="text-4xl font-bold text-white mb-8">{pageSettings.title || content.title}</h1>

        <div className="glass-surface rounded-lg p-8 text-secondary-700 shadow-xl prose prose-lg max-w-none space-y-6">
          {pageSettings.body ? (
            <div className="whitespace-pre-line">{pageSettings.body}</div>
          ) : <>
          <section>
            <h2 className="text-2xl font-bold text-secondary-900 mt-8 mb-4">{content.section1Title}</h2>
            <p>
              {content.section1Body}
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-secondary-900 mt-8 mb-4">{content.section2Title}</h2>
            <p>{content.section2Intro}</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>{content.section2Item1}</li><li>{content.section2Item2}</li><li>{content.section2Item3}</li><li>{content.section2Item4}</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-secondary-900 mt-8 mb-4">{content.section3Title}</h2>
            <p>{content.section3Intro}</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>{content.section3Item1}</li><li>{content.section3Item2}</li><li>{content.section3Item3}</li><li>{content.section3Item4}</li><li>{content.section3Item5}</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-secondary-900 mt-8 mb-4">{content.section4Title}</h2>
            <p>
              {content.section4Body}
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-secondary-900 mt-8 mb-4">{content.section5Title}</h2>
            <p>
              {content.section5Body}{' '}
              <a href="mailto:privacy@portfolioadvisor.com" className="text-primary-600 hover:text-primary-700">
                privacy@portfolioadvisor.com
              </a>
            </p>
          </section>
          </>}
        </div>

        <div className="mt-12">
          <Link href={`/${locale}`}>
            <Button variant="outline">{isEnglish ? 'Back to home' : 'بازگشت به خانه'}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

