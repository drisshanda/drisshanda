import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function (req, res) {
  const b = req.body || {};
  const targetType = typeof b.target_type === 'string' ? b.target_type : '';
  const targetId = String(b.target_id || '').slice(0,80);
  const reason = typeof b.reason === 'string' ? b.reason.trim().slice(0,80) : '';
  const details = typeof b.details === 'string' ? b.details.trim().slice(0,1000) : '';
  if (!['listing','request','user','message'].includes(targetType) || !targetId || reason.length < 3) return res.status(400).json({error:'Choose what to report and provide a reason.'});
  await db.query('INSERT INTO reports (reporter_id,target_type,target_id,reason,details) VALUES ($1,$2,$3,$4,$5)',[req.user.id,targetType,targetId,reason,details]);
  return res.status(201).json({ok:true});
}