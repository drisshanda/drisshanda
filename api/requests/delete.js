import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function (req, res) {
  const id = Number(req.body?.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({error:'Invalid request ID.'});
  const result = await db.query(
    'DELETE FROM help_requests WHERE id=$1 AND user_id=$2 RETURNING id',
    [id, req.user.id]
  );
  if (!result.rows.length) return res.status(404).json({error:'Request not found or you do not have permission to delete it.'});
  return res.json({deleted:true,id:result.rows[0].id});
}