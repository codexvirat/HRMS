import { NextResponse } from 'next/server';

import { AppError } from '@/core/application/errors/app-error';

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string; details?: unknown };
  meta: { requestId: string; timestamp: string };
}

function meta() {
  return { requestId: crypto.randomUUID(), timestamp: new Date().toISOString() };
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse<ApiEnvelope<T>> {
  return NextResponse.json({ success: true, data, meta: meta() }, init);
}

export function fail(
  code: string,
  message: string,
  details?: unknown,
  httpStatus = 400,
): NextResponse<ApiEnvelope<never>> {
  return NextResponse.json(
    { success: false, error: { code, message, details }, meta: meta() },
    { status: httpStatus },
  );
}

export function failFromError(error: unknown): NextResponse<ApiEnvelope<never>> {
  if (error instanceof AppError) {
    return fail(error.code, error.message, error.details, error.httpStatus);
  }
  return fail('INTERNAL_ERROR', 'An unexpected error occurred', undefined, 500);
}
