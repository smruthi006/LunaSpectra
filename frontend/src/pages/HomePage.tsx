import { Link } from 'react-router-dom';
import { Activity, ArrowRight, BarChart3, BookOpen, Compass, FileText, Layers } from 'lucide-react';
import { useDatasetSummaryQuery } from '../api/queries';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { ScientificDetails } from '../components/common/ScientificDetails';
import { EXAMPLE_LOCATIONS, exampleExplorerUrl } from '../data/exampleLocations';

const capabilities = [
  {
    title: 'Explore the Moon',
    text: 'Interactive 3D and 2D views of validated PRADAN coverage.',
    icon: Compass,
    to: '/explorer',
    action: 'Open Explorer',
  },
  {
    title: 'Inspect Elemental Data',
    text: 'Al, Fe, Mg, Na and Si V1 estimates with clear units and caveats.',
    icon: Layers,
    to: '/explorer',
    action: 'Inspect layers',
  },
  {
    title: 'Explore Patterns',
    text: 'Dataset-relative clusters and anomaly rankings with cautious interpretation.',
    icon: BarChart3,
    to: '/dashboard',
    action: 'View analysis',
  },
  {
    title: 'Generate Reports',
    text: 'Professional location reports with provenance, evidence and checksums.',
    icon: FileText,
    to: '/explorer',
    action: 'Create a report',
  },
];

export function HomePage() {
  const summary = useDatasetSummaryQuery();
  const doi = summary.data?.doi ?? '10.17632/6mmd96j5bg.1';
  return (
    <div className="space-y-8">
      <section className="home-hero overflow-hidden rounded-xl border border-lunar-border bg-lunar-surface">
        <div className="grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-[1.15fr_.85fr] lg:p-10">
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge tone="emerald">Genuine Chandrayaan-2 mission data</Badge>
              <Badge tone="cyan">ISRO / ISSDC PRADAN</Badge>
            </div>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-lunar-text sm:text-5xl">
                LunaSpectra
              </h1>
              <p className="mt-2 text-sm font-medium uppercase tracking-[.22em] text-lunar-cyan">
                Explore Chandrayaan-2 elemental data on an interactive Moon.
              </p>
            </div>
            <p className="max-w-2xl text-base leading-relaxed text-lunar-muted">
              Select a lunar location, inspect validated elemental estimates, explore
              dataset-relative patterns and generate a transparent scientific report.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/explorer">
                <Button size="md">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Explore the Moon
                </Button>
              </Link>
              <Link to="/dashboard">
                <Button size="md" variant="secondary">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                  View Dashboard
                </Button>
              </Link>
              <Link to="/methodology">
                <Button size="md" variant="ghost">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  How it works
                </Button>
              </Link>
            </div>
            <p className="text-xs text-lunar-subtle">
              Mendeley CLASS observations and PRADAN map products are kept separate. DOI: {doi}
            </p>
          </div>
          <div className="home-moon-preview" role="img" aria-label="Lunar surface visual preview" />
        </div>
      </section>

      <section aria-labelledby="capabilities-heading" className="space-y-4">
        <div>
          <h2 id="capabilities-heading" className="text-xl font-semibold">
            A focused scientific workspace
          </h2>
          <p className="mt-1 text-sm text-lunar-muted">
            Start with the question you have, then open deeper evidence when you need it.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map(({ title, text, icon: Icon, to, action }) => (
            <Card key={title} className="flex flex-col gap-3">
              <Icon className="h-5 w-5 text-lunar-cyan" aria-hidden="true" />
              <h3 className="font-semibold">{title}</h3>
              <p className="flex-1 text-sm leading-relaxed text-lunar-muted">{text}</p>
              <Link
                to={to}
                className="inline-flex items-center gap-1 text-xs text-lunar-cyan hover:underline"
              >
                {action}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="steps-heading" className="space-y-4">
        <div>
          <h2 id="steps-heading" className="text-xl font-semibold">
            From location to understanding
          </h2>
          <p className="mt-1 text-sm text-lunar-muted">
            Three steps keep the exploration transparent.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            [
              '01',
              'Choose a validated layer',
              'Start with a numeric V1 estimate, a visual V2 product or an X-ray ratio.',
            ],
            [
              '02',
              'Select a lunar coordinate',
              'Click a covered track, enter coordinates or try a verified example.',
            ],
            [
              '03',
              'Understand and export the result',
              'Read the simple explanation, inspect scientific details and generate a report.',
            ],
          ].map(([number, title, text]) => (
            <Card key={number} className="space-y-2">
              <p className="font-mono text-sm text-lunar-cyan">{number}</p>
              <h3 className="font-semibold">{title}</h3>
              <p className="text-sm leading-relaxed text-lunar-muted">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="stats-heading"
        className="rounded-xl border border-lunar-border bg-lunar-panel/40 p-4 sm:p-5"
      >
        <h2 id="stats-heading" className="sr-only">
          Validated product statistics
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ['12', 'PRADAN products'],
            ['5', 'numeric elements'],
            ['2', 'ratio products'],
            ['3D + 2D', 'exploration'],
            ['PDF', 'professional reports'],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="font-mono text-xl font-semibold text-lunar-text">{value}</p>
              <p className="text-xs text-lunar-muted">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="examples-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="examples-heading" className="text-xl font-semibold">
              Try a verified example
            </h2>
            <p className="mt-1 text-sm text-lunar-muted">
              Each preset was checked against the local backend and describes behavior without
              claiming geology.
            </p>
          </div>
          <Link to={exampleExplorerUrl(EXAMPLE_LOCATIONS[0]!)}>
            <Button size="sm" variant="secondary">
              Open five-element example
            </Button>
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {EXAMPLE_LOCATIONS.map((example) => (
            <Link
              key={example.id}
              to={exampleExplorerUrl(example)}
              className="rounded-lg border border-lunar-border bg-lunar-surface p-4 transition hover:border-lunar-accent"
            >
              <p className="text-sm font-semibold">{example.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-lunar-muted">{example.description}</p>
              <p className="mt-3 font-mono text-[11px] text-lunar-cyan">
                {example.latitude.toFixed(3)}°, {example.longitude.toFixed(3)}° ·{' '}
                {example.layer.endsWith('v2') ? 'V2 visual' : 'V1 numeric'}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <ScientificDetails title="Scientific scope and data provenance">
        <div className="grid gap-6 text-sm leading-relaxed text-lunar-muted lg:grid-cols-2">
          <div className="space-y-3">
            <p>
              <strong className="text-lunar-text">Mendeley CLASS observations:</strong> two genuine
              spectral observation dates with source/background spectra, XSM context, line fluxes
              and verified abundance records. They are non-geolocated and are not displayed as map
              points.
            </p>
            <p>
              <strong className="text-lunar-text">PRADAN products:</strong> five numeric V1
              elemental maps, five visual-only V2 products and two numeric ratio maps. Transparent
              regions indicate no measurement, not zero.
            </p>
          </div>
          <div className="space-y-3">
            <p>
              <strong className="text-lunar-text">Processing trail:</strong> ISRO/ISSDC PRADAN
              product → verified LunaSpectra catalogue → native raster sampling → optional
              dataset-relative analysis → attributed visualization/report.
            </p>
            <p>
              <strong className="text-lunar-text">Scientific limits:</strong> values are derived
              orbital estimates, no per-pixel uncertainty is supplied, and clusters or anomalies do
              not establish minerals, resources or geological units.
            </p>
          </div>
        </div>
      </ScientificDetails>
    </div>
  );
}
