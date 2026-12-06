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
  if (!["Daily life","Home & repairs","Cleaning","Cooking & food","Shopping & errands","Transport","Delivery","Childcare","Elder care","Pet care","Health & wellness","Fitness & sports","Education & tutoring","Languages","Study groups","Career & jobs","Freelance","Business","Technology & IT","Design & media","Marketing","Events","Beauty","Fashion","Arts & crafts","Music","Gaming","Travel","Community & volunteering","Gardening","Finance & admin","Legal support","Other"].includes(category)) return res.status(400).json({error:'Choose a valid category.'});
  const imageKeys = Array.isArray(b.image_keys) ? b.image_keys.slice(0,4) : [];
  if (imageKeys.length > 4 || imageKeys.some(k => typeof k !== 'string' || !k.startsWith('marketplace-images/'+req.user.id+'/'))) return res.status(400).json({error:'Invalid listing images.'});
  const priceType = ['free','paid','negotiable'].includes(b.price_type) ? b.price_type : (b.price_amount === '' || b.price_amount == null ? 'negotiable' : 'paid');
  const amount = priceType === 'paid' ? Number(b.price_amount) : null;
  if (priceType === 'paid' && (!Number.isFinite(amount) || amount <= 0 || amount > 1000000)) return res.status(400).json({error:'Enter a valid amount greater than zero for a paid service.'});
  const currency = typeof b.price_currency === 'string' && /^[A-Z]{3}$/.test(b.price_currency) ? b.price_currency : 'USD';
  const city = typeof b.city === 'string' ? b.city.trim().slice(0,80) : '';
  const country = typeof b.country === 'string' ? b.country.trim().slice(0,80) : '';
  const result = await db.query(
    'INSERT INTO listings (user_id,title,description,category,price_amount,price_currency,price_type,city,country,image_keys) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,title,category,created_at',
    [req.user.id,title,description,category,amount,currency,priceType,city,country,imageKeys]
  );
  return res.status(201).json({listing:result.rows[0]});
}