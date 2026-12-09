import { describe, expect, it } from 'vitest';
import { EXAMPLE_LOCATIONS, exampleExplorerUrl } from '../data/exampleLocations';

describe('final product example locations', () => {
  it('contains five deterministic, backend-verified behavior examples', () => {
    expect(EXAMPLE_LOCATIONS).toHaveLength(5);
    expect(EXAMPLE_LOCATIONS.map((example) => example.label)).toEqual([
      'Five-element coverage example',
      'Non-flagged pattern example',
      'Dataset-relative unusual pattern',
      'Visual coverage without numeric value',
      'No-data example',
    ]);
    expect(EXAMPLE_LOCATIONS[0]?.expected.availableElements).toEqual([
      'Al',
      'Fe',
      'Mg',
      'Na',
      'Si',
    ]);
    expect(EXAMPLE_LOCATIONS[1]?.expected.flagged).toBe(false);
    expect(EXAMPLE_LOCATIONS[2]?.expected.flagged).toBe(true);
    expect(EXAMPLE_LOCATIONS[3]?.expected).toMatchObject({
      status: 'display_only_rgba',
      numericValuesAvailable: false,
      valueIsNull: true,
    });
    expect(EXAMPLE_LOCATIONS[4]?.expected).toMatchObject({
      status: 'nodata',
      valid: false,
      valueIsNull: true,
    });
  });

  it('serializes examples into shareable explorer state without internal payloads', () => {
    const url = exampleExplorerUrl(EXAMPLE_LOCATIONS[0]!);
    expect(url).toContain('/explorer?');
    expect(url).toContain('layer=ch2_cla_l2_map_al_v1');
    expect(url).toContain('insight=composition');
    expect(url).not.toContain('data_origin');
  });
});
