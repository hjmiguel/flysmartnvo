import { NextResponse } from 'next/server';
import { publicUser, sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureUserSchema } from '@/lib/db';

export const runtime = 'nodejs';

async function currentUser(request) {
  const session = sessionFromToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session?.sub) return null;
  const db = await ensureUserSchema();
  const [rows] = await db.execute('SELECT id, first_name, last_name, email, phone, gender FROM flysmart_users WHERE id = ? LIMIT 1', [session.sub]);
  return rows[0] || null;
}

export async function GET(request) {
  try {
    const user = await currentUser(request);
    if (!user) return NextResponse.json({ error: 'Inicie sessão para consultar a conta.' }, { status: 401 });
    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível obter a conta.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const user = await currentUser(request);
    if (!user) return NextResponse.json({ error: 'Inicie sessão para atualizar a conta.' }, { status: 401 });
    const body = await request.json();
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const phone = String(body.phone || '').trim();
    const gender = String(body.gender || '').trim();
    if (!firstName || !lastName || !phone) return NextResponse.json({ error: 'Nome, apelido e telefone são obrigatórios.' }, { status: 400 });
    const db = await ensureUserSchema();
    await db.execute('UPDATE flysmart_users SET first_name = ?, last_name = ?, phone = ?, gender = ? WHERE id = ?', [firstName, lastName, phone, gender || null, user.id]);
    return NextResponse.json({ user: publicUser({ ...user, first_name: firstName, last_name: lastName, phone, gender }) });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível atualizar a conta.' }, { status: 500 });
  }
}
