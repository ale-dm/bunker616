import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/types';
import { EntityScreen } from './EntityScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Character'>;

export function CharacterScreen({ route, navigation }: Props) {
  return (
    <EntityScreen
      kind="character"
      name={route.params.name}
      entityKind={route.params.kind}
      navigation={navigation}
    />
  );
}
