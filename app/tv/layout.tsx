import {privateMetadata} from '@/lib/seo';
export const metadata={...privateMetadata,title:'Welcome | Gomzo TV'};
// Old TV browsers (basic AOSP TVs, Android 5–7 WebViews) can't run the full page; send them to the plain-HTML version.
const legacyCheck="try{new Function('var a={};return a?.b??1;');if(!window.fetch||!window.Promise||!window.CSS||!CSS.supports('display','grid'))throw 0}catch(e){location.replace('/tv/lite')}";
export default function TvLayout({children}:{children:React.ReactNode}){return <><script dangerouslySetInnerHTML={{__html:legacyCheck}}/><noscript><meta httpEquiv="refresh" content="0;url=/tv/lite"/></noscript>{children}</>}
