import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function (req, res) {
  if (req.method === 'GET') {
    const id = Number(req.query.conversation_id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({error:'Invalid conversation.'});
    const member = await db.query('SELECT id FROM conversations WHERE id=$1 AND (requester_id=$2 OR provider_id=$2)',[id,req.user.id]);
    if (!member.rows.length) return res.status(404).json({error:'Conversation not found.'});
    const result = await db.query('SELECT id,sender_id,body,created_at FROM messages WHERE conversation_id=$1 ORDER BY created_at ASC LIMIT 200',[id]);
    return res.json({messages:result.rows});
  }
  const id = Number(req.body && req.body.conversation_id);
  const body = typeof (req.body && req.body.body) === 'string' ? req.body.body.trim() : '';
  if (!Number.isSafeInteger(id) || id < 1 || body.length < 1 || body.length > 2000) return res.status(400).json({error:'Message must contain 1–2000 characters.'});
  const member = await db.query('SELECT id FROM conversations WHERE id=$1 AND (requester_id=$2 OR provider_id=$2)',[id,req.user.id]);
  if (!member.rows.length) return res.status(404).json({error:'Conversation not found.'});
  const result = await db.query('INSERT INTO messages (conversation_id,sender_id,body) VALUES ($1,$2,$3) RETURNING id,sender_id,body,created_at',[id,req.user.id,body]);
  return res.status(201).json({message:result.rows[0]});
}