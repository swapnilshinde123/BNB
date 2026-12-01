import {Wifi,AirVent,CookingPot,Car,Laptop,Tv,Refrigerator,Coffee,Flame,ArrowUpDown,Dumbbell,ShieldCheck,Cctv,BedDouble,BriefcaseMedical,CalendarClock,WashingMachine,ShowerHead,Shirt,BookOpen,AlarmSmoke,Utensils,Wine,Sun,Bath,Baby,Waves,Trees,FireExtinguisher,Microwave,Snowflake,Droplets,Sparkles,Home,type LucideIcon} from 'lucide-react';
// One icon per amenity, matched by keywords so Airbnb-style names ("AC – split-type", "Free on-street parking") still get the right icon.
const RULES:[RegExp,LucideIcon][]=[
 [/wi-?fi|internet/i,Wifi],[/air ?con|\bac\b/i,AirVent],[/microwave/i,Microwave],[/fridge|refrigerator/i,Refrigerator],[/freezer/i,Snowflake],
 [/kitchen|cooking/i,CookingPot],[/crockery|cutlery|dishes|utensil/i,Utensils],[/kettle|coffee|tea/i,Coffee],[/wine/i,Wine],
 [/parking|garage/i,Car],[/workspace|desk|office/i,Laptop],[/\btv\b|television/i,Tv],[/hot water|geyser|heater|heating/i,Flame],
 [/lift|elevator/i,ArrowUpDown],[/gym|fitness/i,Dumbbell],[/security camera|cctv/i,Cctv],[/gated|security|safe/i,ShieldCheck],
 [/bed linen|pillow|blanket|\bbed\b|cot|crib/i,BedDouble],[/first aid/i,BriefcaseMedical],[/long[- ]term/i,CalendarClock],
 [/washing machine|laundry|washer|dryer/i,WashingMachine],[/shower|shampoo|soap|body wash|gel/i,ShowerHead],[/bath/i,Bath],
 [/hanger|wardrobe|clothes|storage|iron/i,Shirt],[/book|reading/i,BookOpen],[/smoke|carbon monoxide|alarm/i,AlarmSmoke],
 [/fire extinguisher/i,FireExtinguisher],[/balcony|patio|terrace|view/i,Sun],[/pool|beach|lake/i,Waves],[/garden|park|backyard/i,Trees],
 [/baby|child|kid/i,Baby],[/water|purifier|ro\b/i,Droplets],[/essentials|towel|toiletr/i,Sparkles],
];
export const amenityIcon=(name:string):LucideIcon=>RULES.find(([re])=>re.test(name))?.[1]||Home;
export function AmenityIcon({name,size=16}:{name:string;size?:number}){const Icon=amenityIcon(name);return <Icon size={size}/>}
