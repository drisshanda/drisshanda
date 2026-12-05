import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET','POST','DELETE'];
export default async function (req, res) {
  if (req.method === 'GET') {
    const result = await db.query('SELECT l.id,l.title,l.category,l.city,l.country,l.price_amount,l.price_currency FROM favorites f JOIN listings l ON l.id=f.listing_id WHERE f.user_id=$1 ORDER BY f.created_at DESC',[req.user.id]);
    return res.json({favorites:result.rows});
  }
  const id = Number(req.body && req.body.listing_id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({error:'Invalid listing.'});
  if (req.method === 'DELETE') {
    await db.query('DELETE FROM favorites WHERE user_id=$1 AND listing_id=$2',[req.user.id,id]);
    return res.json({ok:true});
  }
  const exists = await db.query('SELECT id FROM listings WHERE id=$1 AND is_active=TRUE',[id]);
  if (!exists.rows.length) return res.status(404).json({error:'Listing not found.'});
  await db.query('INSERT INTO favorites (user_id,listing_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[req.user.id,id]);
  return res.status(201).json({ok:true});
}