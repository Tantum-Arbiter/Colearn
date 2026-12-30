import React from 'react';
import { render } from '@testing-library/react-native';
import { SimpleStoryScreen } from '@/components/stories/simple-story-screen';
import { StoryCatalogueScreen } from '@/components/stories/catalogue/story-catalogue-screen';

jest.mock('@/components/stories/catalogue/story-catalogue-screen', () => ({ StoryCatalogueScreen: jest.fn(() => null) }));

describe('SimpleStoryScreen', () => {
  it.each([true, false])('should tell the library whether a book is open over it: %s', (bookOpen) => {
    render(<SimpleStoryScreen onBack={jest.fn()} bookOpen={bookOpen} />);

    expect((StoryCatalogueScreen as jest.Mock).mock.lastCall[0].bookOpen).toBe(bookOpen);
  });
});
