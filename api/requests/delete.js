import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function (req, res) {
  const id = Number(req.body?.id);
  const type = req.body?.type;
  if (!Number.isSafeInteger(id) || id <= 0 || !['listing','request'].includes(type)) return res.status(400).json({error:'Invalid ad details.'});
  const table = type === 'listing' ? 'listings' : 'help_requests';
  const condition = type === 'listing' ? 'id=$1 AND user_id=$2 AND is_active=TRUE' : "id=$1 AND user_id=$2 AND status='open'";
  const result = await db.query('DELETE FROM ' + table + ' WHERE ' + condition + ' RETURNING id',[id,req.user.id]);
  if (!result.rows.length) return res.status(404).json({error:'Ad not found or you do not have permission to delete it.'});
  return res.json({deleted:true,id:result.rows[0].id,type});
}