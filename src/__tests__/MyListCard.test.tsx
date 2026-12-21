import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  MyListCard,
  type MyListCardProps,
} from '../components/details/MyListCard';

function buildProps(overrides: Partial<MyListCardProps> = {}): MyListCardProps {
  return {
    isAuthenticated: true,
    hasAuthInfo: true,
    canWriteList: true,
    inUserList: true,
    isUpdatingList: false,
    listFeedback: null,
    userLabels: [1],
    customLabels: [
      { id: 10, label: 'Favorites', private: false },
      { id: 11, label: '100% Cleared', private: true },
    ],
    userVote: 85,
    userNotes: 'Great route pacing',
    savedNotes: 'Great route pacing',
    onChangeNotes: jest.fn(),
    onUpdateList: jest.fn(),
    onAdjustScore: jest.fn(),
    onSaveNotes: jest.fn(),
    onDeleteFromList: jest.fn(),
    onOpenProfile: jest.fn(),
    ...overrides,
  };
}

describe('MyListCard', () => {
  it('renders sign-in banner when unauthenticated and opens Profile on press', async () => {
    const props = buildProps({ isAuthenticated: false });
    await render(<MyListCard {...props} />);

    expect(screen.getByText('Track this Visual Novel')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Connect your VNDB token in Profile',
      })
    );
    expect(props.onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it('toggles built-in status pills and custom VNDB labels', async () => {
    const props = buildProps({ userLabels: [1, 10] });
    await render(<MyListCard {...props} />);

    expect(
      screen.getByRole('button', { name: 'Status Playing' })
    ).toBeSelected();
    expect(
      screen.getByRole('button', { name: 'Custom label Favorites' })
    ).toBeSelected();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Status Finished' })
    );
    expect(props.onUpdateList).toHaveBeenCalledWith(undefined, 2);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Custom label 100% Cleared' })
    );
    expect(props.onUpdateList).toHaveBeenCalledWith(undefined, 11);
  });

  it('displays exact decimal score and triggers whole-number and fine-tune score updates', async () => {
    const props = buildProps({ userVote: 85 });
    await render(<MyListCard {...props} />);

    expect(screen.getByText('8.5 / 10')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Rate 9 out of 10' })
    );
    expect(props.onUpdateList).toHaveBeenCalledWith(90, undefined);

    await fireEvent.press(screen.getByRole('button', { name: 'Clear score' }));
    expect(props.onUpdateList).toHaveBeenCalledWith(null, undefined);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Decrease score by 0.5' })
    );
    expect(props.onAdjustScore).toHaveBeenCalledWith(-5);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Decrease score by 0.1' })
    );
    expect(props.onAdjustScore).toHaveBeenCalledWith(-1);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Increase score by 0.1' })
    );
    expect(props.onAdjustScore).toHaveBeenCalledWith(1);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Increase score by 0.5' })
    );
    expect(props.onAdjustScore).toHaveBeenCalledWith(5);
  });

  it('disables fine-tune buttons at minimum (1.0) and maximum (10.0) score bounds', async () => {
    const minProps = buildProps({ userVote: 10 });
    await render(<MyListCard {...minProps} />);

    expect(
      screen.getByRole('button', { name: 'Decrease score by 0.5' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Decrease score by 0.1' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Increase score by 0.1' })
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Increase score by 0.5' })
    ).toBeEnabled();

    await screen.rerender(<MyListCard {...buildProps({ userVote: 100 })} />);
    expect(
      screen.getByRole('button', { name: 'Increase score by 0.1' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Increase score by 0.5' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Decrease score by 0.1' })
    ).toBeEnabled();
  });

  it('shows Read-only badge and disables list controls when token lacks listwrite permission', async () => {
    const props = buildProps({
      canWriteList: false,
      hasAuthInfo: true,
      userVote: 85,
      userNotes: 'Unsaved edit',
      savedNotes: 'Old note',
    });
    await render(<MyListCard {...props} />);

    expect(screen.getByText('Read-only')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Status Playing' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Rate 8 out of 10' })
    ).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Increase score by 0.1' })
    ).not.toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Remove visual novel from list' })
    ).not.toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Save personal notes' })
    ).not.toBeOnTheScreen();
  });

  it('shows Save Notes button only when notes are modified and supports deleting list entry', async () => {
    const cleanProps = buildProps({
      userNotes: 'Finished true end',
      savedNotes: 'Finished true end',
    });
    await render(<MyListCard {...cleanProps} />);

    expect(
      screen.queryByRole('button', { name: 'Save personal notes' })
    ).not.toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByPlaceholderText('Add personal thoughts, route progress...'),
      'Finished all routes'
    );
    expect(cleanProps.onChangeNotes).toHaveBeenCalledWith(
      'Finished all routes'
    );

    const dirtyProps = buildProps({
      userNotes: 'Finished all routes',
      savedNotes: 'Finished true end',
    });
    await screen.rerender(<MyListCard {...dirtyProps} />);

    const saveBtn = screen.getByRole('button', {
      name: 'Save personal notes',
    });
    expect(saveBtn).toBeOnTheScreen();
    await fireEvent.press(saveBtn);
    expect(dirtyProps.onSaveNotes).toHaveBeenCalledTimes(1);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Remove visual novel from list' })
    );
    expect(dirtyProps.onDeleteFromList).toHaveBeenCalledTimes(1);
  });
});
