import { ALL_STORIES } from '@/data/stories';
import { PERFORMANCE_SCENARIOS } from '@/constants/performance-scenarios';

const steps = Object.entries(PERFORMANCE_SCENARIOS).flatMap(([name, scenario]) => scenario.steps.map((step) => ({ name, ...step })));

describe('performance scenarios', () => {
  it('ends a round of the tour where it began, so every round measures the same thing', () => {
    const places = PERFORMANCE_SCENARIOS['app-tour'].steps.map((step) => step.command);

    expect(places[0]).toBe('open');
    expect(places.indexOf('come-back')).toBeGreaterThan(places.indexOf('depart'));
    expect(places[places.length - 1]).toBe('reader-close');
  });

  it('reads only books that ship inside the app, because a test build has no gateway to fetch from', () => {
    const books = steps.filter((step) => step.command === 'read').map((step) => step.argument);

    expect(books.length).toBeGreaterThan(0);
    books.forEach((id) => expect(ALL_STORIES.some((story) => story.id === id)).toBe(true));
  });

  it('closes the book before its last page, so no run counts as finishing a story', () => {
    const book = ALL_STORIES.find((story) => story.id === 'snuggle-little-wombat');
    const turns = PERFORMANCE_SCENARIOS['reader-loop'].steps.filter((step) => step.command === 'reader-next').length;

    expect(turns).toBeLessThan((book?.pages?.length ?? 0) - 1);
  });

  it('picks an instrument before the first turn, because a book with a song hides its pages until one is picked', () => {
    const commands = PERFORMANCE_SCENARIOS['reader-loop'].steps.map((step) => step.command);

    expect(commands.slice(0, 3)).toEqual(['read', 'reader-begin', 'reader-next']);
  });

  it('gives every step time to happen', () => {
    steps.forEach((step) => expect(step.waitMs).toBeGreaterThanOrEqual(1000));
  });
});
