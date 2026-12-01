'use client';
import {useEffect} from 'react';
import {HostEnquiry,openHostEnquiry} from '@/components/stays/host-enquiry';
// Any element marked data-host-join opens the "Become a Gomzo host" request form.
export function HostPlanJoin(){
 useEffect(()=>{const onClick=(e:MouseEvent)=>{const t=(e.target as HTMLElement|null)?.closest('[data-host-join]');if(!t)return;e.preventDefault();openHostEnquiry()};document.addEventListener('click',onClick);if(location.hash==='#apply')setTimeout(openHostEnquiry,300);return()=>document.removeEventListener('click',onClick)},[]);
 return <HostEnquiry hideBanner/>}
