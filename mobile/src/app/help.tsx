import * as Linking from 'expo-linking';
import { View } from 'react-native';
import { openSite, whatsapp } from '@/api';
import { colors } from '@/theme';
import { Btn, Glass, Group, ListRow, Page, T, TopBar } from '@/ui';

export default function Help() {
  return (
    <Page>
      <TopBar title="Help" />
      <Glass style={{ marginTop: 14, padding: 20, borderRadius: 30 }}>
        <T s={24} w={800}>How can we help?</T>
        <T s={15} c={colors.ink2} style={{ marginTop: 6 }}>A real person from Gomzo replies, usually within minutes.</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Btn label="Chat with us" icon="chat" s={16} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => Linking.openURL(whatsapp('Hi Gomzo, I need help'))} />
          <Btn label="Email" kind="solid" s={16} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => Linking.openURL('mailto:hello@gomzo.co')} />
        </View>
      </Glass>
      <T s={13} w={700} c={colors.ink2} style={{ marginTop: 18, marginHorizontal: 6, marginBottom: 8 }}>Common questions</T>
      <Group>
        <ListRow icon="help" title="When is my booking confirmed?" onPress={() => openSite('/faq')} />
        <ListRow icon="help" title="How do I cancel and get a refund?" onPress={() => openSite('/faq')} />
        <ListRow icon="help" title="Why do I need to add an ID?" onPress={() => openSite('/faq')} />
        <ListRow icon="help" title="What does the price include?" onPress={() => openSite('/faq')} last />
      </Group>
      <Group style={{ marginTop: 12 }}>
        <ListRow icon="shield" title="Privacy" onPress={() => openSite('/privacy')} />
        <ListRow icon="list" title="Terms of use" onPress={() => openSite('/terms')} last />
      </Group>
    </Page>
  );
}
