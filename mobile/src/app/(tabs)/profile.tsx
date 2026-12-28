import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { View } from 'react-native';
import { INSTAGRAM, openSite } from '@/api';
import { signIn, signOut, useAuth } from '@/auth';
import { useBookings } from '@/bookings';
import { Icon } from '@/icon';
import { colors } from '@/theme';
import { Glass, Group, ListRow, Page, T, Tag, Tap } from '@/ui';

export default function Profile() {
  const { user } = useAuth();
  const { list } = useBookings();
  const trips = (list || []).filter((b) => b.status === 'confirmed').length;
  const web = (path: string, title: string) => router.push({ pathname: '/book', params: { path, title } });
  return (
    <Page bottom={130}>
      <Glass style={{ padding: 20, borderRadius: 32, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {user?.picture ? <Image alt="" source={user.picture} style={{ width: 64, height: 64 }} /> : user ? <T s={26} w={800} c="#fff">{user.name[0]}</T> : <Icon name="user" size={28} color="#fff" />}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T s={21} w={700} lines={1}>{user ? user.name.split(' ')[0] : 'Guest'}</T>
          {user ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Tag label="Signed in" kind="green" />
              <Tag label={`${trips} ${trips === 1 ? 'trip' : 'trips'}`} kind="white" />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Tap label="Sign in" onPress={() => signIn().catch(() => {})}>
                <Tag label="Sign in" kind="green" />
              </Tap>
              <Tap label="Create account" onPress={() => router.push('/signup')}>
                <Tag label="Create account" kind="white" />
              </Tap>
            </View>
          )}
        </View>
      </Glass>
      <Tap label="Switch to hosting" onPress={() => openSite('/host')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 28, backgroundColor: colors.ink }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="swap" size={20} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <T s={16} w={700} c="#fff">Switch to hosting</T>
          <T s={13} c="rgba(255,255,255,0.8)">Manage homes and bookings</T>
        </View>
        <Icon name="chev" size={18} color="#fff" />
      </Tap>
      <Group style={{ marginTop: 12 }}>
        {user ? <ListRow icon="user" title="Personal info" sub={user.email} onPress={() => web('/my-bookings', 'My bookings')} /> : null}
        {user ? <ListRow icon="shield" title="Saved ID" sub="Delete it any time" onPress={() => web('/my-bookings', 'Saved ID')} /> : null}
        <ListRow icon="bell" title="Notifications" sub="Booking updates" onPress={() => router.push('/alerts')} />
        <ListRow icon="pin" title="Language and currency" sub="English · ₹ INR" />
        <ListRow icon="home" title="List your home" sub="Earn with Gomzo" onPress={() => openSite('/list-your-property')} />
        <ListRow icon="help" title="Help and support" onPress={() => router.push('/help')} />
        <ListRow icon="star" title="Follow us on Instagram" onPress={() => Linking.openURL(INSTAGRAM)} last={!user} />
        {user ? <ListRow icon="logout" title="Log out" onPress={() => signOut()} last /> : null}
      </Group>
    </Page>
  );
}
