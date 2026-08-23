import 'react-native-gesture-handler';
import 'react-native-url-polyfill/auto';
import React, { useState, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { supabase } from './src/lib/supabase';
import { getTodayMood, isOnboardingComplete } from './src/lib/storage';

import LoginScreen from './src/screens/LoginScreen';
import SignUpScreen from './src/screens/SignUpScreen';
import MainTabs from './src/navigation/MainTabs';
import OnboardingScreen from './src/screens/OnboardingScreen';
import DailyMoodModal from './src/components/DailyMoodModal';

const Stack = createNativeStackNavigator();

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [onboarded, setOnboarded] = useState(true); // assume done until checked
  const [showMoodModal, setShowMoodModal] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Check onboarding + daily mood after sign-in
  useEffect(() => {
    if (!session) return;
    isOnboardingComplete().then(done => {
      setOnboarded(done);
      if (done) {
        getTodayMood().then(mood => {
          if (!mood) setShowMoodModal(true);
        });
      }
    });
  }, [session]);

  if (loading) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {!session ? (
              <>
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="SignUp" component={SignUpScreen} />
              </>
            ) : !onboarded ? (
              <Stack.Screen name="Onboarding">
                {() => (
                  <OnboardingScreen
                    onComplete={() => {
                      setOnboarded(true);
                      getTodayMood().then(mood => {
                        if (!mood) setShowMoodModal(true);
                      });
                    }}
                  />
                )}
              </Stack.Screen>
            ) : (
              <Stack.Screen name="Main" component={MainTabs} />
            )}
          </Stack.Navigator>
        </NavigationContainer>

        {/* Daily mood check-in — shown once per day after sign-in */}
        <DailyMoodModal
          visible={showMoodModal}
          onDismiss={() => setShowMoodModal(false)}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
