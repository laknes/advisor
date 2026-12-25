'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  CheckCircle2,
  FileText,
  Globe2,
  LineChart,
  LockKeyhole,
  Radar,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  WalletCards,
} from 'lucide-react';

import { Header, Footer, Button, Card } from '@/components';
import { useLocale } from '@/components/LocaleProvider';
import { useEditablePageSettings } from '@/components/usePublicSettings';

const fadeInUp = {
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.55, ease: 'easeOut' },
};

const stagger = {
  animate: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const stats = [
  { label: 'بازار تحت پوشش', value: '۴+', detail: 'بورس، طلا، ارز و فارکس' },
  { label: 'نوع تحلیل', value: '۳', detail: 'کوتاه‌مدت، بلندمدت و ویژه' },
  { label: 'تمرکز اصلی', value: 'ریسک', detail: 'تصمیم‌گیری بدون هیجان' },
];

const values = [
  {
    icon: ShieldCheck,
    title: 'شفافیت در تحلیل',
    text: 'هر تحلیل با سناریو، محدوده ورود، هدف، حد ریسک و منطق تصمیم منتشر می‌شود تا کاربر بداند پشت هر پیشنهاد چه فرضیاتی وجود دارد.',
  },
  {
    icon: Target,
    title: 'تمرکز روی تصمیم قابل اجرا',
    text: 'هدف ما تولید متن‌های طولانی و مبهم نیست؛ خروجی باید به تصمیم عملی، اولویت‌بندی بازار و مدیریت سرمایه کمک کند.',
  },
  {
    icon: LockKeyhole,
    title: 'حفظ استقلال کاربر',
    text: 'سرمایه گذاری موسوی ابزار تصمیم‌سازی است، نه وعده سود قطعی. ما ریسک‌ها را روشن می‌کنیم تا انتخاب نهایی آگاهانه‌تر باشد.',
  },
];

const process = [
  {
    icon: Radar,
    title: 'رصد داده‌های بازار',
    text: 'قیمت، روند، حجم، رویدادهای اثرگذار و رفتار بین‌بازاری به‌صورت پیوسته پایش می‌شود.',
  },
  {
    icon: BarChart3,
    title: 'تحلیل تکنیکال و بنیادی',
    text: 'سناریوها با ترکیبی از ساختار قیمت، سطوح کلیدی، وضعیت اقتصاد کلان و جریان نقدینگی بررسی می‌شوند.',
  },
  {
    icon: FileText,
    title: 'تبدیل به گزارش کاربردی',
    text: 'نتیجه تحلیل در قالب گزارش قابل خواندن، سیگنال، هشدار و پیشنهاد مدیریت ریسک در اختیار کاربر قرار می‌گیرد.',
  },
  {
    icon: BellRing,
    title: 'پیگیری و به‌روزرسانی',
    text: 'با تغییر شرایط بازار، تحلیل‌ها و هشدارها به‌روزرسانی می‌شوند تا تصمیم‌ها روی داده قدیمی نمانند.',
  },
];

const markets = [
  { icon: Globe2, title: 'فارکس', text: 'تحلیل جفت‌ارزهای اصلی، روند دلار جهانی و نقاط حساس معاملاتی.' },
  { icon: Sparkles, title: 'طلا و فلزات', text: 'بررسی اونس جهانی، طلا، سطوح حمایتی و سناریوهای ریسک‌گریز.' },
  { icon: WalletCards, title: 'ارز و کریپتو', text: 'پیگیری ارزهای مهم، جریان نقدینگی و فرصت‌های چنددارایی.' },
];

const trustItems = [
  'بیان شفاف ریسک و عدم ارائه وعده سود قطعی',
  'تفکیک تحلیل رایگان، اشتراکی و ویژه',
  'پایش چندبازاری برای کاهش تصمیم‌های تک‌بعدی',
  'تمرکز روی مدیریت سرمایه، نه فقط نقطه ورود',
  'طراحی فارسی و قابل استفاده برای سرمایه‌گذار ایرانی',
  'اتصال تحلیل‌ها به داشبورد، واچ‌لیست و هشدارها',
];

export default function AboutPage() {
  const { locale } = useLocale();
  const isEnglish = locale === 'en';
  const pageSettings = useEditablePageSettings('about', locale);

  const localizedStats = isEnglish
    ? [
        { label: 'Markets Covered', value: '4+', detail: 'Stocks, gold, currencies, and forex' },
        { label: 'Analysis Types', value: '3', detail: 'Short-term, long-term, and premium' },
        { label: 'Core Focus', value: 'Risk', detail: 'Emotion-free decisions' },
      ]
    : stats;

  const localizedValues = isEnglish
    ? [
        {
          icon: ShieldCheck,
          title: 'Transparent Analysis',
          text: 'Every analysis includes scenario, entry zone, targets, risk boundary, and rationale so users understand the assumptions behind each signal.',
        },
        {
          icon: Target,
          title: 'Actionable Decisions',
          text: 'Our goal is not long ambiguous commentary; output must support practical decisions, market prioritization, and capital management.',
        },
        {
          icon: LockKeyhole,
          title: 'User Independence',
          text: 'Mousavi Investment is a decision-support tool, not a guaranteed-profit promise. We highlight risk so final choices are more informed.',
        },
      ]
    : values;

  const localizedProcess = isEnglish
    ? [
        {
          icon: Radar,
          title: 'Market Data Monitoring',
          text: 'Price action, trend, volume, key events, and cross-market behavior are monitored continuously.',
        },
        {
          icon: BarChart3,
          title: 'Technical & Fundamental Analysis',
          text: 'Scenarios are evaluated using price structure, key levels, macro context, and liquidity flow.',
        },
        {
          icon: FileText,
          title: 'Actionable Reporting',
          text: 'Insights are delivered as readable reports, signals, alerts, and risk-management suggestions.',
        },
        {
          icon: BellRing,
          title: 'Follow-up & Updates',
          text: 'When market conditions change, analyses and alerts are updated so decisions are not based on stale data.',
        },
      ]
    : process;

  const localizedMarkets = isEnglish
    ? [
        { icon: Globe2, title: 'Forex', text: 'Analyze major currency pairs, USD trend, and key trading zones.' },
        { icon: Sparkles, title: 'Gold & Metals', text: 'Review global spot gold, support zones, and risk-off scenarios.' },
        { icon: WalletCards, title: 'Currencies & Crypto', text: 'Monitor major currencies, liquidity flow, and multi-asset opportunities.' },
      ]
    : markets;

  const localizedTrustItems = isEnglish
    ? [
        'Transparent risk communication without guaranteed-profit claims',
        'Clear separation of free, subscription, and premium analyses',
        'Cross-market monitoring to reduce one-dimensional decisions',
        'Focus on capital management, not just entry points',
        'A practical product design tailored for Persian-speaking investors',
        'Analyses connected to dashboard, watchlist, and alerts',
      ]
    : trustItems;

  const audienceItems = isEnglish
    ? ['Short-term traders', 'Long-term investors', 'Analysis-first users', 'Personal portfolio managers']
    : ['معامله‌گر کوتاه‌مدت', 'سرمایه‌گذار بلندمدت', 'کاربر علاقه‌مند به تحلیل', 'مدیر پورتفوی شخصی'];

  return (
    <div className="site-page min-h-screen overflow-hidden bg-[#160022] text-white">
      <Header isAuthenticated={false} />

      <main>
        {pageSettings.body ? (
          <section className="py-20 md:py-32">
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
              <h1 className="text-4xl font-black leading-tight md:text-6xl">
                {pageSettings.title || (isEnglish ? 'About Mousavi Investment' : 'درباره سرمایه گذاری موسوی')}
              </h1>
              <p className="mt-8 whitespace-pre-line text-lg leading-9 text-slate-300">{pageSettings.body}</p>
            </div>
          </section>
        ) : <>
        <section className="relative overflow-hidden border-b border-white/10 py-16 md:py-24">
          <div className="aurora-grid absolute inset-0 opacity-45" />
          <div className="absolute inset-x-0 top-0 h-80 bg-[radial-gradient(circle_at_top,#8b5cf655,transparent_60%)]" />

          <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:px-8">
            <motion.div initial="initial" animate="animate" variants={stagger} className="space-y-8 lg:order-2">
              <motion.h1 variants={fadeInUp} className="max-w-4xl text-4xl font-black leading-tight md:text-6xl">
                {pageSettings.title || <>
                  {isEnglish ? 'About Mousavi Investment' : 'درباره سرمایه گذاری موسوی'}
                  <span className="block text-primary-100">{isEnglish ? 'Market analysis turned into actionable decisions' : 'تحلیل بازار، تبدیل‌شده به تصمیم قابل اجرا'}</span>
                </>}
              </motion.h1>
              <motion.p variants={fadeInUp} className="max-w-3xl text-lg leading-9 text-slate-300">
                {isEnglish
                  ? 'Mousavi Investment is built for investors who want a clearer decision path across fragmented data, long reports, and market noise. We combine analysis, risk management, and market-tracking tools in one structured experience.'
                  : 'سرمایه گذاری موسوی برای سرمایه‌گذارانی ساخته شده که می‌خواهند بین داده‌های پراکنده بازار، گزارش‌های طولانی و هیجان لحظه‌ای، یک مسیر روشن‌تر برای تصمیم‌گیری داشته باشند. ما تحلیل، مدیریت ریسک و ابزارهای پیگیری بازار را در یک تجربه فارسی و منظم کنار هم قرار می‌دهیم.'}
              </motion.p>
              <motion.div variants={fadeInUp} className="flex flex-col gap-4 sm:flex-row">
                <a href="https://t.me/mousavi_investment" target="_blank" rel="noreferrer">
                  <Button size="lg" className="h-14 w-full px-8 sm:w-auto" rightIcon={<ArrowLeft className="h-5 w-5" />}>
                    {isEnglish ? 'Request premium access' : 'درخواست اشتراک ویژه'}
                  </Button>
                </a>
                <Link href={`/${locale}/markets`}>
                  <Button variant="outline" size="lg" className="h-14 w-full px-8 sm:w-auto">
                    {isEnglish ? 'Covered markets' : 'بازارهای تحت پوشش'}
                  </Button>
                </Link>
              </motion.div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: -36 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }} className="lg:order-1">
              <Card className="relative border-white/10 bg-white/[0.08] p-5 shadow-2xl md:p-7">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-black text-primary-100">{isEnglish ? 'Decision view' : 'نمای تصمیم‌سازی'}</p>
                    <h2 className="mt-2 text-2xl font-black">{isEnglish ? 'From data to action' : 'از داده تا اقدام'}</h2>
                  </div>
                  <div className="rounded-lg bg-primary-100/15 p-3 text-primary-100">
                    <LineChart className="h-7 w-7" />
                  </div>
                </div>

                <div className="space-y-4">
                    {(isEnglish
                      ? [
                          { label: 'Market trend', value: 'Cautiously bullish', width: '78%' },
                          { label: 'Risk level', value: 'Medium', width: '54%' },
                          { label: 'Scenario strength', value: 'High', width: '86%' },
                        ]
                      : [
                          { label: 'روند بازار', value: 'صعودی محتاطانه', width: '78%' },
                          { label: 'سطح ریسک', value: 'متوسط', width: '54%' },
                          { label: 'قدرت سناریو', value: 'بالا', width: '86%' },
                        ]).map((item) => (
                    <div key={item.label} className="rounded-lg border border-white/10 bg-black/20 p-4">
                      <div className="mb-3 flex items-center justify-between gap-4">
                        <span className="text-sm font-bold text-slate-300">{item.label}</span>
                        <span className="font-black text-white">{item.value}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <motion.div initial={{ width: 0 }} animate={{ width: item.width }} transition={{ duration: 1.1, delay: 0.2 }} className="h-full rounded-full bg-gradient-to-l from-white to-primary-200" />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  {localizedStats.map((stat) => (
                    <div key={stat.label} className="rounded-lg border border-white/10 bg-white/[0.06] p-3">
                      <p className="text-2xl font-black text-primary-100">{stat.value}</p>
                      <p className="mt-1 text-xs font-black text-white">{stat.label}</p>
                      <p className="mt-2 text-[11px] leading-5 text-slate-400">{stat.detail}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </motion.div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
              <SectionIntro
                title={isEnglish ? 'Our mission' : 'ماموریت ما'}
                subtitle={isEnglish ? 'Helping better decisions in volatile markets' : 'کمک به تصمیم‌گیری آگاهانه در بازارهای پرنوسان'}
                text={isEnglish ? 'We believe strong investing is not just one signal; it is trend awareness, risk understanding, timing discipline, and execution consistency. Mousavi Investment makes these parts simpler and clearer.' : 'ما باور داریم سرمایه‌گذاری خوب فقط پیدا کردن یک سیگنال نیست؛ ترکیبی از فهم روند، شناخت ریسک، زمان‌بندی مناسب و پایبندی به برنامه است. سرمایه گذاری موسوی تلاش می‌کند این اجزا را ساده، شفاف و قابل پیگیری کند.'}
              />
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {localizedValues.map((item) => (
                  <InfoCard key={item.title} {...item} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-white/10 bg-white/[0.04] py-16 md:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionTitle title={isEnglish ? 'How we work' : 'روش کار ما'} subtitle={isEnglish ? 'Every report follows a clear workflow so output is more than a generic opinion.' : 'هر گزارش از یک مسیر مشخص عبور می‌کند تا خروجی آن فقط یک نظر کلی نباشد.'} />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              {localizedProcess.map((item, index) => (
                <ProcessCard key={item.title} index={index + 1} {...item} />
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionTitle title={isEnglish ? 'Markets we cover' : 'بازارهایی که پوشش می‌دهیم'} subtitle={isEnglish ? 'The platform is built for a cross-market view because risk and opportunity rarely live in just one chart.' : 'پلتفرم برای نگاه چندبازاری طراحی شده، چون ریسک و فرصت معمولاً فقط در یک نمودار دیده نمی‌شود.'} />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
              {localizedMarkets.map((item) => (
                <InfoCard key={item.title} {...item} />
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_1fr] lg:px-8">
            <Card className="border-white/10 bg-white/[0.08] p-6 md:p-8">
              <Users className="mb-6 h-9 w-9 text-primary-100" />
              <h2 className="text-3xl font-black leading-tight md:text-4xl">{isEnglish ? 'Who is this for?' : 'برای چه کسانی ساخته شده‌ایم؟'}</h2>
              <p className="mt-5 text-base leading-8 text-slate-300">
                {isEnglish
                  ? 'This platform is designed for active traders, long-term investors, portfolio managers, and users who want structured, data-driven financial decisions.'
                  : 'این پلتفرم برای معامله‌گران فعال، سرمایه‌گذاران بلندمدت، مدیران پورتفو و کاربرانی طراحی شده که می‌خواهند تصمیم‌های مالی خود را با نظم، داده و تحلیل حرفه‌ای‌تر دنبال کنند.'}
              </p>
              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {audienceItems.map((item) => (
                  <div key={item} className="rounded-lg border border-white/10 bg-black/20 px-4 py-3 text-sm font-black text-slate-200">
                    {item}
                  </div>
                ))}
              </div>
            </Card>

            <Card className="border-primary-100/30 !bg-white p-6 !text-secondary-900 shadow-xl shadow-primary-900/10 md:p-8">
              <ShieldCheck className="mb-6 h-9 w-9 text-primary-700" />
              <h2 className="text-3xl font-black leading-tight md:text-4xl">{isEnglish ? 'Why investors trust us' : 'چرا به ما اعتماد می‌کنید؟'}</h2>
              <div className="mt-7 space-y-4">
                {localizedTrustItems.map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-primary-700" />
                    <p className="text-sm font-bold leading-7 text-secondary-800 md:text-base">{item}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </section>

        <section className="relative overflow-hidden py-20 md:py-28">
          <div className="absolute inset-x-6 inset-y-0 rounded-lg bg-gradient-to-l from-white/20 via-white/10 to-primary-200/20 blur-2xl" />
          <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="text-4xl font-black leading-tight md:text-6xl">{isEnglish ? 'Ready to see markets with more clarity?' : 'آماده‌اید بازار را شفاف‌تر ببینید؟'}</h2>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-9 text-slate-300">
              {isEnglish ? 'Start from Markets, choose a plan that fits your strategy, and follow analysis that leads to actionable decisions.' : 'از صفحه بازارها شروع کنید، پلن مناسب خود را انتخاب کنید و تحلیل‌هایی را دنبال کنید که به تصمیم‌های قابل اجرا نزدیک‌ترند.'}
            </p>
            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
              <Link href={`/${locale}/markets`}>
                <Button size="lg" className="h-14 px-10" rightIcon={<ArrowLeft className="h-5 w-5" />}>
                  {isEnglish ? 'Start with markets' : 'شروع از بازارها'}
                </Button>
              </Link>
              <Link href={`/${locale}/faq`}>
                <Button size="lg" variant="outline" className="h-14 px-10">
                  {isEnglish ? 'FAQ' : 'سوالات متداول'}
                </Button>
              </Link>
            </div>
          </div>
        </section>
        </>}
      </main>

      <Footer />
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mb-12 text-center">
      <h2 className="text-3xl font-black leading-tight md:text-5xl">{title}</h2>
      <p className="mx-auto mt-4 max-w-3xl text-base leading-8 text-slate-300 md:text-lg">{subtitle}</p>
    </motion.div>
  );
}

function SectionIntro({ title, subtitle, text }: { title: string; subtitle: string; text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <p className="mb-3 text-sm font-black text-primary-100">{title}</p>
      <h2 className="text-3xl font-black leading-tight md:text-5xl">{subtitle}</h2>
      <p className="mt-5 text-base leading-9 text-slate-300 md:text-lg">{text}</p>
    </motion.div>
  );
}

function InfoCard({ icon: Icon, title, text }: { icon: React.ElementType; title: string; text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Card className="h-full border-white/10 bg-white/[0.07] p-5">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100/15 text-primary-100">
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="text-xl font-black text-white">{title}</h3>
        <p className="mt-4 text-sm leading-7 text-slate-300">{text}</p>
      </Card>
    </motion.div>
  );
}

function ProcessCard({ icon: Icon, title, text, index }: { icon: React.ElementType; title: string; text: string; index: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Card className="relative h-full border-white/10 bg-white/[0.07] p-5">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-primary-900">
            <Icon className="h-6 w-6" />
          </div>
          <span className="font-mono text-3xl font-black text-white/20">{String(index).padStart(2, '0')}</span>
        </div>
        <h3 className="text-xl font-black text-white">{title}</h3>
        <p className="mt-4 text-sm leading-7 text-slate-300">{text}</p>
      </Card>
    </motion.div>
  );
}

