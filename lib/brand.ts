import {gomzoProfiles} from './brand-links';
// Shared factual identity. No spelling guesses, unpublished founder or invented office address.
export const brand={
 name:'GOMZO',
 alternateNames:['Gomzo','Gomzo.co'],
 origin:'https://www.gomzo.co',
 tagline:'Stay a Little. Live a Lot.',
 description:'GOMZO is a homestay and vacation rental booking platform offering private apartments and memorable short stays.',
 email:'customer@gomzo.co',
 telephone:'+917410546696',
 // Gomzo's own support line: guests reach Gomzo, hosts reach the Gomzo admin team. Not a host's property number.
 whatsapp:'917410546696',
 whatsappLabel:'+91 74105 46696',
 language:'en-IN',
 country:'India',
 logo:'/brand/gomzo-wordmark.png',
 socialImage:'/brand/gomzo-social.png',
 profiles:gomzoProfiles,
} as const;
