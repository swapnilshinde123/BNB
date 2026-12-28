import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { welcomed } from '@/saved';
import { colors } from '@/theme';

// First launch shows the welcome slides; after that the app opens straight on Explore.
export default function Start() {
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    welcomed().then(setSeen);
  }, []);
  if (seen === null) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  return <Redirect href={seen ? '/(tabs)' : '/welcome'} />;
}
