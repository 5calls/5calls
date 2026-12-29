import { RetiredIssue, retiredContent, retiredIssuesToPublish } from './retired';

const issue = (id: number, slug: string, deletedAt: string): RetiredIssue => ({
  id,
  slug,
  deletedAt,
  name: `Issue ${id}`,
  reason: 'Why it matters',
  createdAt: '2025-02-01T00:00:00Z'
});

describe('retiredIssuesToPublish', () => {
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps the live issue when a retired one has the same slug', () => {
    const retired = [
      issue(1, 'reused', '2025-03-01T00:00:00Z'),
      issue(2, 'gone', '2025-03-01T00:00:00Z')
    ];
    const ids = retiredIssuesToPublish(retired, [{ slug: 'reused' }]).map((i) => i.id);
    expect(ids).toEqual([2]);
  });

  it('keeps the last retired issue when two share a slug', () => {
    const retired = [
      issue(1, 'same', '2025-03-01T00:00:00Z'),
      issue(2, 'same', '2025-09-01T00:00:00Z')
    ];
    expect(retiredIssuesToPublish(retired, []).map((i) => i.id)).toEqual([2]);
  });
});

describe('retiredContent', () => {
  it('quotes names and leaves out anything callable', () => {
    const content = retiredContent({
      ...issue(7, 'x', '2025-03-01T00:00:00Z'),
      name: 'Stop the "Big" Bill'
    });
    expect(content).toContain('title: "Stop the \\"Big\\" Bill"');
    expect(content).toContain('retired: 2025-03-01T00:00:00Z');
    expect(content).toContain('Why it matters');
    expect(content).not.toContain('script');
    expect(content).toContain('hidden: false');
  });

  it('marks hidden issues so the archives can leave them out', () => {
    const content = retiredContent({
      ...issue(7, 'x', '2025-03-01T00:00:00Z'),
      hidden: true
    });
    expect(content).toContain('hidden: true');
  });
});
