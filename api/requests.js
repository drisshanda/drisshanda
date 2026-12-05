import { db, auth } from 'hatchable';
export const access = 'public';
export const methods = ['GET'];
export default async function (req, res) {
  const viewer = await auth.getUser(req);
  const result = await db.query(
    "SELECT r.id,r.title,r.description,r.category,r.city,r.country,r.status,r.created_at,COALESCE(p.display_name,'Community member') AS display_name FROM help_requests r LEFT JOIN profiles p ON p.user_id=r.user_id WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 60"
  );
  return res.json({ requests: result.rows, signedIn: !!viewer });
}