import { storage } from 'hatchable';
import crypto from 'node:crypto';
export const access = 'user';
export const methods = ['POST'];
const TYPES = {'image/jpeg':{ext:'jpg',sig:[0xff,0xd8,0xff]},'image/png':{ext:'png',sig:[0x89,0x50,0x4e,0x47]},'image/webp':{ext:'webp',riff:true},'image/gif':{ext:'gif',sig:[0x47,0x49,0x46,0x38]}};
export default async function(req,res){
 const raw=String(req.body?.dataUrl||'');
 const m=raw.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
 if(!m)return res.status(400).json({error:'Choose a valid JPG, PNG, WEBP or GIF image.'});
 const type=m[1], bytes=Buffer.from(m[2],'base64'), spec=TYPES[type];
 if(!bytes.length||bytes.length>2*1024*1024)return res.status(413).json({error:'Each compressed image must be under 2 MB.'});
 if(spec.sig&&!spec.sig.every((v,i)=>bytes[i]===v))return res.status(415).json({error:'The image file format could not be verified.'});
 if(spec.riff&&!(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'))return res.status(415).json({error:'The image file format could not be verified.'});
 const key='marketplace-images/'+req.user.id+'/'+crypto.randomUUID()+'.'+spec.ext;
 const url=await storage.put(key,bytes,type);
 return res.status(201).json({key,url});
}