import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { isAccountAuthenticationAllowed } from '@/lib/auth-access-policy';
import { prisma } from '@/lib/prisma';
import { getSessionPolicy } from '@/lib/session-policy';

export type UserRole = 'STUDENT' | 'ADMIN';

export type AppUser = {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string | null;
  passwordHash: string;
  role: UserRole;
  accountStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  profileImage?: string;
  createdAt: string;
};

export type AuthenticatedUser = Omit<AppUser, 'passwordHash'>;

export async function readUsers(): Promise<AppUser[]> {
  return (await prisma.user.findMany({ orderBy: { createdAt: 'asc' } })).map((user) => ({ ...user, createdAt: user.createdAt.toISOString(), profileImage: user.profileImage ?? undefined })) as AppUser[];
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function shouldUseSecureCookie(request: Request) {
  const forwardedProtocol = request.headers.get('x-forwarded-proto')
    ?.split(',')[0]
    .trim()
    .toLowerCase();

  return new URL(request.url).protocol === 'https:' || forwardedProtocol === 'https';
}

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

export async function ensureBootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password || password.length < 14) return false

  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } })
  if (admin) return true
  const emailCollision = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (emailCollision) return false

  await createUser({ name: 'Administrator', email, password, role: 'ADMIN' })
  return true
}

export async function createUser({ name, email, password, role = 'STUDENT', accountStatus, profileImage, phoneNumber }: { name: string; email: string; password: string; role?: UserRole; accountStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'; profileImage?: string; phoneNumber?: string }) {
  const passwordHash = await hashPassword(password);
  const user: AppUser = {
    id: crypto.randomUUID(),
    name,
    email: email.toLowerCase(),
    phoneNumber: phoneNumber ?? null,
    passwordHash,
    role,
    accountStatus: accountStatus ?? 'APPROVED',
    createdAt: new Date().toISOString(),
    profileImage,
  };

  try {
    await prisma.user.create({ data: { ...user, accountStatus: user.accountStatus ?? 'APPROVED', profileImage: user.profileImage ?? null } });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') throw new Error('An account with this email already exists.');
    throw error;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    profileImage: user.profileImage ?? null,
    createdAt: user.createdAt,
  };
}

export async function createUserSession(userId: string, deviceId: string) {
  const policy = await getSessionPolicy();
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    const now = new Date();
    const account = await tx.user.findUnique({ where: { id: userId }, select: { suspendedUntil: true, role: true, accountStatus: true } });
    if (!account) return { status: 'missing' as const };
    if (!isAccountAuthenticationAllowed(account)) return { status: 'inactive' as const };
    if (account.role === 'STUDENT' && account.suspendedUntil && account.suspendedUntil > now) {
      return { status: 'suspended' as const, suspendedUntil: account.suspendedUntil };
    }

    const existingDeviceSession = await tx.session.findUnique({ where: { userId_deviceId: { userId, deviceId } } });
    const activeSessionCount = await tx.session.count({ where: { userId, expiresAt: { gt: now } } });
    if (account.role === 'STUDENT' && (!existingDeviceSession || existingDeviceSession.expiresAt <= now) && activeSessionCount >= policy.maxDevices) {
      const suspendedUntil = new Date(now.getTime() + policy.suspensionHours * 60 * 60 * 1000);
      await tx.session.deleteMany({ where: { userId } });
      await tx.user.update({ where: { id: userId }, data: { suspendedUntil } });
      return { status: 'suspended' as const, suspendedUntil };
    }

    const token = crypto.randomUUID();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7);
    await tx.session.upsert({
      where: { userId_deviceId: { userId, deviceId } },
      create: { id: crypto.randomUUID(), userId, deviceId, tokenHash, createdAt: now, expiresAt },
      update: { tokenHash, createdAt: now, expiresAt },
    });
    return { status: 'created' as const, token };
  });
}

export async function getUserBySessionToken(token?: string): Promise<AuthenticatedUser | null> {
  if (!token) return null;

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          profileImage: true,
          suspendedUntil: true,
          createdAt: true,
        },
      },
    },
  });
  if (!session) return null;
  if (session.expiresAt <= new Date()) return null;
  if (!isAccountAuthenticationAllowed(session.user)) return null;
  if (session.user.role === 'STUDENT' && session.user.suspendedUntil && session.user.suspendedUntil > new Date()) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
    accountStatus: session.user.accountStatus,
    profileImage: session.user.profileImage ?? undefined,
    createdAt: session.user.createdAt.toISOString(),
  };
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('economics_session')?.value;
  return getUserBySessionToken(token);
}

export async function logoutSession(token?: string) {
  if (!token) return;

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await prisma.session.deleteMany({ where: { tokenHash } });
}
