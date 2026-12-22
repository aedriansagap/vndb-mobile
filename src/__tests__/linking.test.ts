import {
  navigationLinking,
  parseVndbDeepLinkPath,
} from '../navigation/linking';

describe('VNDB deep-link parser & navigation config', () => {
  it('parses bare, scheme, and vndb.org VN paths', () => {
    expect(parseVndbDeepLinkPath('v2002')).toEqual({
      screen: 'Details',
      params: { vnId: 'v2002' },
    });
    expect(parseVndbDeepLinkPath('/v2002?tab=1')).toEqual({
      screen: 'Details',
      params: { vnId: 'v2002' },
    });
    expect(parseVndbDeepLinkPath('vndbmobile://v17')).toEqual({
      screen: 'Details',
      params: { vnId: 'v17' },
    });
    expect(parseVndbDeepLinkPath('https://vndb.org/V11/chars#main')).toEqual({
      screen: 'Details',
      params: { vnId: 'v11' },
    });
  });

  it('parses character and staff paths across vndb.org and www.vndb.org', () => {
    expect(parseVndbDeepLinkPath('https://vndb.org/c42')).toEqual({
      screen: 'CharacterDetails',
      params: { characterId: 'c42' },
    });
    expect(parseVndbDeepLinkPath('https://www.vndb.org/s61')).toEqual({
      screen: 'StaffDetails',
      params: { staffId: 's61' },
    });
    expect(parseVndbDeepLinkPath('vndbmobile://s999?ref=share')).toEqual({
      screen: 'StaffDetails',
      params: { staffId: 's999' },
    });
  });

  it('returns null for unsupported or invalid paths', () => {
    expect(parseVndbDeepLinkPath('')).toBeNull();
    expect(parseVndbDeepLinkPath('https://vndb.org/')).toBeNull();
    expect(parseVndbDeepLinkPath('/p123')).toBeNull();
    expect(parseVndbDeepLinkPath('/search')).toBeNull();
    expect(parseVndbDeepLinkPath('vabc')).toBeNull();
  });

  it('stacks Main underneath deep-linked detail screens in getStateFromPath', () => {
    const state = navigationLinking.getStateFromPath?.(
      '/s61',
      navigationLinking.config
    );
    expect(state).toEqual({
      routes: [
        { name: 'Main' },
        { name: 'StaffDetails', params: { staffId: 's61' } },
      ],
    });
  });
});
