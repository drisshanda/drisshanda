import { db, auth, storage } from 'hatchable';
export const access = 'public';
export const methods = ['GET'];
export default async function (req, res) {
  const viewer = await auth.getUser(req);
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0,100) : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0,40) : '';
  const values = [];
  let where = 'l.is_active = TRUE';
  if (q) { values.push('%' + q + '%'); where += ' AND (l.title ILIKE $' + values.length + ' OR l.description ILIKE $' + values.length + ' OR p.display_name ILIKE $' + values.length + ')'; }
  if (category && category !== 'All') { values.push(category); where += ' AND l.category = $' + values.length; }
  const result = await db.query(
    'SELECT l.id,l.user_id,l.title,l.description,l.category,l.price_amount,l.price_currency,l.price_type,l.city,l.country,l.image_keys,l.created_at,COALESCE(p.display_name,\'Community member\') AS display_name,COALESCE(p.username,\'\') AS username,COALESCE((SELECT round(avg(r.rating)::numeric,1) FROM reviews r WHERE r.reviewee_id=l.user_id),0) AS rating FROM listings l LEFT JOIN profiles p ON p.user_id=l.user_id WHERE ' + where + ' ORDER BY l.created_at DESC LIMIT 60',
    values
  );
  const listings = await Promise.all(result.rows.map(async l => ({...l, images: await Promise.all((l.image_keys||[]).map(key=>storage.url(key)))})));
  return res.json({ listings, signedIn: !!viewer });
}