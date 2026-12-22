import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
import { OfflineBanner } from '../components/OfflineBanner';

jest.mock('expo-network', () => ({
  useNetworkState: jest.fn(),
}));

const mockedUseNetworkState = useNetworkState as jest.Mock;

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderBanner = () =>
  render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <OfflineBanner />
    </SafeAreaProvider>
  );

describe('OfflineBanner', () => {
  beforeEach(() => {
    mockedUseNetworkState.mockReset();
  });

  it('renders nothing when connected and internet is reachable', async () => {
    mockedUseNetworkState.mockReturnValue({
      isConnected: true,
      isInternetReachable: true,
      type: 'WIFI',
    });

    await renderBanner();
    expect(
      screen.queryByText(/Offline — showing cached data/i)
    ).not.toBeOnTheScreen();
  });

  it('renders nothing while initial network state is unknown', async () => {
    mockedUseNetworkState.mockReturnValue({});

    await renderBanner();
    expect(
      screen.queryByText(/Offline — showing cached data/i)
    ).not.toBeOnTheScreen();
  });

  it('shows offline banner when isConnected is false', async () => {
    mockedUseNetworkState.mockReturnValue({
      isConnected: false,
      isInternetReachable: false,
      type: 'NONE',
    });

    await renderBanner();
    expect(
      screen.getByText(/Offline — showing cached data/i)
    ).toBeOnTheScreen();
  });

  it('shows offline banner when isInternetReachable is false', async () => {
    mockedUseNetworkState.mockReturnValue({
      isConnected: true,
      isInternetReachable: false,
      type: 'WIFI',
    });

    await renderBanner();
    expect(
      screen.getByText(/Offline — showing cached data/i)
    ).toBeOnTheScreen();
  });
});
