import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { bookPath, getHome, money, type Home, type Quote } from '@/api';
import { authed, signIn, useAuth } from '@/auth';
import { Icon } from '@/icon';
import { colors, solid } from '@/theme';
import { nights, range, useSearch } from '@/trip';
import { Field, Glass, Loading, Page, Pill, Steps, T, Tag, Tap, TopBar, useEdges } from '@/ui';
import { haptic, HoldButton, RollingPrice, SubmitButton } from '@/anim';
import { requestKey } from '@/net';

const PHONE = /^\+?[\d\s-]{10,18}$/;

// Step 3 of 3: the website's live price, the guest's name and phone, then the booking is made on gomzo.co.
// Pay-now homes hold the dates and go to the payment screen; others send a request the host reviews.
export default function Request() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = useEdges();
  const s = useSearch();
  const { token, user } = useAuth();
  const [home, setHome] = useState<Home | null>(null);
  const [q, setQ] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [typed, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [round, setRound] = useState(0);
  // One key per booking attempt: a resend after a dropped connection can't make a second booking.
  const attempt = useRef(requestKey());
  const n = nights(s.checkIn, s.checkOut);

  useEffect(() => {
    getHome(id).then((h) => setHome(h ?? null));
  }, [id]);
  useEffect(() => {
    if (!s.checkIn || !s.checkOut) return;
    // Signed in, the price includes the first-stay offer when the guest qualifies.
    authed(`/api/pricing?propertyId=${encodeURIComponent(id)}&start=${s.checkIn}&end=${s.checkOut}&offer=1`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error((d as { error?: string }).error || 'Could not load the price. Please try again.');
        setQ(d as Quote);
      })
      .catch((x: Error) => setError(x.message));
  }, [id, s.checkIn, s.checkOut, token, round]);
  // Starts with the Google name until the guest types their own.
  const name = typed ?? user?.name ?? '';

  if (!n) return <Redirect href={{ pathname: '/dates', params: { home: id } }} />;
  if (!home || (!q && !error)) return <Page><TopBar title="Request to book" /><Loading /></Page>;

  const payNow = !!q?.payable;
  const host = home.host?.name?.split(' ')[0] || 'Your host';
  const nightTotal = q ? q.nights.reduce((t, x) => t + x.amount, 0) : 0;
  const ok = name.trim().length >= 2 && PHONE.test(phone.trim());
  const row = (a: string, b: string | number, strong?: boolean) => (
    <View key={a} style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 }, strong && { borderTopWidth: 1, borderTopColor: colors.line2, marginTop: 4, paddingTop: 12 }]}>
      <T s={15} w={strong ? 800 : 400}>{a}</T>
      {typeof b === 'number' ? <RollingPrice value={b} s={15} w={strong ? 800 : 400} /> : <T s={15} w={strong ? 800 : 400}>{b}</T>}
    </View>
  );
  const edit = () => router.push({ pathname: '/dates', params: { home: home.id } });

  const go = async () => {
    setError('');
    setBusy(true);
    try {
      if (!token && !(await signIn())) return;
      // Homes that need guest ID uploads use the website's own form, which has the ID step.
      if (q?.idRequired) {
        router.push({ pathname: '/book', params: { path: bookPath(home.id, s.checkIn, s.checkOut, s.guests), title: payNow ? 'Book and pay' : 'Request to book' } });
        return;
      }
      if (!ok) throw new Error('Enter your name and a 10-digit mobile number.');
      const r = await authed('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.current },
        body: JSON.stringify({
          propertyId: home.id,
          checkIn: s.checkIn,
          checkOut: s.checkOut,
          guests: s.guests,
          adultGuests: s.guests,
          name: name.trim(),
          phone: phone.trim(),
          email: user?.email,
          expectedTotal: q?.total,
          pricingVersion: q?.version,
          coupon: null,
          offer: !!q?.offer,
          payNow,
        }),
      });
      const d = (await r.json().catch(() => ({}))) as { id?: string; error?: string; pay?: { gateway?: unknown } };
      if (r.status === 409 && /Rates changed/i.test(d.error || '')) {
        setRound((x) => x + 1);
        attempt.current = requestKey();
        throw new Error('The price changed. Check the new total and try again.');
      }
      if (!r.ok || !d.id) throw new Error(d.error || 'Could not send the booking. Please try again.');
      haptic.success();
      if (d.pay?.gateway) router.replace({ pathname: '/book', params: { path: '/my-bookings', title: 'Payment' } });
      else if (d.pay) router.replace({ pathname: '/pay', params: { id: d.id } });
      else router.replace({ pathname: '/sent', params: { id: d.id } });
    } catch (x) {
      haptic.error();
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page bottom={130}>
        <TopBar title="Request to book" />
        <Steps step={3} label="Step 3 of 3 · Check and send" />
        <Glass style={{ marginTop: 12, padding: 20, borderRadius: 34, alignItems: 'center' }}>
          <T s={14} c={colors.ink2}>Total for {n} {n === 1 ? 'night' : 'nights'}</T>
          <View style={{ marginTop: 6 }}>
            <Tag label="incl. 5% GST" />
          </View>
          <View style={{ marginTop: 4 }}>{q ? <RollingPrice value={q.total} s={52} w={700} /> : <T s={52} lh={60} w={700}>—</T>}</View>
          <View style={{ marginTop: 8 }}>
            <Pill label={`${home.name} · ${range(s.checkIn, s.checkOut)}`} />
          </View>
        </Glass>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {[
            ['Dates', range(s.checkIn, s.checkOut)],
            ['Guests', `${s.guests} ${s.guests === 1 ? 'guest' : 'guests'}`],
          ].map(([k, v]) => (
            <Tap key={k} label={`Edit ${k}`} onPress={edit} style={[solid, { flex: 1, padding: 16, borderRadius: 26 }]}>
              <T s={13} c={colors.ink2}>{k}</T>
              <T s={16} w={700} style={{ marginTop: 2 }}>{v}</T>
              <T s={13} w={700} u>Edit</T>
            </Tap>
          ))}
        </View>
        {q ? (
          <View style={[solid, { marginTop: 12, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 26 }]}>
            {row(`${n} ${n === 1 ? 'night' : 'nights'}`, q.offer ? q.offer.original : nightTotal)}
            {q.offer ? row(`First stay −${q.offer.percent}%`, '−' + money(q.offer.discount)) : null}
            {row('Taxes · GST 5%', q.gst)}
            {row('Total', q.total, true)}
          </View>
        ) : null}
        {token && !q?.idRequired ? (
          <View style={[solid, { marginTop: 12, padding: 16, borderRadius: 26, gap: 12 }]}>
            <T s={17} w={800}>Your details</T>
            <Field label="Full name" value={name} onChange={setName} placeholder="As on your ID" />
            <Field label="Mobile number" value={phone} onChange={setPhone} placeholder="98765 43210" keyboardType="phone-pad" help={`Shared with ${host} for check-in`} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(232,240,235,0.9)' }}>
          <Icon name="shield" size={22} color={colors.green} />
          <T s={14} lh={20} c={colors.greenInk} style={{ flex: 1 }}>
            {payNow ? (
              <>
                <T s={14} lh={20} w={700} c={colors.greenInk}>Pay now to hold these dates.</T> Pay by UPI in the next 3 minutes. {host} checks the payment, then confirms. Free cancellation until 24 hours before check-in.
              </>
            ) : (
              <>
                <T s={14} lh={20} w={700} c={colors.greenInk}>₹0 now.</T> {host} reviews your request first. Pay only after they say yes.
              </>
            )}
          </T>
        </View>
        {error ? <T s={14} c={colors.dangerInk} style={{ marginTop: 12 }}>{error}</T> : null}
      </Page>
      {/* Hold to confirm only for the final send; sign-in and ID homes are a plain tap. */}
      {token && ok && !q?.idRequired && !busy ? (
        <HoldButton label={payNow ? `Hold to book · ${q ? money(q.total) : ''}` : 'Hold to send request'} h={62} style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }} onConfirm={go} />
      ) : (
        <SubmitButton
          label={!token ? 'Sign in to continue' : payNow ? `Continue to pay ${q ? money(q.total) : ''}` : 'Send request'}
          h={58}
          state={busy ? 'busy' : 'idle'}
          dim={!(!token || ok || q?.idRequired)}
          style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }}
          onPress={go}
        />
      )}
    </KeyboardAvoidingView>
  );
}
