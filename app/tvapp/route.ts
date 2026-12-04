// Short address that is easy to type with a TV remote in the Downloader app: gomzo.co/tvapp
export function GET(req:Request){return Response.redirect(new URL('/downloads/gomzo-tv.apk',req.url).toString().replace('://gomzo.co','://www.gomzo.co'),302)}
