import { SmsProviderService } from '@/server/services/SmsProviderService';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('SmsProviderService SMS.ir integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the configured variable name and numeric template ID', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await SmsProviderService.send('09123456789', '123456', {
      otp_sms_provider: 'sms_ir',
      sms_ir_api_key: 'test-key',
      sms_ir_template_id: '12345',
      sms_ir_parameter_name: 'VerificationCode',
    });

    expect(fetchMock).toHaveBeenCalledWith('https://api.sms.ir/v1/send/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': 'test-key' },
      body: JSON.stringify({
        mobile: '09123456789',
        templateId: 12345,
        parameters: [{ name: 'VerificationCode', value: '123456' }],
      }),
    });
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('does not call SMS.ir when the template ID is invalid', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await SmsProviderService.send('09123456789', '123456', {
      otp_sms_provider: 'sms_ir',
      sms_ir_api_key: 'test-key',
      sms_ir_template_id: 'not-a-number',
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith('[otp:sms_ir] send failed for 09123456789: SMS.ir template ID must be a positive integer');
  });
});
