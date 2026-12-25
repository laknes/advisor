'use client';

import { Header, Button } from '@/components';
import { useEffect } from 'react';
import { Plus, HelpCircle } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { useEditablePageContent } from '@/components/InlineContentEditor';
import { useEditablePageSettings } from '@/components/usePublicSettings';

const faqsFa = [
  {
    question: "تحلیل روزانه چگونه آماده می‌شود؟",
    answer: "تیم تحلیل‌گران ما بازارها را به‌صورت پیوسته پایش می‌کند و هر روز گزارش‌هایی شامل نقاط ورود، اهداف و ارزیابی ریسک منتشر می‌شود."
  },
  {
    question: "چه بازارهایی پوشش داده می‌شود؟",
    answer: "در حال حاضر بازار سهام تهران، ارز، طلا و فلزات گران‌بها و بازارهای پولی جهانی پوشش داده می‌شود."
  },
  {
    question: "آیا می‌توانم هر زمان اشتراک را لغو کنم؟",
    answer: "بله، مدیریت اشتراک از داشبورد انجام می‌شود و پس از لغو، دسترسی شما تا پایان دوره فعلی باقی می‌ماند."
  },
  {
    question: "تحلیل‌ها تضمین سود هستند؟",
    answer: "خیر. تحلیل‌ها برای تصمیم‌گیری آگاهانه و مدیریت ریسک ارائه می‌شوند و هیچ سناریوی بازار سود قطعی ایجاد نمی‌کند."
  },
  {
    question: "آیا مشاوره اختصاصی هم ارائه می‌شود؟",
    answer: "بله، در طرح‌های ویژه امکان ارتباط مستقیم با کارشناس بازار و دریافت راهنمایی اختصاصی وجود دارد."
  }
];

const faqsEn = [
  {
    question: 'How is daily analysis prepared?',
    answer: 'Our analysts continuously monitor markets and publish daily reports with entry zones, targets, and risk assessments.'
  },
  {
    question: 'Which markets are covered?',
    answer: 'We currently cover Tehran stocks, currencies, gold and precious metals, plus major global money markets.'
  },
  {
    question: 'Can I cancel my subscription at any time?',
    answer: 'Yes. You can manage subscriptions from your dashboard. After cancellation, access remains active until the current billing period ends.'
  },
  {
    question: 'How accurate are trading signals?',
    answer: 'No analysis guarantees success. Our historical performance is strong across multiple markets, with a focus on risk management and long-term consistency.'
  },
  {
    question: 'Do you offer private consulting?',
    answer: 'Yes. Premium plans include direct communication with market experts and dedicated guidance.'
  }
];

export default function FAQPage() {
  const { locale } = useLocale();
  const isEnglish = locale === 'en';
  const pageSettings = useEditablePageSettings('faq', locale);
  const defaults = isEnglish ? {
    titleStart: 'Frequently ', titleEnd: 'Asked Questions', subtitle: 'Answers to common questions about our platform and services.',
    ...Object.fromEntries(faqsEn.flatMap((faq, index) => [[`faq${index + 1}Question`, faq.question], [`faq${index + 1}Answer`, faq.answer]])),
    contactTitle: 'Still have questions?', contactText: 'If you did not find your answer, contact our support team.',
  } : {
    titleStart: 'سوالات ', titleEnd: 'متداول', subtitle: 'پاسخ پرسش‌های رایج درباره پلتفرم و خدمات ما.',
    ...Object.fromEntries(faqsFa.flatMap((faq, index) => [[`faq${index + 1}Question`, faq.question], [`faq${index + 1}Answer`, faq.answer]])),
    contactTitle: 'هنوز سوال دارید؟', contactText: 'اگر پاسخ مورد نظر را پیدا نکردید، با تیم پشتیبانی تماس بگیرید.',
  };
  const content = useEditablePageContent('/faq', locale, defaults);
  useEffect(() => {
    const handleSaved = (event: Event) => {
      const detail = (event as CustomEvent<{ pageKey: string; locale: string; key: string; value: string }>).detail;
      if (detail.pageKey !== '/faq' || detail.locale !== locale || !detail.key.startsWith('faq')) return;
      const match = detail.key.match(/^faq(\d+)(Question|Answer)$/);
      if (!match) return;
      const field = `faq${match[1]}${match[2]}`;
      const node = document.querySelector<HTMLElement>(`[data-inline-edit="${locale}.text-${Number(match[1]) - 1}-${match[2] === 'Question' ? 'question' : 'answer'}"]`);
      if (node) node.textContent = detail.value;
    };
    window.addEventListener('inline-content-saved', handleSaved);
    return () => window.removeEventListener('inline-content-saved', handleSaved);
  }, [locale]);
  useEffect(() => {
    const registerContent = () => {
      document.querySelectorAll<HTMLElement>('[data-inline-dynamic="true"]').forEach((node) => {
        const key = node.dataset.inlineEdit || '';
        const value = node.textContent || '';
        const prefix = 'faq';
        const questionMatch = key.match(/^text-(\d+)-question$/);
        const answerMatch = key.match(/^text-(\d+)-answer$/);
        const index = Number((questionMatch || answerMatch)?.[1]);
        const field = questionMatch ? 'Question' : answerMatch ? 'Answer' : '';
        if (!field || !Number.isInteger(index)) return;
        const label = `${prefix} ${index + 1} ${field.toLowerCase()}`;
        node.dataset.inlineLabel = label;
        const contentKey = `${prefix}${index + 1}${field}`;
        const saved = ((window as Window & { __inlineSaved?: Record<string, string> }).__inlineSaved || {})[`/faq:${locale}.${contentKey}`];
        if (saved !== undefined) node.textContent = saved;
        window.dispatchEvent(new CustomEvent('inline-content-register', { detail: { pageKey: '/faq', locale, key: contentKey, label, value: saved ?? value } }));
      });
    };
    window.addEventListener('inline-content-ready', registerContent);
    const timer = window.setTimeout(registerContent, 500);
    return () => { window.removeEventListener('inline-content-ready', registerContent); window.clearTimeout(timer); };
  }, [locale]);
  const faqs = (isEnglish ? faqsEn : faqsFa).map((_, index) => ({
    question: content[`faq${index + 1}Question`], answer: content[`faq${index + 1}Answer`],
  }));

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
              {content.subtitle}
            </p>
          </div>

      {pageSettings.body ? (
        <div className="whitespace-pre-line rounded-2xl bg-white p-8 text-lg leading-relaxed text-secondary-700 shadow-xl">{pageSettings.body}</div>
      ) : <>
      <div className="space-y-4">
            {faqs.map((faq, index) => (
              <FAQItem key={index} index={index} question={faq.question} answer={faq.answer} locale={locale} />
            ))}
          </div>

          <div className="glass-surface mt-20 text-center p-12 rounded-3xl shadow-xl">
            <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <HelpCircle className="w-8 h-8 text-primary-600" />
            </div>
            <h2 className="text-2xl font-bold text-secondary-900 mb-4">{content.contactTitle}</h2>
            <p className="text-secondary-600 mb-8 max-w-md mx-auto">
              {content.contactText}
            </p>
            <Button size="lg" className="px-10 h-14">{isEnglish ? 'Contact support' : 'تماس با پشتیبانی'}</Button>
          </div>
          </>}
        </div>
      </main>
    </div>
  );
}

function FAQItem({ index, question, answer, locale }: { index: number; question: string; answer: string; locale: 'fa' | 'en' }) {
  return (
    <div className="glass-surface rounded-2xl shadow-sm overflow-hidden">
      <div className="flex w-full items-center justify-between p-6 text-right">
        <span data-inline-edit={`text-${index}-question`} data-inline-label={`FAQ ${index + 1} question`} data-inline-original={question} data-inline-persistent="true" data-inline-dynamic="true" className="text-lg font-bold text-secondary-900">{question}</span>
        <button type="button" aria-expanded="false" aria-label={locale === 'fa' ? 'نمایش پاسخ' : 'Show answer'} className="p-2 rounded-lg bg-secondary-100 text-secondary-500 transition-colors">
          <Plus className="w-5 h-5" />
        </button>
      </div>
      <div data-inline-edit={`text-${index}-answer`} data-inline-label={`FAQ ${index + 1} answer`} data-inline-original={answer} data-inline-persistent="true" data-inline-dynamic="true" className="p-6 pt-0 text-secondary-600 leading-relaxed text-lg border-t border-secondary-50 mt-4">{answer}</div>
    </div>
  );
}

