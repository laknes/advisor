'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Header, Footer, Card, Button } from '@/components';
import { apiGet, apiPut } from '@/lib/apiClient';
import { useLocale } from '@/components/LocaleProvider';
import { getAuthHeaders } from '@/lib/clientAuth';
import Link from 'next/link';
import { ArrowRight, Bug, CheckCircle2, ChevronLeft, Save, Settings } from 'lucide-react';

interface SiteSetting { id: string; key: string; value: unknown; group: string; label: string; description?: string | null; type: string; isPublic: boolean; }
type Locale = 'fa' | 'en';

const groups: Record<Locale, Record<string, string>> = {
  fa: { payments: 'مدیریت درگاه‌های پرداخت ایرانی', market_data_free: 'APIهای رایگان دیتای واقعی بازار', market_data: 'مدیریت API دیتای واقعی بازار', billing: 'تنظیمات مالی و واحد پول', content: 'محتوای سایت', pages: 'ویرایش صفحات سایت', seo: 'سئو', contact: 'راه‌های ارتباطی', otp: 'کد یکبار مصرف', general: 'تنظیمات عمومی', system: 'تنظیمات سیستم' },
  en: { payments: 'Iranian payment gateways', market_data_free: 'Free real market data APIs', market_data: 'Real market data APIs', billing: 'Billing and currency', content: 'Site content', pages: 'Edit site pages', seo: 'SEO', contact: 'Contact details', otp: 'One-time password', general: 'General settings', system: 'System settings' },
};
const descriptions: Record<Locale, Record<string, string>> = {
  fa: { payments: 'کلیدها، وضعیت فعال بودن، حالت عملیاتی و callback درگاه‌های پرداخت را مدیریت کنید.', market_data: 'URL و API key سرویس‌های قیمت بازار را اینجا وارد کنید.', market_data_free: 'Providerهای رایگان دریافت دیتای واقعی بازار را پیکربندی کنید.', pages: 'عنوان و متن فارسی و انگلیسی صفحات عمومی را ویرایش کنید. متن‌ها بدون HTML ذخیره می‌شوند و خط خالی پاراگراف جدید می‌سازد.', contact: 'اطلاعات تماس، شبکه‌های اجتماعی و ثبت تیکت را مدیریت کنید.', otp: 'ورود با شماره موبایل و تنظیمات سرویس پیامک را مدیریت کنید.' },
  en: { payments: 'Manage payment gateway keys, activation status, live mode, and callbacks.', market_data: 'Configure URLs and API keys for market price services.', market_data_free: 'Configure free providers for real market data.', pages: 'Edit titles and plain text for public pages in Persian and English. A blank line starts a new paragraph.', contact: 'Manage contact details, social links, and ticket submission.', otp: 'Manage mobile login and SMS provider settings.' },
};
const editablePageNames: Record<string, Record<Locale, string>> = {
  terms: { fa: 'قوانین و مقررات', en: 'Terms and conditions' },
  privacy: { fa: 'حریم خصوصی', en: 'Privacy policy' },
  disclaimer: { fa: 'سلب مسئولیت', en: 'Disclaimer' },
  faq: { fa: 'سوالات متداول', en: 'Frequently asked questions' },
  about: { fa: 'درباره ما', en: 'About us' },
  education: { fa: 'آموزش', en: 'Education' },
};
const faLabels: Record<string, string> = {
  site_name: 'نام فارسی سایت', site_name_en: 'نام انگلیسی سایت', site_tagline: 'شعار سایت', site_logo_url: 'لوگوی سایت', site_favicon_url: 'فاوآیکون سایت', contact_menu_enabled: 'فعال بودن منوی تماس', support_email: 'ایمیل پشتیبانی', support_phone: 'تلفن پشتیبانی', online_chat_url: 'آدرس چت آنلاین', online_chat_label: 'عنوان چت آنلاین', support_ticket_enabled: 'فعال بودن ثبت تیکت', telegram_url: 'آدرس تلگرام', instagram_url: 'آدرس اینستاگرام', whatsapp_url: 'آدرس واتساپ', linkedin_url: 'آدرس لینکدین', contact_note: 'متن راهنمای تماس', maintenance_mode: 'حالت تعمیر و نگهداری', allow_signup: 'اجازه ثبت‌نام کاربران', otp_enabled: 'فعال بودن ورود با کد یکبار مصرف', otp_code_length: 'تعداد ارقام کد یکبار مصرف', otp_ttl_minutes: 'مدت اعتبار کد (دقیقه)', otp_resend_seconds: 'فاصله ارسال مجدد کد (ثانیه)', otp_max_attempts: 'حداکثر تلاش برای ورود کد', otp_dev_show_code: 'نمایش کد فقط در توسعه', otp_sms_provider: 'سرویس پیامک', otp_sms_api_key: 'کلید API پیامک (قدیمی)', otp_sms_sender: 'شماره ارسال‌کننده پیامک (قدیمی)', kavenegar_api_key: 'کلید API کاوه‌نگار', kavenegar_template: 'الگوی کد یکبار مصرف کاوه‌نگار', melipayamak_username: 'نام کاربری ملی‌پیامک', melipayamak_password: 'رمز عبور ملی‌پیامک', melipayamak_pattern_code: 'شناسه پترن ملی‌پیامک', sms_ir_api_key: 'کلید API اس‌ام‌اس‌آی‌آر', sms_ir_template_id: 'شناسه الگوی اس‌ام‌اس‌آی‌آر', sms_ir_parameter_name: 'نام متغیر قالب SMS.ir (مثلاً Code)', ippanel_api_key: 'کلید API آی‌پی‌پنل', ippanel_originator: 'شماره خط آی‌پی‌پنل', ippanel_pattern_code: 'شناسه الگوی آی‌پی‌پنل', default_currency: 'واحد پول پیش‌فرض', payment_default_gateway: 'درگاه پرداخت ایرانی پیش‌فرض', payment_callback_url: 'آدرس بازگشت پرداخت', market_data_enabled: 'فعال بودن همگام‌سازی داده بازار', market_data_refresh_seconds: 'فاصله به‌روزرسانی (ثانیه)', market_data_default_free_provider: 'provider رایگان پیش‌فرض', market_data_provider_priority: 'ترتیب اولویت providerها', frankfurter_enabled: 'فعال بودن Frankfurter', frankfurter_base_url: 'آدرس API Frankfurter', frankfurter_api_key: 'کلید API Frankfurter', frankfurter_docs_url: 'مستندات Frankfurter', metals_api_enabled: 'فعال بودن Metals-API', metals_api_base_url: 'آدرس API Metals-API', metals_api_api_key: 'کلید API Metals-API', metals_api_docs_url: 'مستندات Metals-API', hero_title: 'عنوان بخش اصلی صفحه', hero_subtitle: 'زیرعنوان بخش اصلی صفحه', hero_banner_url: 'آدرس تصویر بنر صفحه اصلی', seo_title: 'عنوان سئو', seo_description: 'توضیحات سئو',
};
const enLabels: Record<string, string> = {
  site_name: 'Persian site name', site_name_en: 'English site name', site_tagline: 'Site tagline', site_logo_url: 'Site logo', site_favicon_url: 'Site favicon', contact_menu_enabled: 'Contact menu enabled', support_email: 'Support email', support_phone: 'Support phone', online_chat_url: 'Online chat URL', online_chat_label: 'Online chat label', support_ticket_enabled: 'Ticket submission enabled', telegram_url: 'Telegram URL', instagram_url: 'Instagram URL', whatsapp_url: 'WhatsApp URL', linkedin_url: 'LinkedIn URL', contact_note: 'Contact menu note', maintenance_mode: 'Maintenance mode', allow_signup: 'Allow user sign-up', otp_enabled: 'OTP login enabled', otp_code_length: 'OTP code length', otp_ttl_minutes: 'OTP expiry in minutes', otp_resend_seconds: 'OTP resend delay in seconds', otp_max_attempts: 'Maximum OTP attempts', otp_dev_show_code: 'Show OTP code in development only', otp_sms_provider: 'SMS provider', otp_sms_api_key: 'SMS API key (legacy)', otp_sms_sender: 'SMS sender number (legacy)', kavenegar_api_key: 'Kavenegar API key', kavenegar_template: 'Kavenegar OTP template', melipayamak_username: 'Melipayamak username', melipayamak_password: 'Melipayamak password', melipayamak_pattern_code: 'Melipayamak pattern code', sms_ir_api_key: 'SMS.ir API key', sms_ir_template_id: 'SMS.ir template ID', sms_ir_parameter_name: 'SMS.ir template variable name (e.g. Code)', ippanel_api_key: 'IPPanel API key', ippanel_originator: 'IPPanel sender line', ippanel_pattern_code: 'IPPanel pattern code', default_currency: 'Default currency', payment_default_gateway: 'Default Iranian payment gateway', payment_callback_url: 'Payment callback URL', market_data_enabled: 'Market data sync enabled', market_data_refresh_seconds: 'Refresh interval in seconds', market_data_default_free_provider: 'Default free market data provider', market_data_provider_priority: 'Provider priority order', frankfurter_enabled: 'Frankfurter enabled', frankfurter_base_url: 'Frankfurter base URL', frankfurter_api_key: 'Frankfurter API key', frankfurter_docs_url: 'Frankfurter docs URL', metals_api_enabled: 'Metals-API enabled', metals_api_base_url: 'Metals-API base URL', metals_api_api_key: 'Metals-API API key', metals_api_docs_url: 'Metals-API docs URL', hero_title: 'Hero title', hero_subtitle: 'Hero subtitle', hero_banner_url: 'Homepage hero banner URL', seo_title: 'SEO title', seo_description: 'SEO description',
};
const selectOptions: Record<string, Array<{ value: string; fa: string; en: string }>> = {
  otp_sms_provider: [
    { value: 'manual', fa: 'دستی (فقط توسعه)', en: 'Manual (development only)' },
    { value: 'kavenegar', fa: 'کاوه‌نگار', en: 'Kavenegar' },
    { value: 'melipayamak', fa: 'ملی‌پیامک', en: 'Melipayamak' },
    { value: 'sms_ir', fa: 'اس‌ام‌اس‌آی‌آر (SMS.ir)', en: 'SMS.ir' },
    { value: 'ippanel', fa: 'آی‌پی‌پنل (IPPanel)', en: 'IPPanel' },
  ],
};
const isPersian = (value: string) => /[\u0600-\u06FF]/.test(value);
const fallbackLabel = (key: string) => key.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');

export function AdminSettingsPage({ groupFilter }: { groupFilter?: string }) {
  const { locale } = useLocale();
  const language: Locale = locale === 'fa' ? 'fa' : 'en';
  const isFa = language === 'fa';
  const [settings, setSettings] = useState<SiteSetting[]>([]);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [status, setStatus] = useState('');
  const [uploadingImageKey, setUploadingImageKey] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiGet<{ settings: SiteSetting[] }>('/api/admin/settings', true).then((data) => {
      if (!mounted) return;
      setSettings(data.settings);
      setValues(Object.fromEntries(data.settings.map((setting) => [setting.key, setting.value])));
    }).catch((error) => { if (mounted) setStatus(error instanceof Error ? error.message : (isFa ? 'بارگذاری تنظیمات انجام نشد.' : 'Failed to load settings.')); });
    return () => { mounted = false; };
  }, [isFa]);

  const groupedSettings = useMemo(() => settings.reduce<Record<string, SiteSetting[]>>((result, setting) => {
    result[setting.group] = result[setting.group] || [];
    result[setting.group].push(setting);
    return result;
  }, {}), [settings]);
  const filteredSettings = groupFilter ? settings.filter((setting) => setting.group === groupFilter) : settings;
  const activeGroup = groupFilter ?? '';
  const filteredGroups = groupFilter
    ? { [groupFilter]: groupedSettings[groupFilter] ?? [] }
    : groupedSettings;
  const labelFor = (setting: SiteSetting) => {
    const pageMatch = setting.key.match(/^page_(terms|privacy|disclaimer|faq|about|education)_(fa|en)_(title|body)$/);
    if (pageMatch) {
      const [, page, settingLocale, field] = pageMatch;
      const pageName = editablePageNames[page][settingLocale as Locale];
      const fieldName = field === 'title'
        ? (settingLocale === 'fa' ? 'عنوان فارسی' : 'Page title')
        : (settingLocale === 'fa' ? 'متن فارسی' : 'Page content');
      return `${pageName} - ${fieldName}`;
    }
    return (isFa ? faLabels[setting.key] : enLabels[setting.key]) || (isFa ? (isPersian(setting.label) ? setting.label : fallbackLabel(setting.key)) : (isPersian(setting.label) ? fallbackLabel(setting.key) : setting.label));
  };
  const descriptionFor = (setting: SiteSetting) => setting.description && isPersian(setting.description) === isFa ? setting.description : null;

  const handleSiteImageUpload = async (key: string, file?: File) => {
    if (!file) return;
    setUploadingImageKey(key);
    setStatus(isFa ? 'در حال آپلود تصویر روی سرور...' : 'Uploading image to the server...');

    const body = new FormData();
    body.append('file', file);

    try {
      const response = await fetch('/api/admin/uploads/site-image', {
        method: 'POST',
        headers: getAuthHeaders(),
        body,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || (isFa ? 'آپلود تصویر انجام نشد.' : 'Image upload failed.'));

      await apiPut('/api/admin/settings', {
        settings: [{ key, value: result.data.url }],
      }, true);
      setValues((current) => ({ ...current, [key]: result.data.url }));
      setSettings((current) => current.map((setting) => setting.key === key ? { ...setting, value: result.data.url } : setting));
      setStatus(isFa ? 'تصویر روی سرور آپلود و تنظیم آن ذخیره شد.' : 'Image uploaded to the server and saved to site settings.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : (isFa ? 'آپلود تصویر انجام نشد.' : 'Image upload failed.'));
    } finally {
      setUploadingImageKey(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(isFa ? 'در حال ذخیره تنظیمات...' : 'Saving settings...');
    try {
      const data = await apiPut<{ settings: SiteSetting[] }>('/api/admin/settings', { settings: filteredSettings.map((setting) => ({ key: setting.key, value: values[setting.key] })) }, true);
      setSettings(data.settings);
      setValues(Object.fromEntries(data.settings.map((setting) => [setting.key, setting.value])));
      setStatus(isFa ? 'تنظیمات با موفقیت ذخیره شد.' : 'Settings saved successfully.');
    } catch (error) { setStatus(error instanceof Error ? error.message : (isFa ? 'ذخیره تنظیمات انجام نشد.' : 'Failed to save settings.')); }
  };

  if (!groupFilter) return <div className="admin-page platform-settings-page min-h-screen bg-secondary-50">
    <Header isAuthenticated userName={isFa ? 'مدیر' : 'Admin'} />
    <main className="py-12 md:py-20"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end"><div>
        <div className="mb-4 inline-flex rounded-lg border border-primary-200/60 bg-white/70 p-3 text-primary-700 shadow-lg shadow-primary-900/5 backdrop-blur-xl"><Settings className="h-6 w-6" /></div>
        <h1 className="text-4xl font-black tracking-tight text-secondary-900">{isFa ? <>تنظیمات <span className="text-primary-600">پلتفرم</span></> : <>Platform <span className="text-primary-600">Settings</span></>}</h1>
        <p className="mt-2 max-w-3xl text-lg font-medium text-secondary-500">{isFa ? 'هر بخش را جداگانه باز کنید تا تنظیمات مرتبط را سریع‌تر و با تمرکز بیشتر مدیریت کنید.' : 'Open a section to manage its related settings in a focused workspace.'}</p>
      </div><div className="flex flex-wrap items-center gap-3">{status && <span className="text-sm font-bold text-secondary-500">{status}</span>}<Link href={`/${locale}/admin`} className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-white/70 px-4 py-3 text-sm font-black text-primary-800 shadow-sm backdrop-blur-xl transition hover:border-primary-400 hover:bg-white"><ArrowRight className="h-4 w-4" />{isFa ? 'بازگشت به مدیریت' : 'Back to admin'}</Link></div></div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{Object.entries(groupedSettings).map(([group, items]) => <Link key={group} href={`/${locale}/admin/settings/${group}`} className="group"><Card className="glass-surface h-full border-none p-6 shadow-lg transition group-hover:-translate-y-1 group-hover:shadow-xl"><div className="flex items-start justify-between gap-4"><div className="rounded-lg bg-primary-50 p-3 text-primary-600"><Settings className="h-5 w-5" /></div><ChevronLeft className="h-5 w-5 text-secondary-400 transition group-hover:-translate-x-1 group-hover:text-primary-600" /></div><h2 className="mt-6 text-xl font-black text-secondary-900">{groups[language][group] || (isFa ? 'سایر تنظیمات' : 'Other settings')}</h2><p className="mt-2 min-h-10 text-sm font-medium leading-6 text-secondary-500">{descriptions[language][group] || (isFa ? 'گزینه‌های مرتبط با این بخش را مشاهده و مدیریت کنید.' : 'Review and manage settings related to this section.')}</p><div className="mt-5 border-t border-secondary-100 pt-4 text-sm font-black text-primary-600">{items.length} {isFa ? 'گزینه برای تنظیم' : 'settings'}</div></Card></Link>)}</div>
      <Card className="glass-surface mt-6 flex flex-col items-start justify-between gap-4 border-none p-5 shadow-lg sm:flex-row sm:items-center"><div className="flex items-center gap-4"><div className="rounded-lg bg-primary-50 p-3 text-primary-600"><Bug className="h-5 w-5" /></div><div><h2 className="font-black text-secondary-900">{isFa ? 'لاگ‌ها و خطاهای سایت' : 'Site logs and errors'}</h2><p className="text-sm font-medium text-secondary-500">{isFa ? 'خطاهای سرور، مرورگر و پردازش پس‌زمینه را بررسی کنید.' : 'Review server, browser, and background process errors.'}</p></div></div><Link href={`/${locale}/admin/logs`} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-primary-200 bg-white px-4 py-2.5 text-sm font-black text-primary-700 shadow-sm transition hover:border-primary-400">{isFa ? 'مشاهده لاگ‌ها' : 'View logs'}</Link></Card>
    </div></main><Footer />
  </div>;

  return <div className="admin-page platform-settings-page min-h-screen bg-secondary-50">
    <Header isAuthenticated userName={isFa ? 'مدیر' : 'Admin'} />
    <main className="py-12 md:py-20"><form onSubmit={handleSubmit} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end"><div>
        <div className="mb-4 inline-flex rounded-2xl border border-primary-200/60 bg-white/70 p-3 text-primary-700 shadow-lg shadow-primary-900/5 backdrop-blur-xl"><Settings className="h-6 w-6" /></div>
        <h1 className="text-4xl font-black tracking-tight text-secondary-900">{groups[language][activeGroup] || (isFa ? 'تنظیمات' : 'Settings')}</h1>
        <p className="mt-2 max-w-3xl text-lg font-medium text-secondary-500">{descriptions[language][activeGroup] || (isFa ? 'گزینه‌های این بخش را مدیریت کنید.' : 'Manage settings for this section.')}</p>
      </div><div className="flex flex-wrap items-center gap-3">{status && <span className="text-sm font-bold text-secondary-500">{status}</span>}<Link href={`/${locale}/admin/settings`} className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-white/70 px-4 py-3 text-sm font-black text-primary-800 shadow-sm backdrop-blur-xl transition hover:border-primary-400 hover:bg-white"><ArrowRight className="h-4 w-4" />{isFa ? 'همه تنظیمات' : 'All settings'}</Link><Button type="submit" size="lg" leftIcon={<Save className="h-5 w-5" />}>{isFa ? 'ذخیره تغییرات' : 'Save changes'}</Button></div></div>
      <div className="grid grid-cols-1 gap-6">{Object.entries(filteredGroups).map(([group, items]) => <Card key={group} className="glass-surface border-none p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between border-b border-secondary-100/70 pb-4"><div><h2 className="text-2xl font-black text-secondary-900">{groups[language][group] || (isFa ? 'سایر تنظیمات' : 'Other settings')}</h2>{descriptions[language][group] && <p className="mt-1 text-sm font-medium text-secondary-500">{descriptions[language][group]}</p>}</div><span className="rounded-xl border border-secondary-200/70 bg-white/60 px-3 py-1 text-xs font-black text-secondary-500 shadow-sm">{items.length} {isFa ? 'مورد' : 'items'}</span></div>
        <div className="space-y-5">{items.map((setting) => <div key={setting.key} className="block"><div className="mb-2 flex items-center justify-between gap-4"><span className="font-bold text-secondary-900">{labelFor(setting)}</span>{setting.isPublic && <span className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-2 py-1 text-xs font-black text-green-700"><CheckCircle2 className="h-3 w-3" />{isFa ? 'عمومی' : 'Public'}</span>}</div>
          {setting.type === 'image' ? <div className="flex flex-wrap items-center gap-4"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon" disabled={uploadingImageKey === setting.key} onChange={(event) => { void handleSiteImageUpload(setting.key, event.target.files?.[0]); event.currentTarget.value = ''; }} className="block w-full max-w-md text-sm text-secondary-600 file:ml-4 file:rounded-lg file:border-0 file:bg-primary-50 file:px-4 file:py-3 file:font-bold file:text-primary-700 hover:file:bg-primary-100 disabled:opacity-50" />{uploadingImageKey === setting.key && <span className="text-sm font-bold text-primary-700">{isFa ? 'در حال آپلود...' : 'Uploading...'}</span>}</div> : setting.type === 'boolean' ? <select value={String(Boolean(values[setting.key]))} onChange={(event) => setValues((current) => ({ ...current, [setting.key]: event.target.value === 'true' }))} className="w-full rounded-lg border border-secondary-200 bg-white px-4 py-3 font-medium text-secondary-900 outline-none focus:border-primary-500"><option value="true">{isFa ? 'فعال' : 'Enabled'}</option><option value="false">{isFa ? 'غیرفعال' : 'Disabled'}</option></select> : setting.type === 'select' && selectOptions[setting.key] ? <select value={String(values[setting.key] ?? '')} onChange={(event) => setValues((current) => ({ ...current, [setting.key]: event.target.value }))} className="w-full rounded-lg border border-secondary-200 bg-white px-4 py-3 font-medium text-secondary-900 outline-none focus:border-primary-500">{selectOptions[setting.key].map((option) => <option key={option.value} value={option.value}>{isFa ? option.fa : option.en}</option>)}</select> : setting.type === 'textarea' ? <textarea value={String(values[setting.key] ?? '')} onChange={(event) => setValues((current) => ({ ...current, [setting.key]: event.target.value }))} rows={setting.key.endsWith('_body') ? 10 : 4} maxLength={10000} className="w-full rounded-lg border border-secondary-200 bg-white px-4 py-3 font-medium text-secondary-900 outline-none focus:border-primary-500" /> : <input type={setting.type === 'email' ? 'email' : setting.type === 'password' ? 'password' : setting.type === 'number' ? 'number' : setting.type === 'url' ? 'url' : 'text'} value={String(values[setting.key] ?? '')} onChange={(event) => setValues((current) => ({ ...current, [setting.key]: event.target.value }))} className="w-full rounded-lg border border-secondary-200 bg-white px-4 py-3 font-medium text-secondary-900 outline-none focus:border-primary-500" />}
          {['site_logo_url', 'site_favicon_url', 'hero_banner_url'].includes(setting.key) && String(values[setting.key] || '') && <div className="mt-3 flex items-center gap-3 rounded-lg border border-secondary-100 bg-secondary-50 p-3"><div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-white shadow-sm"><img src={String(values[setting.key])} alt={labelFor(setting)} className="h-full w-full object-contain p-1" /></div><span className="text-xs font-bold text-secondary-500">{isFa ? 'پیش‌نمایش تصویر فعلی' : 'Current image preview'}</span></div>}{descriptionFor(setting) && <p className="mt-2 text-xs font-medium text-secondary-400">{descriptionFor(setting)}</p>}</div>)}</div>
      </Card>)}</div>
    </form></main><Footer />
  </div>;
}


