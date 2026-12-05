import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET','PUT'];
export default async function (req, res) {
  if (req.method === 'GET') {
    const result = await db.query('SELECT username,display_name,bio,city,country,avatar_url,languages,created_at FROM profiles WHERE user_id=$1',[req.user.id]);
    return res.json({profile:result.rows[0] || null, account:{id:req.user.id,email:req.user.email}});
  }
  const b = req.body || {};
  const display = typeof b.display_name === 'string' ? b.display_name.trim().slice(0,80) : '';
  const username = typeof b.username === 'string' ? b.username.trim().toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,24) : '';
  const bio = typeof b.bio === 'string' ? b.bio.trim().slice(0,500) : '';
  const city = typeof b.city === 'string' ? b.city.trim().slice(0,80) : '';
  const country = typeof b.country === 'string' ? b.country.trim().slice(0,80) : '';
  const languages = Array.isArray(b.languages) ? b.languages.filter(x=>['ar','fr','en','es','de','pt'].includes(x)).slice(0,6) : ['en'];
  if (display.length < 2) return res.status(400).json({error:'Display name must contain at least 2 characters.'});
  if (username.length < 3) return res.status(400).json({error:'Username must contain at least 3 letters or numbers.'});
  try {
    const result = await db.query(
      'INSERT INTO profiles (user_id,username,display_name,bio,city,country,languages,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT (user_id) DO UPDATE SET username=EXCLUDED.username,display_name=EXCLUDED.display_name,bio=EXCLUDED.bio,city=EXCLUDED.city,country=EXCLUDED.country,languages=EXCLUDED.languages,updated_at=now() RETURNING username,display_name,bio,city,country,languages',
      [req.user.id,username,display,bio,city,country,languages]
    );
    return res.json({profile:result.rows[0]});
  } catch (e) {
    if (String(e.message).toLowerCase().includes('unique')) return res.status(409).json({error:'This username is already taken.'});
    throw e;
  }
}