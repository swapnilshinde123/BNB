// Shared by the no-JavaScript TV pages (/tv/lite pairing and /tvscreen): plain CSS that old TV browsers understand.
export const liteCss=(bg:string)=>`
html,body{margin:0;height:100%;background:${bg};color:#f4f6fb;font-family:Roboto,'Helvetica Neue',Arial,sans-serif;overflow:hidden}
.name:before{content:'';display:inline-block;vertical-align:middle;width:8.65vw;height:2.5vw;padding-right:.94vw;margin-right:.94vw;border-right:2px solid currentColor;background:transparent url('/brand/gomzo-wordmark.png') left center/8.65vw auto no-repeat}
.wrap{display:-webkit-box;display:-webkit-flex;display:flex;height:100%}
.ph{width:26vw;background-size:cover;background-position:center;position:relative}.ph:after{content:'';position:absolute;top:0;right:0;bottom:0;width:60%;background:-webkit-linear-gradient(left,rgba(0,0,0,0),${bg});background:linear-gradient(90deg,rgba(0,0,0,0),${bg})}
.main{-webkit-box-flex:1;-webkit-flex:1;flex:1;padding:4.2vw 3.4vw 3vw 3vw;display:-webkit-box;display:-webkit-flex;display:flex}
.col{-webkit-box-flex:1;-webkit-flex:1;flex:1;padding-right:3vw}.side{width:23vw}
.name{font-size:2.8vw;font-weight:bold}.cap{font-size:1.15vw;letter-spacing:.25vw;text-transform:uppercase;color:#a9b7d3;margin-top:.7vw}.acc{color:var(--a)}
h1{font-size:5vw;line-height:1.05;margin:2.6vw 0 0;font-weight:bold}p{font-size:1.65vw;line-height:1.45;margin:1.5vw 0 0;color:#dfe6f3}
.box{margin-top:2.2vw;border:2px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);border-radius:1.6vw;padding:1.5vw 1.8vw;display:-webkit-box;display:-webkit-flex;display:flex}
.box div{-webkit-box-flex:1;-webkit-flex:1;flex:1}.big{font-size:1.9vw;font-weight:bold;margin-top:.4vw}
.wifi{border:2px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);border-radius:2vw;padding:2vw 1.6vw;text-align:center}
.qr{background:#fff;border-radius:1vw;width:13vw;height:13vw;margin:1.4vw auto 0;padding:.8vw;box-sizing:border-box}.qr svg{width:100%;height:100%}
.chips{margin-top:2vw}.chip{display:inline-block;font-size:1.05vw;padding:.45vw .9vw;border-radius:2vw;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);margin:0 .5vw .5vw 0}
.need{margin-top:2vw;border-left:2px solid rgba(255,255,255,.2);padding-left:1.4vw;font-size:1.2vw;color:#a9b7d3}.need b{display:block;color:#f4f6fb;font-size:1.5vw}
.code{margin:4vh 0}.code span{display:inline-block;width:7vw;height:9vw;line-height:9vw;font-size:6vw;font-weight:bold;margin:0 .5vw;border-radius:1.2vw;background:rgba(255,255,255,.07);border:2px solid rgba(243,192,107,.45);font-family:monospace}
.center{height:100%;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;text-align:center}
`;
export const fmtDay=(iso:string)=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
export const to12=(hhmm:string)=>{const [h,m]=hhmm.split(':').map(Number);return `${((h+11)%12)+1}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`};
export const nightsBetween=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
