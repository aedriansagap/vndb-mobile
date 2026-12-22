import React from 'react';
import { render, screen } from '@testing-library/react-native';
import {
  ScoreDistributionBar,
  buildScoreBuckets,
} from '../components/profile/ScoreDistributionBar';
import { UserListEntry } from '../api/vndb';

const makeEntry = (id: string, vote: number | null): UserListEntry => ({
  id,
  vote,
  labels: [],
});

describe('ScoreDistributionBar', () => {
  it('bins VNDB 10-100 votes into 1-10 score buckets accurately', () => {
    const { buckets, totalRated, maxCount } = buildScoreBuckets([
      makeEntry('v1', 95), // rounds to 10
      makeEntry('v2', 100), // 10
      makeEntry('v3', 84), // rounds to 8
      makeEntry('v4', 10), // 1
      makeEntry('v5', null), // unrated
    ]);

    expect(totalRated).toBe(4);
    expect(maxCount).toBe(2);
    expect(buckets).toHaveLength(10);
    expect(buckets.find((b) => b.score === 10)?.count).toBe(2);
    expect(buckets.find((b) => b.score === 8)?.count).toBe(1);
    expect(buckets.find((b) => b.score === 1)?.count).toBe(1);
    expect(buckets.find((b) => b.score === 5)?.count).toBe(0);
  });

  it('renders nothing when no entries have a vote', async () => {
    await render(<ScoreDistributionBar entries={[makeEntry('v1', null)]} />);
    expect(screen.queryByText('Score Distribution')).not.toBeOnTheScreen();
  });

  it('renders histogram header and rated count when votes exist', async () => {
    await render(
      <ScoreDistributionBar
        entries={[makeEntry('v1', 90), makeEntry('v2', 80), makeEntry('v3', 90)]}
      />
    );
    expect(screen.getByText('Score Distribution')).toBeOnTheScreen();
    expect(screen.getByText('3 rated titles')).toBeOnTheScreen();
  });
});
