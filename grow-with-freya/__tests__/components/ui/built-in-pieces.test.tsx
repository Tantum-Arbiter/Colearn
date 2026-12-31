import React, { useEffect } from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { BuiltInPieces, Piece } from '@/components/ui/built-in-pieces';
import { PageBuildContext } from '@/contexts/page-build-context';

const parentRenders = jest.fn();
const mounts = jest.fn();

function Named({ name }: { name: string }) {
  useEffect(() => { mounts(name); }, [name]);
  return <Text>{name}</Text>;
}

function Page({ count = 2 }: { count?: number }) {
  parentRenders();
  return (
    <BuiltInPieces count={count}>
      <Named name="shell" />
      <Piece at={2}><Named name="second" /></Piece>
      <Piece at={1}><Named name="first" /></Piece>
      {count > 2 ? <Piece at={3}><Named name="third" /></Piece> : null}
    </BuiltInPieces>
  );
}

function tree(gradual: boolean, onWhole: (whole: boolean) => void, count?: number) {
  return (
    <PageBuildContext.Provider value={{ gradual, onWhole }}>
      <Page count={count} />
    </PageBuildContext.Provider>
  );
}

function up(view: ReturnType<typeof render>): string[] {
  return view.UNSAFE_queryAllByType(Text).map((node) => String(node.props.children));
}

function nextFrame() {
  act(() => { jest.advanceTimersByTime(17); });
}

describe('BuiltInPieces', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('puts up the shell, then one piece a frame by number, each in its own place on the page', () => {
    const view = render(tree(true, jest.fn()));
    expect(up(view)).toEqual(['shell']);

    nextFrame();
    expect(up(view)).toEqual(['shell', 'first']);
    nextFrame();
    expect(up(view)).toEqual(['shell', 'second', 'first']);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('says it is whole once, when the last piece is up, and takes it back when it is gone', () => {
    const onWhole = jest.fn();
    const view = render(tree(true, onWhole));
    nextFrame();
    expect(onWhole).not.toHaveBeenCalled();

    nextFrame();
    expect(onWhole.mock.calls).toEqual([[true]]);
    view.unmount();
    expect(onWhole.mock.calls).toEqual([[true], [false]]);
  });

  it('never calls itself whole if it is gone before it was', () => {
    const onWhole = jest.fn();
    const view = render(tree(true, onWhole));
    nextFrame();
    view.unmount();

    expect(onWhole).not.toHaveBeenCalledWith(true);
  });

  it('is whole on its first draw with nothing around it to hide the building', () => {
    const view = render(<Page />);

    expect(up(view)).toEqual(['shell', 'second', 'first']);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('puts the rest up at once when told to hurry', () => {
    const onWhole = jest.fn();
    const view = render(tree(true, onWhole));
    view.rerender(tree(false, onWhole));

    expect(up(view)).toEqual(['shell', 'second', 'first']);
    expect(onWhole.mock.calls).toEqual([[true]]);
  });

  it('shows a piece added later straight away, once the page has been whole', () => {
    const onWhole = jest.fn();
    const view = render(tree(true, onWhole));
    nextFrame();
    nextFrame();

    view.rerender(tree(true, onWhole, 3));

    expect(up(view)).toEqual(['shell', 'second', 'first', 'third']);
    expect(onWhole.mock.calls).toEqual([[true]]);
  });

  it('builds each piece once, without drawing the page again for every one', () => {
    render(tree(true, jest.fn()));
    nextFrame();
    nextFrame();

    expect(parentRenders).toHaveBeenCalledTimes(1);
    expect(mounts.mock.calls.map(([name]) => name)).toEqual(['shell', 'first', 'second']);
  });
});
