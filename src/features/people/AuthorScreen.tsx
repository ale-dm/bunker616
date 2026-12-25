import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/types';
import { EntityScreen } from './EntityScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Author'>;

export function AuthorScreen({ route, navigation }: Props) {
  return (
    <EntityScreen
      kind="author"
      name={route.params.name}
      navigation={navigation}
    />
  );
}
