import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Icon, TopAppBar } from '@/components/ui';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';

const policyItems = [
  ['Data collection', 'We collect your name, contact details, and profile information to create and manage your account.'],
  ['Profile visibility', 'Other users may view relevant profile information when browsing opportunities or connecting with you.'],
  ['Communication', 'Messages and shared information are used to facilitate communication between users.'],
  ['Feedback', 'Ratings and reviews may be displayed on your profile to help build trust within the community.'],
  ['Data handling', 'Personal information is used only for legitimate platform purposes and protected with appropriate safeguards.'],
  ['Data retention', 'Your account information is retained while your account remains active.'],
  ['Account and data deletion', 'You may request deletion of your account and associated profile data.'],
] as const;

export default function PrivacyNoticeScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <TopAppBar title="Privacy Notice" showBack onBack={() => (router.canGoBack() ? router.back() : router.replace('/auth/register'))} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: colors.paidBg, borderColor: colors.border }]}>
          <Icon name="privacy_tip" size={28} color={colors.primary} />
          <Text style={[styles.title, { color: colors.onSurface }]}>Privacy Notice & User Consent</Text>
          <Text style={[styles.intro, { color: colors.onSurfaceVariant }]}>KayaConnect respects your privacy and protects your personal information in accordance with the Data Privacy Act of 2012 (Republic Act No. 10173).</Text>
        </View>
        <Card style={styles.card}>
          <Text style={[styles.heading, { color: colors.onSurface }]}>How we handle your information</Text>
          <Text style={[styles.body, { color: colors.onSurfaceVariant }]}>Before registering, please understand how your information will be handled:</Text>
          {policyItems.map(([title, description]) => (
            <View key={title} style={styles.item}>
              <View style={[styles.bullet, { backgroundColor: colors.primaryContainer }]} />
              <Text style={[styles.body, styles.itemText, { color: colors.onSurfaceVariant }]}><Text style={{ color: colors.onSurface, fontWeight: '700' }}>{title}: </Text>{description}</Text>
            </View>
          ))}
          <Text style={[styles.body, styles.rights, { color: colors.onSurfaceVariant }]}>You have the right to be informed about how your personal information is used and to exercise your applicable rights under the Data Privacy Act of 2012.</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { 
    flex: 1 
  
  },
  content: { 
    alignSelf: 'center', 
    maxWidth: 480, 
    padding: Spacing.gutter, 
    paddingBottom: Spacing.xl * 2, 
    width: '100%' 
  },
  hero: { 
    alignItems: 'center', 
    borderRadius: BorderRadius.lg, 
    borderWidth: 1, gap: Spacing.xs, 
    marginBottom: Spacing.md, 
    padding: Spacing.lg 
  },
  title: { 
    fontSize: 20, 
    fontWeight: '700', 
    textAlign: 'center' 
  },
  intro: { 
    fontSize: 13, 
    lineHeight: 19, 
    textAlign: 'center' 
  },
  card: { 
    marginBottom: Spacing.md 
  },
  heading: { 
    fontSize: 16, 
    fontWeight: '700', 
    marginBottom: Spacing.xs 
  },
  body: { 
    fontSize: 13, 
    lineHeight: 19 
  },
  item: { 
    alignItems: 'flex-start', 
    flexDirection: 'row', 
    marginTop: Spacing.sm 
  },
  bullet: { 
    borderRadius: BorderRadius.full, 
    height: 6, 
    marginRight: Spacing.sm, 
    marginTop: 7, 
    width: 6 
  },
  itemText: { 
    flex: 1 
  },
  rights: { 
    marginTop: Spacing.md 
  },
});
