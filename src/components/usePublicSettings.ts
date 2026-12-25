'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/apiClient';

export type PublicSettings = Record<string, unknown>;

export function usePublicSettings() {
  const [settings, setSettings] = useState<PublicSettings>({});

  useEffect(() => {
    let mounted = true;

    apiGet<{ settings: PublicSettings }>('/api/settings')
      .then((data) => {
        if (mounted) setSettings(data.settings);
      })
      .catch(() => {
        if (mounted) setSettings({});
      });

    return () => {
      mounted = false;
    };
  }, []);

  return settings;
}

export function useEditablePageSettings(page: string, locale: string) {
  const settings = usePublicSettings();
  const keyPrefix = `page_${page}_${locale === 'en' ? 'en' : 'fa'}`;
  const title = settings[`${keyPrefix}_title`];
  const body = settings[`${keyPrefix}_body`];

  return {
    title: typeof title === 'string' ? title : '',
    body: typeof body === 'string' ? body : '',
  };
}

export function getBrandName(settings: PublicSettings, locale: string) {
  const localizedName = locale === 'en' ? settings.site_name_en : settings.site_name;
  const fallback = locale === 'en' ? 'mousavi invest' : 'سرمایه گذاری موسوی';

  return String(localizedName || settings.site_name || fallback);
}

export function getBrandLogoUrl(settings: PublicSettings) {
  const url = String(settings.site_logo_url || '');
  return url.startsWith('/uploads/site/') ? url.replace('/uploads/site/', '/api/uploads/site/') : url;
}
