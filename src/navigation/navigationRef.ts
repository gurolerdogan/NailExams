import { createNavigationContainerRef } from '@react-navigation/native';
import type { AppTabParamList } from './TabNavigator';

/** Lets code outside screens (notification taps) navigate once the tabs are mounted. */
export const navigationRef = createNavigationContainerRef<AppTabParamList>();
