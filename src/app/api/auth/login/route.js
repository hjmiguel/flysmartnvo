import { NextResponse } from 'next/server';
import { publicUser, sessionToken, SESSION_COOKIE, verifyPassword } from '@/lib/auth';
import { ensureUserSchema } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    const db = await ensureUserSchema();
    const [rows] = await db.execute('SELECT * FROM flysmart_users WHERE email = ? LIMIT 1', [String(email || '').trim().toLowerCase()]);
    const user = rows[0];
    if (!user || !(await verifyPassword(String(password || ''), user.password_hash))) {
      return NextResponse.json({ error: 'Email ou palavra-passe inválidos.' }, { status: 401 });
    }
    const response = NextResponse.json({ user: publicUser(user) });
    response.cookies.set(SESSION_COOKIE, sessionToken(user), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 14 });
    return response;
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível iniciar sessão.' }, { status: 500 });
  }
}
