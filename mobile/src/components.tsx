import { router } from 'expo-router';
import { useState } from 'react';
import { signIn } from '@/auth';
import { Btn, Glass, T } from '@/ui';
import { colors } from '@/theme';

/** Sign-in card for screens that need the guest's own trips. */
export function SignInCard({ title, text }: { title: string; text: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Glass style={{ marginTop: 16, padding: 22, borderRadius: 30, alignItems: 'center', gap: 6 }}>
      <T s={20} w={800} align="center">{title}</T>
      <T s={15} lh={22} c={colors.ink2} align="center">{text}</T>
      {error ? <T s={14} c={colors.dangerInk} align="center">{error}</T> : null}
      <Btn
        label="Continue with Google"
        kind="white"
        busy={busy}
        style={{ marginTop: 10, alignSelf: 'stretch' }}
        onPress={async () => {
          setBusy(true);
          setError('');
          try {
            await signIn();
          } catch (x) {
            setError((x as Error).message);
          }
          setBusy(false);
        }}
      />
      <T s={14} w={700} c={colors.green} onPress={() => router.push('/signup')} style={{ marginTop: 6 }}>New to Gomzo? Create account</T>
    </Glass>
  );
}
