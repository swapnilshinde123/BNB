type BaseProperty={id:string;name:string;area:string;type:string;guests:number;beds:number;baths:number;price:number;rating:string;reviews:number;tag:string;category:string;image:string;photos:string[];lat:number;lng:number;description:string};
/** No built-in sample homes: every listing comes from the database. */
export const properties:BaseProperty[]=[];
export type Property = BaseProperty & {version?:string;city?:string;state?:string;address?:string;photos?:string[];amenities?:string[];cleaningFee?:number;active?:boolean;managed?:boolean;companyId?:string;companyName?:string;reviewStatus?:string;reviewReason?:string;reviewVersion?:number;requestedActive?:boolean};
export const photo=(id:string,w=900,q=85)=>id.startsWith('data:image/')||id.startsWith('/')||/^https?:\/\//.test(id)?id:`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=${q}`;
export const money=(n:number)=>'₹'+n.toLocaleString('en-IN',Number.isInteger(n)?{}:{minimumFractionDigits:2,maximumFractionDigits:2});
