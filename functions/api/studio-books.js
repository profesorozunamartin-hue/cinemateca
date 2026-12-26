import {live} from '../_studio.js';
export async function onRequestGet({env}){
 return Response.json(await live(env,'biblioteca'),{headers:{'Cache-Control':'private,max-age=30'}});
}
