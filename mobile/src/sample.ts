import { photos } from '@/assets';

// Sample trip and messages shown until the app has its own sign-in; the same content as the app design.
export const SAMPLE = {
  trip: {
    ref: 'ANG-8817B490',
    home: 'Casa Visava',
    area: 'Wakad',
    dates: '27–29 Dec',
    guests: 2,
    checkIn: 'Sun, 27 Dec',
    checkOut: 'Tue, 29 Dec',
    address: 'Flat 1204, Palm Heights, Wakad',
    host: 'Harsh',
    photo: photos.living,
  },
  past: [
    { home: 'The Palm House', where: 'Koregaon Park · 16–17 Nov', price: '₹2,700', photo: photos.chairs },
    { home: 'Iraya HomeStays', where: 'Wakad · 26–27 Oct', price: '₹3,150', photo: photos.sofa },
  ],
  inbox: [
    { who: 'Harsh', initial: 'H', when: '2m', text: 'Shared a contact number', sub: 'Casa Visava · 27–29 Dec', kind: 'host', unread: true },
    { who: 'Gomzo support', initial: 'G', when: 'Mon', text: 'Your ID was approved for future stays.', sub: 'Help', kind: 'support', unread: false },
    { who: 'Aditi', initial: 'A', when: 'Oct', text: 'Hope you enjoyed the stay!', sub: 'Iraya HomeStays', kind: 'host', unread: false },
  ],
};
