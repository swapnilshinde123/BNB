import type {Property} from './properties';
import {origin} from './seo';
import {propertyPath} from './seo-paths';
import {cityOf,stateOf} from './location';
import {photoList,absolutePhotoUrl} from './photo-url';
// Only published, guest-visible fields. Never include the private street address, contact or booking data.
// A base rate is not date-specific availability; no InStock or unverified review claims.
export function propertySchema(p:Property){
 const url=origin+propertyPath(p),validGeo=Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
 return {'@context':'https://schema.org','@type':'VacationRental','@id':url+'#accommodation',mainEntityOfPage:{'@id':url+'#webpage'},name:p.name,identifier:p.id,url,description:p.description,image:photoList(p).filter(Boolean).map((_,i)=>absolutePhotoUrl(p,i,1200,origin)),
 ...(validGeo?{latitude:p.lat,longitude:p.lng,geo:{'@type':'GeoCoordinates',latitude:p.lat,longitude:p.lng}}:{}),
 checkinTime:'12:00:00+05:30',checkoutTime:'10:00:00+05:30',
 address:{'@type':'PostalAddress',addressLocality:p.area+', '+cityOf(p),addressRegion:stateOf(p),addressCountry:'IN'},
 containedInPlace:{'@type':'City',name:cityOf(p),containedInPlace:{'@type':'AdministrativeArea',name:stateOf(p)}},
 containsPlace:{'@type':'Accommodation','@id':url+'#space',additionalType:'EntirePlace',name:p.type,numberOfBedrooms:p.beds,numberOfBathroomsTotal:p.baths,occupancy:{'@type':'QuantitativeValue',value:p.guests},amenityFeature:(p.amenities||[]).map(name=>({'@type':'LocationFeatureSpecification',name,value:true}))},
 ...(Number.isFinite(p.price)&&p.price>0?{priceRange:'INR '+p.price+' per night (base rate)',makesOffer:{'@type':'Offer','@id':url+'#base-rate',url:origin+'/rooms/'+encodeURIComponent(p.id),priceCurrency:'INR',price:p.price,description:'Base nightly rate. Date-specific rates and 5% GST are shown before requesting; choose dates to check availability.',priceSpecification:{'@type':'UnitPriceSpecification',price:p.price,priceCurrency:'INR',unitText:'night'}}}:{})};
}
