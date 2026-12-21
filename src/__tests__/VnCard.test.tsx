import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PreferencesProvider } from '../context/PreferencesContext';
import { VnCard } from '../components/VnCard';
import type { VN } from '../api/vndb';

const sampleVn: VN = {
  id: 'v2002',
  title: 'Steins;Gate',
  alttitle: 'シュタインズ・ゲート',
  released: '2009-10-15',
  length: 4,
  length_minutes: 3000,
  rating: 90.2,
  developers: [{ id: 'p1', name: '5pb.' }],
  image: {
    id: 'cv2002',
    url: 'https://t.vndb.org/cv/02/2002.jpg',
    sexual: 0,
    violence: 0,
  },
  description: null,
};

describe('VnCard', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('displays title, developer, formatted rating, year, length badge, and invokes onPressVn', async () => {
    const onPressVn = jest.fn();

    await render(
      <PreferencesProvider>
        <VnCard vn={sampleVn} onPressVn={onPressVn} />
      </PreferencesProvider>
    );

    expect(screen.getByText('Steins;Gate')).toBeOnTheScreen();
    expect(screen.getByText('5pb.')).toBeOnTheScreen();
    expect(screen.getByText('9.0')).toBeOnTheScreen();
    expect(screen.getByText('2009')).toBeOnTheScreen();
    expect(screen.getByText('~50h')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button'));
    expect(onPressVn).toHaveBeenCalledTimes(1);
    expect(onPressVn).toHaveBeenCalledWith(sampleVn);
  });

  it('falls back to alttitle when developers are absent and calls legacy onPress', async () => {
    const onPress = jest.fn();
    const vnWithoutDev: VN = {
      ...sampleVn,
      developers: [],
      rating: null,
      released: null,
      length: null,
      length_minutes: null,
    };

    await render(
      <PreferencesProvider>
        <VnCard vn={vnWithoutDev} onPress={onPress} />
      </PreferencesProvider>
    );

    expect(screen.getByText('シュタインズ・ゲート')).toBeOnTheScreen();
    expect(screen.queryByText('9.0')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
