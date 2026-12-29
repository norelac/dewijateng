// ==============================================================================
// DEWI JATENG - Spesifikasi OpenAPI 3.0.3 (REST API Documentation)
// ==============================================================================

export const PRODUCTION_URL = 'https://dewijateng-neon.vercel.app';
export const LOCAL_URL = 'http://localhost:3000';

export function buildOpenApiSpec(currentOrigin?: string) {
  const servers: { url: string; description: string }[] = [];

  if (
    currentOrigin &&
    currentOrigin !== PRODUCTION_URL &&
    currentOrigin !== LOCAL_URL
  ) {
    servers.push({ url: currentOrigin, description: 'Current Server' });
  }

  if (currentOrigin === LOCAL_URL) {
    servers.push({ url: LOCAL_URL, description: 'Local Development' });
    servers.push({ url: PRODUCTION_URL, description: 'Production (Vercel)' });
  } else {
    servers.push({ url: PRODUCTION_URL, description: 'Production (Vercel)' });
    servers.push({ url: LOCAL_URL, description: 'Local Development' });
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'DEWI JATENG REST API',
      version: '1.0.0',
      description:
        'Dokumentasi REST API resmi platform DEWI JATENG — Transparansi Anggaran Kas Desa Wisata, Pengawasan Fasilitas Publik (Proof-of-Fix), Audit Anomali Harga SSH Pemprov Jateng, dan Dynamic Trust Score.\n\n' +
        '**Kebijakan Rate Limiting (Throttling):**\n' +
        '- `POST /api/auth/login`: maks. 10 permintaan / 60 detik per IP\n' +
        '- Endpoint mutasi (`POST`/`PATCH`/`DELETE`): maks. 30 permintaan / 60 detik per IP\n' +
        '- Endpoint baca (`GET`): maks. 60 permintaan / 60 detik per IP\n' +
        '- Respons menyertakan header `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, dan mengembalikan HTTP `429 Too Many Requests` + `Retry-After` bila batas terlampaui.',
      contact: {
        name: 'Tim sotodiensracing — Universitas Dian Nuswantoro',
        url: PRODUCTION_URL,
      },
    },
    servers,
    tags: [
      { name: 'Auth', description: 'Autentikasi sesi (Cookie HttpOnly & Bearer Token HMAC-SHA256)' },
      { name: 'Villages', description: 'Data 868 desa wisata Jawa Tengah, PostGIS geospasial, pagination, filtering, & sorting' },
      { name: 'Reports', description: 'Pelaporan aduan fasilitas warga (Open Data & manajemen status)' },
      { name: 'Transparansi', description: 'Transparansi anggaran APBDes/Banprov, dokumen LPJ, & rincian belanja modal' },
      { name: 'Balai Desa', description: 'Unggah & ekstraksi otomatis dokumen PDF LPJ oleh pengelola desa' },
      { name: 'Pokdarwis', description: 'Penutupan tiket aduan dengan bukti foto perbaikan (Proof-of-Fix & EXIF)' },
      { name: 'Compliance', description: 'Audit anomali harga vs SSH Jateng & kalkulator Trust Score 50/50' },
      { name: 'Disbudparekraf', description: 'Ringkasan statistik makro 35 Kabupaten/Kota Jawa Tengah' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'HMAC-SHA256',
          description: 'Masukkan nilai `data.token` yang diperoleh dari `POST /api/auth/login`.',
        },
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'dewi_session',
          description: 'Cookie sesi HttpOnly otomatis setelah login via browser atau `POST /api/auth/login`.',
        },
      },
      schemas: {
        PaginationMeta: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 20 },
            total: { type: 'integer', example: 868 },
            totalPages: { type: 'integer', example: 44 },
            hasNext: { type: 'boolean', example: true },
            hasPrev: { type: 'boolean', example: false },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: { type: 'string', example: 'Pesan kesalahan' },
          },
        },
        RateLimitError: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'string',
              example: 'Terlalu banyak permintaan. Silakan coba lagi setelah jendela waktu berakhir.',
            },
            rate_limit: {
              type: 'object',
              properties: {
                tier: { type: 'string', enum: ['auth', 'write', 'read'], example: 'auth' },
                limit: { type: 'integer', example: 10 },
                remaining: { type: 'integer', example: 0 },
                retry_after_seconds: { type: 'integer', example: 45 },
              },
            },
          },
        },
        SessionUser: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            username: { type: 'string', example: 'disbudparekraf' },
            email: { type: 'string', nullable: true, example: 'disbudparekraf@jatengprov.go.id' },
            fullName: { type: 'string', example: 'Admin Eksekutif Disbudparekraf Jateng' },
            role: { type: 'string', enum: ['desa', 'disbudparekraf'] },
            villageId: { type: 'string', format: 'uuid', nullable: true },
            mustChangePassword: { type: 'boolean', example: false },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['identifier', 'password'],
          properties: {
            identifier: {
              type: 'string',
              description: 'Username atau email akun (juga menerima field `username` atau `email`)',
              example: 'disbudparekraf',
            },
            password: {
              type: 'string',
              format: 'password',
              example: 'MasukanKataSandiAnda',
            },
            remember: {
              type: 'boolean',
              default: false,
              description: 'Jika true, masa berlaku token 30 hari; default 7 hari.',
            },
          },
        },
        LoginResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: 'Autentikasi berhasil.' },
            data: {
              type: 'object',
              properties: {
                token: { type: 'string', description: 'Token HMAC-SHA256 untuk header Authorization: Bearer' },
                token_type: { type: 'string', example: 'Bearer' },
                expires_in: { type: 'integer', example: 604800 },
                user: { $ref: '#/components/schemas/SessionUser' },
              },
            },
          },
        },
        AnomalyCheckRequest: {
          type: 'object',
          required: ['items'],
          properties: {
            items: {
              type: 'array',
              minItems: 1,
              maxItems: 100,
              items: {
                type: 'object',
                required: ['activity_name', 'claimed_unit_price'],
                properties: {
                  activity_name: { type: 'string', example: 'Papan Rambu Peringatan K3 Plat Alumunium' },
                  claimed_unit_price: { type: 'number', example: 360000 },
                  category: {
                    type: 'string',
                    enum: ['MATERIAL_FISIK', 'UPAH_TENAGA', 'KESELAMATAN_K3', 'OPERASIONAL'],
                    example: 'KESELAMATAN_K3',
                  },
                  volume: { type: 'number', example: 10 },
                  unit: { type: 'string', example: 'Unit' },
                  regency: { type: 'string', example: 'Kabupaten Semarang' },
                },
              },
            },
          },
        },
      },
    },
    paths: {
      '/api/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Login & dapatkan Bearer Token + Cookie Sesi',
          description:
            'Memverifikasi kredensial pengguna (`desa` atau `disbudparekraf`), menyetel cookie `dewi_session`, dan mengembalikan Bearer token. Dibatasi 10 request/menit/IP.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LoginRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Autentikasi berhasil',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/LoginResponse' },
                },
              },
            },
            '400': { description: 'Payload tidak valid', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '401': { description: 'Kredensial salah', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '403': { description: 'Akun nonaktif / belum diverifikasi', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '429': { description: 'Rate limit terlampaui (maks 10 req/menit)', content: { 'application/json': { schema: { $ref: '#/components/schemas/RateLimitError' } } } },
          },
        },
      },
      '/api/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Cek profil sesi pengguna aktif',
          security: [{ bearerAuth: [] }, { cookieAuth: [] }],
          responses: {
            '200': {
              description: 'Profil sesi valid',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      data: {
                        type: 'object',
                        properties: { user: { $ref: '#/components/schemas/SessionUser' } },
                      },
                    },
                  },
                },
              },
            },
            '401': { description: 'Belum login atau token kedaluwarsa', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          },
        },
      },
      '/api/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Akhiri sesi & hapus cookie dewi_session',
          responses: {
            '200': {
              description: 'Logout berhasil',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      message: { type: 'string', example: 'Sesi berhasil diakhiri.' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/villages': {
        get: {
          tags: ['Villages'],
          summary: 'Daftar desa wisata dengan pagination, filtering, sorting, & PostGIS',
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1, minimum: 1 }, description: 'Nomor halaman' },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, minimum: 1, maximum: 2000 }, description: 'Jumlah data per halaman' },
            { name: 'regency', in: 'query', schema: { type: 'string' }, description: 'Filter Kabupaten/Kota (contoh: Magelang, Semarang)' },
            { name: 'category', in: 'query', schema: { type: 'string', enum: ['RINTISAN', 'BERKEMBANG', 'MAJU', 'MANDIRI'] }, description: 'Filter klasifikasi desa wisata' },
            { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Kata kunci pencarian nama desa, kecamatan, atau kabupaten' },
            { name: 'min_score', in: 'query', schema: { type: 'number', minimum: 0, maximum: 100 }, description: 'Filter batas minimal Trust Score' },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['name', 'trust_score', 'regency', 'category', 'created_at'], default: 'name' }, description: 'Kolom pengurutan' },
            { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' }, description: 'Arah pengurutan' },
            { name: 'lat', in: 'query', schema: { type: 'number' }, description: 'Latitude pengguna untuk kalkulasi jarak PostGIS' },
            { name: 'lng', in: 'query', schema: { type: 'number' }, description: 'Longitude pengguna untuk kalkulasi jarak PostGIS' },
          ],
          responses: {
            '200': {
              description: 'Daftar desa wisata beserta metadata pagination',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      count: { type: 'integer', example: 20 },
                      meta: { $ref: '#/components/schemas/PaginationMeta' },
                      data: { type: 'array', items: { type: 'object' } },
                    },
                  },
                },
              },
            },
            '429': { description: 'Rate limit terlampaui', content: { 'application/json': { schema: { $ref: '#/components/schemas/RateLimitError' } } } },
          },
        },
      },
      '/api/villages/nearest': {
        get: {
          tags: ['Villages'],
          summary: 'Deteksi desa wisata terdekat berbasis PostGIS ST_Distance',
          parameters: [
            { name: 'lat', in: 'query', required: true, schema: { type: 'number', example: -7.3698 }, description: 'Latitude GPS' },
            { name: 'lng', in: 'query', required: true, schema: { type: 'number', example: 110.4285 }, description: 'Longitude GPS' },
          ],
          responses: {
            '200': { description: 'Desa wisata terdekat beserta jarak meter/km dan status radius 15 km' },
            '400': { description: 'Koordinat tidak valid' },
          },
        },
      },
      '/api/reports': {
        get: {
          tags: ['Reports'],
          summary: 'Daftar aduan publik dengan pagination, filtering, & sorting',
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1, minimum: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['SUBMITTED', 'IN_PROGRESS', 'RESOLVED'] } },
            { name: 'category', in: 'query', schema: { type: 'string', enum: ['FASILITAS_RUSAK', 'PUNGLI', 'BAHAYA_K3', 'KEBERSIHAN'] } },
            { name: 'village_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
            { name: 'regency', in: 'query', schema: { type: 'string' }, description: 'Filter berdasarkan Kabupaten/Kota desa' },
            { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Cari judul, deskripsi, atau kode tiket' },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['created_at', 'updated_at', 'status', 'category', 'deadline_at'], default: 'created_at' } },
            { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
          ],
          responses: {
            '200': {
              description: 'Daftar aduan beserta metadata pagination',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      count: { type: 'integer' },
                      meta: { $ref: '#/components/schemas/PaginationMeta' },
                      data: { type: 'array', items: { type: 'object' } },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ['Reports'],
          summary: 'Buat laporan aduan warga baru (multipart/form-data)',
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['title', 'description'],
                  properties: {
                    title: { type: 'string', example: 'Pagar Pengaman Curug Rusak' },
                    category: { type: 'string', enum: ['FASILITAS_RUSAK', 'PUNGLI', 'BAHAYA_K3', 'KEBERSIHAN'], default: 'FASILITAS_RUSAK' },
                    description: { type: 'string', example: 'Pagar bambu di jalur menuju air terjun patah dan membahayakan wisatawan.' },
                    village_id: { type: 'string', format: 'uuid' },
                    latitude: { type: 'number', example: -7.3698 },
                    longitude: { type: 'number', example: 110.4285 },
                    is_anonymous: { type: 'boolean', default: true },
                    reporter_phone: { type: 'string', example: '081234567890' },
                    photo: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
          },
          responses: {
            '201': { description: 'Laporan berhasil dibuat dan kode tiket diterbitkan' },
            '422': { description: 'Validasi input gagal' },
          },
        },
      },
      '/api/reports/{report_code}': {
        get: {
          tags: ['Reports'],
          summary: 'Detail aduan berdasarkan kode tiket (mis. LP-JTG-2026-0012)',
          parameters: [
            { name: 'report_code', in: 'path', required: true, schema: { type: 'string', example: 'LP-JTG-2026-0012' } },
          ],
          responses: {
            '200': { description: 'Detail laporan beserta bukti Proof-of-Fix jika sudah selesai' },
            '404': { description: 'Laporan tidak ditemukan' },
          },
        },
        patch: {
          tags: ['Reports'],
          summary: 'Ubah status aduan menjadi IN_PROGRESS (butuh autentikasi)',
          security: [{ bearerAuth: [] }, { cookieAuth: [] }],
          parameters: [
            { name: 'report_code', in: 'path', required: true, schema: { type: 'string', example: 'LP-JTG-2026-0088' } },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['status'],
                  properties: {
                    status: { type: 'string', enum: ['IN_PROGRESS'], example: 'IN_PROGRESS' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Status diperbarui menjadi IN_PROGRESS' },
            '401': { description: 'Belum login' },
            '403': { description: 'Bukan desa milik pengelola' },
          },
        },
      },
      '/api/transparansi': {
        get: {
          tags: ['Transparansi'],
          summary: 'Data transparansi dana desa, dokumen LPJ, & pos belanja (dengan filter & sort)',
          parameters: [
            { name: 'village_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
            { name: 'slug', in: 'query', schema: { type: 'string', example: 'getas-semarang' } },
            { name: 'fiscal_year', in: 'query', schema: { type: 'integer', default: 2026 } },
            { name: 'expense_category', in: 'query', schema: { type: 'string', enum: ['MATERIAL_FISIK', 'UPAH_TENAGA', 'KESELAMATAN_K3', 'OPERASIONAL'] } },
            { name: 'anomaly_only', in: 'query', schema: { type: 'boolean' }, description: 'Tampilkan hanya pos belanja dengan flag anomali SSH' },
            { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Filter nama kegiatan/pos belanja' },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['created_at', 'amount_realized', 'claimed_unit_price', 'activity_name'], default: 'created_at' } },
            { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' } },
          ],
          responses: {
            '200': { description: 'Data profil desa, pagu hibah, dan daftar pos belanja modal' },
            '404': { description: 'Desa wisata tidak ditemukan' },
          },
        },
      },
      '/api/balai-desa/lpj/upload': {
        post: {
          tags: ['Balai Desa'],
          summary: 'Unggah PDF LPJ resmi, ekstrak pos belanja, & audit SSH (butuh autentikasi)',
          security: [{ bearerAuth: [] }, { cookieAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['village_id', 'file'],
                  properties: {
                    village_id: { type: 'string', format: 'uuid' },
                    fiscal_year: { type: 'integer', default: 2026 },
                    funding_source: { type: 'string', example: 'Bantuan Keuangan Pemprov Jateng' },
                    total_allocated: { type: 'integer', example: 100000000 },
                    file: { type: 'string', format: 'binary', description: 'Dokumen LPJ format PDF (maks 25 MB)' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'LPJ berhasil diunggah, diekstrak, dan diaudit terhadap SSH' },
            '401': { description: 'Belum login' },
            '403': { description: 'Akses ditolak untuk desa lain' },
            '422': { description: 'Format PDF atau input tidak valid' },
          },
        },
      },
      '/api/pokdarwis/reports/{report_code}/resolve': {
        post: {
          tags: ['Pokdarwis'],
          summary: 'Tutup tiket aduan dengan bukti foto Proof-of-Fix & validasi EXIF (butuh autentikasi)',
          security: [{ bearerAuth: [] }, { cookieAuth: [] }],
          parameters: [
            { name: 'report_code', in: 'path', required: true, schema: { type: 'string', example: 'LP-JTG-2026-0042' } },
          ],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['action_summary', 'officer_name', 'photo_after'],
                  properties: {
                    action_summary: { type: 'string', example: 'Penggantian pipa besi galvanis 2 inci dan pengecatan anti-karat selesai.' },
                    officer_name: { type: 'string', example: 'Slamet Riyadi (Pokdarwis)' },
                    photo_after: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Aduan dinyatakan RESOLVED dan Trust Score diperbarui' },
            '401': { description: 'Belum login' },
            '403': { description: 'Bukan aduan desa milik pengelola' },
            '422': { description: 'Validasi bukti foto/EXIF gagal' },
          },
        },
      },
      '/api/compliance/check-anomaly': {
        get: {
          tags: ['Compliance'],
          summary: 'Ringkasan aturan audit anomali harga SSH Jateng',
          responses: { '200': { description: 'Metadata endpoint check-anomaly' } },
        },
        post: {
          tags: ['Compliance'],
          summary: 'Evaluasi pos belanja terhadap katalog SSH Jateng (threshold +40%)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AnomalyCheckRequest' },
              },
            },
          },
          responses: {
            '200': { description: 'Hasil evaluasi deviasi harga dan flag anomali' },
            '400': { description: 'Daftar items kosong atau melebihi 100 item' },
            '422': { description: 'Validasi item gagal' },
          },
        },
      },
      '/api/compliance/trust-score': {
        get: {
          tags: ['Compliance'],
          summary: 'Ringkasan formula Trust Score transparan 50/50',
          responses: { '200': { description: 'Metadata formula Trust Score' } },
        },
        post: {
          tags: ['Compliance'],
          summary: 'Rekalkulasi Trust Score satu desa atau seluruh desa (hanya role disbudparekraf)',
          security: [{ bearerAuth: [] }, { cookieAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    village_id: { type: 'string', format: 'uuid', example: 'a0000000-0000-0000-0000-000000000001' },
                    batch: { type: 'boolean', example: false },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Trust Score berhasil direkalkulasi' },
            '401': { description: 'Belum login' },
            '403': { description: 'Hanya untuk role disbudparekraf' },
          },
        },
      },
      '/api/disbudparekraf/overview': {
        get: {
          tags: ['Disbudparekraf'],
          summary: 'Statistik makro 35 Kabupaten/Kota Jawa Tengah & top 10 prioritas hibah',
          responses: {
            '200': { description: 'KPI makro, status semaphore per kabupaten, dan rekomendasi prioritas hibah' },
          },
        },
      },
    },
  };
}
