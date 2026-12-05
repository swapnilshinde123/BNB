import {gomzoProfiles} from './brand-links';
// Shared factual identity. No spelling guesses, unpublished founder or invented office address.
export const brand={
 name:'GOMZO',
 alternateNames:['Gomzo','Gomzo.co'],
 origin:'https://www.gomzo.co',
 tagline:'Stay a Little. Live a Lot.',
 description:'GOMZO is a homestay and vacation rental booking platform offering private apartments and memorable short stays.',
 email:'customer@gomzo.co',
 telephone:'+917083834078',
 language:'en-IN',
 country:'India',
 logo:'/brand/gomzo-wordmark.png',
 socialImage:'/brand/gomzo-social.png',
 profiles:gomzoProfiles,
} as const;
