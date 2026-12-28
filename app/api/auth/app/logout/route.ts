import {database,json} from '@/lib/server';
import {endSession} from '@/app/google-auth';

// Sign out of the Gomzo app: the token stops working everywhere.
export async function POST(req:Request){await endSession(database() as any,new Headers({authorization:req.headers.get('authorization')||''}));return json({ok:true})}
