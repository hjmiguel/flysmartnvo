import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { hashPassword, publicUser, sessionToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureUserSchema } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const body = await request.json();
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const password = String(body.password || '');
    if (!firstName || !lastName || !/^\S+@\S+\.\S+$/.test(email) || !phone || password.length < 8) {
      return NextResponse.json({ error: 'Preencha todos os campos com dados válidos.' }, { status: 400 });
    }
    const db = await ensureUserSchema();
    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    try {
      await db.execute('INSERT INTO flysmart_users (id, first_name, last_name, email, phone, gender, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, firstName, lastName, email, phone, String(body.gender || ''), passwordHash]);
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY') return NextResponse.json({ error: 'Já existe uma conta com este email.' }, { status: 409 });
      throw error;
    }
    const user = { id, first_name: firstName, last_name: lastName, email, phone, gender: String(body.gender || '') };
    const response = NextResponse.json({ user: publicUser(user) }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, sessionToken(user), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 14 });
    return response;
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível criar a conta.' }, { status: 500 });
  }
}
