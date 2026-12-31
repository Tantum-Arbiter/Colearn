import React from 'react';
import { render } from '@testing-library/react-native';
import { DocumentTitle } from '@/components/ui/document-title';
import { DocumentTitle as WebDocumentTitle } from '@/components/ui/document-title.web';

jest.mock('expo-router/head', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: ({ children }: { children: React.ReactNode }) => <View testID="document-head">{children}</View> };
});

describe('DocumentTitle', () => {
  it('names the web page after the brand', () => {
    const view = render(<WebDocumentTitle />);

    const [title] = view.UNSAFE_root.findAll((node) => (node.type as unknown) === 'title');
    const [head] = view.UNSAFE_root.findAll((node) => node.props.testID === 'document-head');
    expect(title.props.children).toBe('Early Roots');
    expect(head.findAll((node) => (node.type as unknown) === 'title')).toEqual([title]);
  });

  it('draws nothing in the app, which has no page to name', () => {
    expect(render(<DocumentTitle />).toJSON()).toBeNull();
  });
});
