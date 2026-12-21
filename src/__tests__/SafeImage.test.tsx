import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { PreferencesProvider } from '../context/PreferencesContext';
import { SafeImage, isSensitiveImage } from '../components/SafeImage';

const renderWithPrefs = (ui: React.ReactElement) =>
  render(<PreferencesProvider>{ui}</PreferencesProvider>);

describe('SafeImage & isSensitiveImage', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('flags images using VNDB sexual >= 1 or violence >= 1.5 thresholds', () => {
    expect(isSensitiveImage(0, 0)).toBe(false);
    expect(isSensitiveImage(0.9, 1.49)).toBe(false);
    expect(isSensitiveImage(1, 0)).toBe(true);
    expect(isSensitiveImage(0, 1.5)).toBe(true);
    expect(isSensitiveImage(2, 2)).toBe(true);
  });

  it('renders non-sensitive images without blur badges', async () => {
    await renderWithPrefs(
      <SafeImage uri="https://t.vndb.org/cv/safe.jpg" sexual={0} violence={0} />
    );

    expect(screen.queryByText(/18\+/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/Graphic/)).not.toBeOnTheScreen();
  });

  it('blurs sensitive images in Safe Mode, reveals on tap, and resets when URI changes', async () => {
    await renderWithPrefs(
      <SafeImage
        uri="https://t.vndb.org/cv/nsfw-1.jpg"
        sexual={1.5}
        allowReveal
      />
    );

    const revealBtn = screen.getByRole('button', {
      name: 'Reveal 18+ image',
    });
    expect(revealBtn).toBeOnTheScreen();
    expect(screen.getByText('18+ · Tap to view')).toBeOnTheScreen();

    await fireEvent.press(revealBtn);
    expect(
      screen.queryByRole('button', { name: 'Reveal 18+ image' })
    ).not.toBeOnTheScreen();

    // Recycling with a different URI re-applies blur protection
    await screen.rerender(
      <PreferencesProvider>
        <SafeImage
          uri="https://t.vndb.org/cv/nsfw-2.jpg"
          sexual={1.5}
          allowReveal
        />
      </PreferencesProvider>
    );

    expect(
      screen.getByRole('button', { name: 'Reveal 18+ image' })
    ).toBeOnTheScreen();
  });

  it('renders a non-interactive Graphic badge for violent images when allowReveal is false', async () => {
    await renderWithPrefs(
      <SafeImage
        uri="https://t.vndb.org/cv/violent.jpg"
        sexual={0}
        violence={1.8}
        allowReveal={false}
      />
    );

    expect(screen.getByText('Graphic')).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: /Reveal/i })
    ).not.toBeOnTheScreen();
  });

  it('respects stored Safe Mode preference when blurNsfw is disabled', async () => {
    await AsyncStorage.setItem(
      '@vndb_preferences_v1',
      JSON.stringify({ blurNsfw: false, defaultSpoilerLevel: 0 })
    );

    await renderWithPrefs(
      <SafeImage
        uri="https://t.vndb.org/cv/nsfw-visible.jpg"
        sexual={2}
        allowReveal
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Reveal 18+ image' })
      ).not.toBeOnTheScreen();
    });
  });

  it('renders placeholder label cleanly when URI is missing', async () => {
    await renderWithPrefs(
      <SafeImage uri={null} placeholderLabel="No Cover" />
    );
    expect(screen.getByText('No Cover')).toBeOnTheScreen();

    await screen.rerender(
      <PreferencesProvider>
        <SafeImage uri={null} placeholderLabel="No Cover" compactBadge />
      </PreferencesProvider>
    );
    expect(screen.queryByText('No Cover')).not.toBeOnTheScreen();
  });
});
