export type ExampleLocation = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  layer: string;
  insight: 'overview' | 'composition' | 'analysis';
  run?: string;
  description: string;
  expected: {
    status: string;
    valid: boolean;
    numericValuesAvailable: boolean;
    valueIsNull: boolean;
    availableElements: string[];
    flagged?: boolean;
  };
};

export const EXAMPLE_LOCATIONS: ExampleLocation[] = [
  {
    id: 'five-elements',
    label: 'Five-element coverage example',
    latitude: 29.20853,
    longitude: -60.48671,
    layer: 'ch2_cla_l2_map_al_v1',
    insight: 'composition',
    description: 'Independent V1 estimates for Al, Fe, Mg, Na and Si; source periods differ.',
    expected: {
      status: 'valid',
      valid: true,
      numericValuesAvailable: true,
      valueIsNull: false,
      availableElements: ['Al', 'Fe', 'Mg', 'Na', 'Si'],
    },
  },
  {
    id: 'typical',
    label: 'Non-flagged pattern example',
    latitude: 61.29816143875001,
    longitude: 5.109089575000013,
    layer: 'ch2_cla_l2_map_al_v1',
    insight: 'analysis',
    run: 'tier-a-34d4bcf53ee2074c4c8f',
    description: "Near the middle of this run's anomaly ranking; not a geological classification.",
    expected: {
      status: 'valid',
      valid: true,
      numericValuesAvailable: true,
      valueIsNull: false,
      availableElements: ['Al', 'Fe', 'Mg', 'Si'],
      flagged: false,
    },
  },
  {
    id: 'unusual',
    label: 'Dataset-relative unusual pattern',
    latitude: -10.070588926249997,
    longitude: -32.16939904899999,
    layer: 'ch2_cla_l2_map_al_v1',
    insight: 'analysis',
    run: 'tier-a-34d4bcf53ee2074c4c8f',
    description: 'Flagged relative to this dataset and threshold; not a resource or discovery.',
    expected: {
      status: 'valid',
      valid: true,
      numericValuesAvailable: true,
      valueIsNull: false,
      availableElements: ['Al', 'Fe', 'Mg', 'Si'],
      flagged: true,
    },
  },
  {
    id: 'visual',
    label: 'Visual coverage without numeric value',
    latitude: 29.20853,
    longitude: -60.48671,
    layer: 'ch2_cla_l2_map_al_v2',
    insight: 'overview',
    description: 'Official V2 colour is available; an exact abundance percentage is not supplied.',
    expected: {
      status: 'display_only_rgba',
      valid: true,
      numericValuesAvailable: false,
      valueIsNull: true,
      availableElements: ['Al', 'Fe', 'Mg', 'Na', 'Si'],
    },
  },
  {
    id: 'nodata',
    label: 'No-data example',
    latitude: 20,
    longitude: 20,
    layer: 'ch2_cla_l2_map_al_v1',
    insight: 'overview',
    description: 'No valid active-layer measurement; missing data does not mean zero.',
    expected: {
      status: 'nodata',
      valid: false,
      numericValuesAvailable: true,
      valueIsNull: true,
      availableElements: [],
    },
  },
];

export function exampleExplorerUrl(example: ExampleLocation): string {
  const params = new URLSearchParams({
    view: '3d',
    layer: example.layer,
    lat: String(example.latitude),
    lon: String(example.longitude),
    insight: example.insight,
    visual: 'data',
    grid: '1',
    preset: 'custom',
  });
  return `/explorer?${params.toString()}`;
}
