// Short address for the AOSP build (no WebView needed), easy to type with a TV remote: gomzo.co/tvlite
export function GET(req:Request){return Response.redirect(new URL('/downloads/gomzo-tv-aosp.apk',req.url).toString().replace('://gomzo.co','://www.gomzo.co'),302)}
