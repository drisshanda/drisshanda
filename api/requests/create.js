import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function (req, res) {
  const b = req.body || {};
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const category = typeof b.category === 'string' ? b.category.trim() : '';
  if (title.length < 4 || title.length > 100) return res.status(400).json({error:'Title must be 4–100 characters.'});
  if (description.length > 1500) return res.status(400).json({error:'Description is too long.'});
  if (!['Design','Learning','Tech','Everyday','Business','Home','Transport','Other'].includes(category)) return res.status(400).json({error:'Choose a valid category.'});
  const city = typeof b.city === 'string' ? b.city.trim().slice(0,80) : '';
  const country = typeof b.country === 'string' ? b.country.trim().slice(0,80) : '';
  const result = await db.query(
    'INSERT INTO help_requests (user_id,title,description,category,city,country) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,title,category,status,created_at',
    [req.user.id,title,description,category,city,country]
  );
  return res.status(201).json({request:result.rows[0]});
}