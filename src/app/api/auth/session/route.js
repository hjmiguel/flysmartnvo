import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { publicUser, sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureUserSchema } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  const session = sessionFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.sub) return NextResponse.json({ user: null }, { status: 401 });
  try {
    const db = await ensureUserSchema();
    const [rows] = await db.execute('SELECT id, first_name, last_name, email, phone, gender FROM flysmart_users WHERE id = ? LIMIT 1', [session.sub]);
    if (!rows[0]) return NextResponse.json({ user: null }, { status: 401 });
    return NextResponse.json({ user: publicUser(rows[0]) });
  } catch {
    return NextResponse.json({ user: null }, { status: 401 });
  }
}
