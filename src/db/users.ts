import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

const DEFAULT_ADMIN_EMAIL = 'yahya.alasady2012@gmail.com';

function isBootstrapAdminEmail(email: string, emailVerified?: boolean): boolean {
  if (!email) return false;
  const configured = (process.env['ADMIN_EMAIL'] || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  if (email.trim().toLowerCase() !== configured) return false;
  // Require verified email when claim is explicitly false
  if (emailVerified === false) return false;
  return true;
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  name?: string;
  picture?: string;
  emailVerified?: boolean;
}) {
  const { uid, email, name, picture, emailVerified } = params;
  const shouldBeAdmin = isBootstrapAdminEmail(email, emailVerified);

  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = shouldBeAdmin && current.role !== 'admin' ? 'admin' : current.role;
      const nextFullName = current.fullName || name || '';
      const nextAvatar = current.avatarUrl || picture || '';
      const needsUpdate =
        current.email !== email ||
        current.role !== nextRole ||
        current.fullName !== nextFullName ||
        current.avatarUrl !== nextAvatar;

      if (needsUpdate) {
        const updated = await db
          .update(users)
          .set({
            email,
            role: nextRole,
            fullName: nextFullName,
            avatarUrl: nextAvatar,
            updatedAt: sql`now()`,
          })
          .where(eq(users.id, current.id))
          .returning();
        return updated[0];
      }
      return current;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: name || email.split('@')[0] || 'Member',
        avatarUrl: picture || '',
        role: shouldBeAdmin ? 'admin' : 'customer',
        isActive: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: sql`now()`,
        },
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to load user account. Please try again later.', { cause: error });
  }
}

export async function findUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Unable to verify user account.', { cause: error });
  }
}
