import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function (req, res) {
  if (req.method === 'GET') {
    const result = await db.query(
      "SELECT c.id,c.listing_id,c.created_at,CASE WHEN c.requester_id=$1 THEN c.provider_id ELSE c.requester_id END AS other_user_id,COALESCE(p.display_name,'Community member') AS other_name,m.body AS last_message,m.created_at AS last_message_at FROM conversations c LEFT JOIN profiles p ON p.user_id=CASE WHEN c.requester_id=$1 THEN c.provider_id ELSE c.requester_id END LEFT JOIN LATERAL (SELECT body,created_at FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) m ON TRUE WHERE c.requester_id=$1 OR c.provider_id=$1 ORDER BY COALESCE(m.created_at,c.created_at) DESC LIMIT 50",
      [req.user.id]
    );
    return res.json({conversations:result.rows});
  }
  const listingId = Number(req.body && req.body.listing_id);
  if (!Number.isSafeInteger(listingId) || listingId < 1) return res.status(400).json({error:'Invalid listing.'});
  const listing = await db.query('SELECT id,user_id FROM listings WHERE id=$1 AND is_active=TRUE',[listingId]);
  if (!listing.rows.length) return res.status(404).json({error:'Listing not found.'});
  const provider = listing.rows[0].user_id;
  if (provider === req.user.id) return res.status(400).json({error:'You cannot message yourself.'});
  const result = await db.query(
    'INSERT INTO conversations (listing_id,requester_id,provider_id) VALUES ($1,$2,$3) ON CONFLICT (listing_id,requester_id,provider_id) DO UPDATE SET listing_id=EXCLUDED.listing_id RETURNING id,listing_id,created_at',
    [listingId,req.user.id,provider]
  );
  return res.status(201).json({conversation:result.rows[0]});
}