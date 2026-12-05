import {staysMetadata,StaysPage} from '@/lib/stays-page';
import {cityStaysMetadata,CityStaysPage} from '@/lib/city-stays-page';
type Props={params:Promise<{slug:string}>};
// City pages exist only for published inventory; legacy Pune neighbourhood routes remain redirects.
export async function generateMetadata({params}:Props){const {slug}=await params;return slug==='pune'?staysMetadata('pune'):cityStaysMetadata(slug)}
export default async function Stays({params}:Props){const {slug}=await params;return slug==='pune'?<StaysPage slug="pune"/>:<CityStaysPage slug={slug}/>}
