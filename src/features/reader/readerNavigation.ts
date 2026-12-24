import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/types';

// Vuelve a las pestañas que ya están debajo del lector y abre Biblioteca;
// `navigate('Tabs', …)` apilaría unas pestañas nuevas encima.
export function returnToLibrary(
  navigation: Pick<NativeStackNavigationProp<RootStackParamList>, 'popTo'>,
): void {
  navigation.popTo('Tabs', { screen: 'LibraryTab' });
}
