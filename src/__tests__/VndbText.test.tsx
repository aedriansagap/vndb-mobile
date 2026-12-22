import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  VndbText,
  parseInternalVndbLink,
  parseVndbBBCode,
  stripBBCodePreview,
} from '../components/VndbText';

describe('VndbText BBCode parser & component', () => {
  it('redacts nested formatting inside [spoiler] blocks without leaking text', () => {
    const input = 'Intro [spoiler]secret [b]plot twist[/b] here[/spoiler] outro';
    const preview = stripBBCodePreview(input);
    expect(preview).toBe('Intro [spoiler] outro');
    expect(preview).not.toContain('plot twist');

    const ast = parseVndbBBCode(input);
    const spoilerNode = ast.find((n) => n.type === 'spoiler');
    expect(spoilerNode).toBeDefined();
    expect(spoilerNode?.content).toBe('secret plot twist here');
  });

  it('keeps unclosed [spoiler] safely wrapped instead of leaking', () => {
    const preview = stripBBCodePreview('Start [spoiler]hidden [i]ending[/i]');
    expect(preview).toBe('Start [spoiler]');
    expect(preview).not.toContain('ending');
  });

  it('parses internal VN, character, and staff links accurately', () => {
    expect(parseInternalVndbLink('/v2016')).toEqual({ type: 'vn', id: 'v2016' });
    expect(parseInternalVndbLink('https://vndb.org/c42')).toEqual({
      type: 'character',
      id: 'c42',
    });
    expect(parseInternalVndbLink('/s61')).toEqual({
      type: 'staff',
      id: 's61',
    });
    expect(parseInternalVndbLink('https://www.vndb.org/V11?tab=1')).toEqual({
      type: 'vn',
      id: 'v11',
    });
    expect(parseInternalVndbLink('https://example.com/v2016')).toBeNull();
  });

  it('hides spoiler text until tapped and resets reveal when text changes', async () => {
    await render(
      <VndbText text="Before [spoiler]Hidden [b]truth[/b][/spoiler] after" />
    );

    expect(screen.queryByText(/Hidden truth/)).not.toBeOnTheScreen();
    const spoilerChip = screen.getByText(/Spoiler — tap to reveal/i);
    expect(spoilerChip).toBeOnTheScreen();

    await fireEvent.press(spoilerChip);
    expect(screen.getByText(/Hidden truth/)).toBeOnTheScreen();

    // Changing text resets revealed state
    await screen.rerender(
      <VndbText text="New [spoiler]Another secret[/spoiler]" />
    );
    expect(screen.queryByText(/Another secret/)).not.toBeOnTheScreen();
    expect(screen.getByText(/Spoiler — tap to reveal/i)).toBeOnTheScreen();
  });

  it('routes internal VNDB links to onNavigateVndbLink and normalizes protocol-relative URLs', async () => {
    const onNavigate = jest.fn();
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(undefined as never);

    await render(
      <VndbText
        text="See [url=/v2002]Steins;Gate[/url], [url=/s61]Kana Hanazawa[/url], and [url=//example.com/docs]Docs[/url]"
        onNavigateVndbLink={onNavigate}
      />
    );

    await fireEvent.press(screen.getByText('Steins;Gate'));
    expect(onNavigate).toHaveBeenCalledWith({ type: 'vn', id: 'v2002' });

    await fireEvent.press(screen.getByText('Kana Hanazawa'));
    expect(onNavigate).toHaveBeenCalledWith({ type: 'staff', id: 's61' });

    await fireEvent.press(screen.getByText('Docs'));
    expect(openUrlSpy).toHaveBeenCalledWith('https://example.com/docs');

    openUrlSpy.mockRestore();
  });
});
