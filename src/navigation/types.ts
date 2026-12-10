import { NavigatorScreenParams } from '@react-navigation/native';
import { Character, VN } from '../api/vndb';

export type MainTabParamList = {
  HomeTab: undefined;
  SearchTab:
    | {
        initialTagId?: string;
        initialTagName?: string;
        initialQuery?: string;
        initialPlatform?: string;
        initialLanguage?: string;
        initialProducerId?: string;
        initialProducerName?: string;
      }
    | undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  Details: {
    vn?: VN;
    vnId?: string;
  };
  CharacterDetails: {
    character?: Character;
    characterId?: string;
    voiceActors?: { name: string; original?: string | null; note?: string | null }[];
  };
};
