import { z } from 'zod';

z.config(z.locales.id());

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function read<T>(request: Request, schema: z.ZodType<T>) {
  const data = await request.json().catch(() => {
    throw new ApiError(400, 'Format permintaan JSON tidak valid.');
  });
  return schema.parse(data);
}

export function text(max: number) {
  return z.string().trim().min(1, 'Kolom ini wajib diisi.').max(max);
}

export const digest = (value: string) =>
  new Bun.CryptoHasher('sha256').update(value).digest('hex');
