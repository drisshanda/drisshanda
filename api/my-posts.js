import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET'];
export default async function (req, res) {
  const userId = req.user.id;
  const [listings, requests] = await Promise.all([
    db.query("SELECT id,title,category,price_amount,price_currency,price_type,created_at FROM listings WHERE user_id=$1 AND is_active=TRUE ORDER BY created_at DESC LIMIT 100",[userId]),
    db.query("SELECT id,title,category,created_at FROM help_requests WHERE user_id=$1 AND status='open' ORDER BY created_at DESC LIMIT 100",[userId])
  ]);
  return res.json({listings:listings.rows,requests:requests.rows});
}