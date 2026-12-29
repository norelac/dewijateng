// ==============================================================================
// DEWI JATENG - Shared Credential Authentication Service (REST API & Demo Fallback)
// ==============================================================================

import { eq, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { verifyPassword, type SessionUser } from '@/lib/auth';

export interface AuthenticateResult {
  success: boolean;
  statusCode: number;
  message?: string;
  user?: SessionUser;
}

const FALLBACK_USERS: Record<
  string,
  {
    id: string;
    passwordHash: string;
    role: 'desa' | 'disbudparekraf';
    fullName: string;
    villageId: string | null;
    email: string;
  }
> = {
  disbudparekraf: {
    id: 'e0000000-0000-0000-0000-000000000001',
    passwordHash:
      'pbkdf2$10000$e58dc314ed70c131ce69c379f86cfca4$d4790cd40500033c292632e0bcbb1ab0854a28362ec38e8e057973ad04017be9f60b95b59b5fadef51ae68c525538e8063f836ead832b171a6fc872099915123',
    role: 'disbudparekraf',
    fullName: 'Admin Eksekutif Disbudparekraf Jateng',
    villageId: null,
    email: 'disbudparekraf@jatengprov.go.id',
  },
  'desa-candirejo': {
    id: 'e0000000-0000-0000-0000-000000000002',
    passwordHash:
      'pbkdf2$10000$6fde02819f2067cf107e71e76012f7e8$7bb40e4812a5d17613f1b0d77fe0b210c3f8958482047a562530f3ab627422c6041ca0c6fd56b197d3f4e1d33b501752c38481fce43d4250575f1b15e0fc9c75',
    role: 'desa',
    fullName: 'Pengelola Desa Wisata Candirejo',
    villageId: 'a0000000-0000-0000-0000-000000000002',
    email: 'desa-candirejo@jatengprov.go.id',
  },
};

export async function authenticateUserCredentials(
  rawIdentifier: string,
  password: string
): Promise<AuthenticateResult> {
  const identifier = rawIdentifier.trim().toLowerCase();
  if (!identifier || !password) {
    return {
      success: false,
      statusCode: 400,
      message: 'Nama pengguna/email dan kata sandi wajib diisi.',
    };
  }

  let sessionUser: SessionUser | null = null;
  let dbUserId: string | null = null;

  // 1. Cari di PostgreSQL
  try {
    const foundUsers = await db
      .select()
      .from(users)
      .where(or(eq(users.email, identifier), eq(users.username, identifier)))
      .limit(1);

    if (foundUsers.length > 0) {
      const u = foundUsers[0];
      if (verifyPassword(password, u.passwordHash)) {
        if (u.approvalStatus === 'DITOLAK') {
          return {
            success: false,
            statusCode: 403,
            message: 'Pengajuan akses akun ini ditolak.',
          };
        }
        if (!u.emailVerifiedAt) {
          return {
            success: false,
            statusCode: 403,
            message:
              u.role === 'desa'
                ? 'Akun pengelola desa belum diaktifkan.'
                : 'Email akun belum terverifikasi.',
          };
        }
        if (u.approvalStatus === 'MENUNGGU') {
          return {
            success: false,
            statusCode: 403,
            message: 'Pengajuan akun masih menunggu persetujuan administrator.',
          };
        }
        if (u.status !== 'AKTIF') {
          return {
            success: false,
            statusCode: 403,
            message: 'Akun sedang dinonaktifkan.',
          };
        }

        sessionUser = {
          id: u.id,
          username: u.username,
          email: u.email,
          fullName: u.fullName,
          role: u.role as 'desa' | 'disbudparekraf',
          villageId: u.villageId,
          mustChangePassword: Boolean(u.mustChangePassword),
        };
        dbUserId = u.id;
      }
    }
  } catch (dbErr) {
    console.warn('[authenticateUserCredentials] DB fallback:', dbErr);
  }

  // 2. Fallback file data/demo-users.json
  if (!sessionUser) {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const usersFilePath = path.join(process.cwd(), 'data', 'demo-users.json');
      if (fs.existsSync(usersFilePath)) {
        const list: any[] = JSON.parse(fs.readFileSync(usersFilePath, 'utf-8'));
        const found = list.find(
          (u) =>
            u.username?.toLowerCase() === identifier ||
            u.email?.toLowerCase() === identifier
        );
        if (found) {
          if (found.status !== 'AKTIF') {
            return {
              success: false,
              statusCode: 403,
              message: 'Akun sedang dinonaktifkan.',
            };
          }
          if (found.passwordHash && verifyPassword(password, found.passwordHash)) {
            sessionUser = {
              id: found.id,
              username: found.username,
              email: found.email ?? null,
              fullName: found.fullName,
              role: found.role,
              villageId: found.villageId,
              mustChangePassword: Boolean(found.mustChangePassword),
            };
          }
        }
      }
    } catch (fsErr) {
      console.warn('[authenticateUserCredentials] Fallback file warning:', fsErr);
    }
  }

  // 3. Fallback akun demo statis (termasuk email demo)
  if (!sessionUser) {
    const fbEntry = Object.entries(FALLBACK_USERS).find(
      ([uname, u]) => uname === identifier || u.email.toLowerCase() === identifier
    );
    if (fbEntry && verifyPassword(password, fbEntry[1].passwordHash)) {
      const [uname, fb] = fbEntry;
      sessionUser = {
        id: fb.id,
        username: uname,
        email: fb.email,
        fullName: fb.fullName,
        role: fb.role,
        villageId: fb.villageId,
        mustChangePassword: false,
      };
    }
  }

  if (!sessionUser) {
    return {
      success: false,
      statusCode: 401,
      message: 'Nama pengguna/email atau kata sandi tidak sesuai.',
    };
  }

  if (dbUserId) {
    try {
      await db
        .update(users)
        .set({ lastLoginAt: new Date() })
        .where(eq(users.id, dbUserId));
    } catch (touchErr) {
      console.warn('[authenticateUserCredentials] lastLoginAt warning:', touchErr);
    }
  }

  return {
    success: true,
    statusCode: 200,
    user: sessionUser,
  };
}
