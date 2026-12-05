import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function (req, res) {
  const b = req.body || {};
  const listingId = Number(b.listing_id);
  const rating = Number(b.rating);
  const comment = typeof b.comment === 'string' ? b.comment.trim().slice(0,1000) : '';
  if (!Number.isSafeInteger(listingId) || listingId < 1 || !Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({error:'Choose a listing and a rating from 1 to 5.'});
  const listing = await db.query('SELECT user_id FROM listings WHERE id=$1',[listingId]);
  if (!listing.rows.length) return res.status(404).json({error:'Listing not found.'});
  const reviewee = listing.rows[0].user_id;
  if (reviewee === req.user.id) return res.status(400).json({error:'You cannot review yourself.'});
  const result = await db.query('INSERT INTO reviews (listing_id,reviewer_id,reviewee_id,rating,comment) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (listing_id,reviewer_id,reviewee_id) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment RETURNING id,rating,comment,created_at',[listingId,req.user.id,reviewee,rating,comment]);
  return res.status(201).json({review:result.rows[0]});
}