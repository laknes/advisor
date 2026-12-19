export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^\d+-[0-9a-f-]{36}\.(?:jpg|png|webp|gif|ico)$/.test(filename)) return new Response('Not found', { status: 404 });
  return Response.redirect(new URL(`/api/uploads/site/${filename}`, _request.url), 307);
}
