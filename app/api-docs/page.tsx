'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

declare global {
  interface Window {
    SwaggerUIBundle?: any;
  }
}

export default function ApiDocsPage() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const cssId = 'swagger-ui-css';
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link');
      link.id = cssId;
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/swagger-ui-dist@5/swagger-ui.css';
      document.head.appendChild(link);
    }

    const mountSwagger = () => {
      if (!window.SwaggerUIBundle) {
        setStatus('error');
        return;
      }
      window.SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
      });
      setStatus('ready');
    };

    if (window.SwaggerUIBundle) {
      mountSwagger();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js';
    script.async = true;
    script.onload = mountSwagger;
    script.onerror = () => setStatus('error');
    document.body.appendChild(script);
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F9FC]">
      <header className="border-b border-slate-200 bg-[#0D2453] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              DEWI JATENG • OpenAPI 3.0.3
            </p>
            <h1 className="text-xl font-bold tracking-tight">
              Dokumentasi Interaktif REST API (Swagger UI)
            </h1>
            <p className="mt-1 text-xs text-slate-200">
              Mendukung autentikasi Bearer Token &amp; Cookie, Pagination, Filtering, Sorting, serta Rate Limiting.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium">
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-white transition hover:bg-white/20"
            >
              Unduh openapi.json
            </a>
            <Link
              href="/"
              className="rounded-lg bg-white px-3.5 py-2 text-[#0D2453] transition hover:bg-slate-100"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {status === 'loading' && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Memuat Swagger UI &amp; spesifikasi OpenAPI 3.0.3...
          </div>
        )}

        {status === 'error' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <p className="font-semibold">Swagger UI CDN tidak dapat dimuat (mode offline).</p>
            <p className="mt-1">
              Anda tetap dapat mengakses spesifikasi OpenAPI mentah di{' '}
              <a href="/api/openapi.json" className="underline">
                /api/openapi.json
              </a>{' '}
              atau mengimpor koleksi Postman di{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5">
                docs/postman/dewi-jateng.postman_collection.json
              </code>
              .
            </p>
          </div>
        )}

        <div
          id="swagger-ui"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        />
      </main>
    </div>
  );
}
