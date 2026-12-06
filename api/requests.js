import { db, auth, storage } from 'hatchable';
export const access = 'public';
export const methods = ['GET'];
export default async function (req, res) {
  const viewer = await auth.getUser(req);
  const result = await db.query(
    "SELECT r.id,r.title,r.description,r.category,r.city,r.country,r.image_keys,r.status,r.created_at,COALESCE(p.display_name,'Community member') AS display_name,CASE WHEN r.user_id=$1 THEN TRUE ELSE FALSE END AS is_owner FROM help_requests r LEFT JOIN profiles p ON p.user_id=r.user_id WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 60"
  , [viewer?.id || null]
  );
  const requests = await Promise.all(result.rows.map(async r => ({...r, images: await Promise.all((r.image_keys||[]).map(key=>storage.url(key)))})));
  return res.json({ requests, signedIn: !!viewer });
}