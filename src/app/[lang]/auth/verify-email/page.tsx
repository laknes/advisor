import { VerifyEmailClient } from './VerifyEmailClient';

export default async function VerifyEmailPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ token?: string | string[]; email?: string | string[] }>;
}) {
  const [{ lang }, query] = await Promise.all([params, searchParams]);
  return <VerifyEmailClient
    locale={lang}
    token={typeof query.token === 'string' ? query.token : ''}
    email={typeof query.email === 'string' ? query.email : ''}
  />;
}
