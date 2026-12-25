import { describe, expect, it } from 'vitest';
import { defaultSiteSettings, maskAdminSettings, PASSWORD_SETTING_MASK, prepareSettingUpdates } from '@/server/services/SettingsService';

const definitions = [
  { key: 'otp_enabled', type: 'boolean', value: true },
  { key: 'otp_ttl_minutes', type: 'number', value: 5 },
  { key: 'smtp_password', type: 'password', value: 'server-secret' },
  { key: 'provider_url', type: 'url', value: '' },
];

describe('admin setting validation and secret masking', () => {
  it('exposes editable page title and body settings in both locales', () => {
    const pageSettings = defaultSiteSettings.filter((setting) => setting.group === 'pages');

    expect(pageSettings).toHaveLength(24);
    expect(prepareSettingUpdates([
      { key: 'page_terms_fa_title', value: 'قوانین تازه' },
      { key: 'page_terms_fa_body', value: 'بند اول\n\nبند دوم' },
    ], pageSettings)).toEqual([
      { key: 'page_terms_fa_title', value: 'قوانین تازه' },
      { key: 'page_terms_fa_body', value: 'بند اول\n\nبند دوم' },
    ]);
  });

  it('rejects unknown keys and values that do not match the declared type', () => {
    expect(() => prepareSettingUpdates([{ key: 'unknown', value: 'x' }], definitions)).toThrow(/Unknown setting key/);
    expect(() => prepareSettingUpdates([{ key: 'otp_enabled', value: 'true' }], definitions)).toThrow(/Invalid value/);
  });

  it('normalizes numeric form values and validates URL schemes', () => {
    expect(prepareSettingUpdates([{ key: 'otp_ttl_minutes', value: '10' }], definitions)).toEqual([
      { key: 'otp_ttl_minutes', value: 10 },
    ]);
    expect(() => prepareSettingUpdates([{ key: 'provider_url', value: 'javascript:alert(1)' }], definitions)).toThrow(/Invalid value/);
  });

  it('accepts a masked password as unchanged and never returns its plaintext', () => {
    expect(prepareSettingUpdates([{ key: 'smtp_password', value: PASSWORD_SETTING_MASK }], definitions)).toEqual([]);
    expect(maskAdminSettings([{ key: 'smtp_password', type: 'password', value: 'server-secret' }])).toEqual([
      { key: 'smtp_password', type: 'password', value: PASSWORD_SETTING_MASK, secretConfigured: true },
    ]);
  });
});
