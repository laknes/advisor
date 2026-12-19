import { describe, expect, it } from 'vitest';
import {
  CreateAdminUserSchema,
  LoginSchema,
  RegisterSchema,
  RequestPasswordResetSchema,
  ResetPasswordSchema,
  UpdateAdminUserSchema,
} from '@/lib/validations';

describe('email input normalization', () => {
  it.each([
    ['register', RegisterSchema, { email: '  ReZa@Example.COM  ', password: 'Password1', name: 'Reza' }],
    ['login', LoginSchema, { email: '  ReZa@Example.COM  ', password: 'Password1' }],
    ['admin create', CreateAdminUserSchema, { email: '  ReZa@Example.COM  ', password: 'Password1', name: 'Reza' }],
    ['admin update', UpdateAdminUserSchema, { email: '  ReZa@Example.COM  ' }],
    ['reset request', RequestPasswordResetSchema, { email: '  ReZa@Example.COM  ' }],
    ['reset submit', ResetPasswordSchema, { email: '  ReZa@Example.COM  ', token: 'token', password: 'Password1', confirmPassword: 'Password1' }],
  ])('normalizes %s email values', (_name, schema, input) => {
    expect(schema.parse(input).email).toBe('reza@example.com');
  });
});
