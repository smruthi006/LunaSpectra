import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { ScientificGlossary } from '../explorer/ScientificGlossary';

export function HelpDialog() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Help
      </Button>
      {open && (
        <Modal titleId="help-heading" onClose={() => setOpen(false)}>
          <header className="modal-header">
            <h2 id="help-heading" data-dialog-focus tabIndex={-1}>
              LunaSpectra Help
            </h2>
            <Button variant="ghost" onClick={() => setOpen(false)} aria-label="Close help">
              Close
            </Button>
          </header>
          <div className="modal-body space-y-5">
            <Button
              onClick={() => {
                setOpen(false);
                void navigate('/explorer?tour=1');
              }}
            >
              Start guided tour
            </Button>
            <section>
              <h3 className="font-semibold">Explorer controls</h3>
              <p className="mt-2 text-sm text-lunar-muted">
                Drag to rotate the globe, scroll or pinch to zoom, and click a covered location to
                sample it. Use Coordinates &amp; camera for precise entry, or choose a verified
                example. Switch to 2D Map for a flat view.
              </p>
            </section>
            <section>
              <h3 className="font-semibold">Data interpretation guide</h3>
              <p className="mt-2 text-sm text-lunar-muted">
                V1 maps provide derived estimates in wt%. V2 provides colour coverage only. Ratios
                compare X-ray signals. Missing measurements are never zero, and clusters or unusual
                patterns do not identify minerals or resources.
              </p>
            </section>
            <ScientificGlossary />
            <section>
              <h3 className="font-semibold">Keyboard shortcuts</h3>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-3 text-sm">
                <dt>Tab / Shift+Tab</dt>
                <dd>Move between controls</dd>
                <dt>Arrow keys / Home / End</dt>
                <dd>Navigate insights tabs and layer groups</dd>
                <dt>Enter / Space</dt>
                <dd>Activate a control or disclosure</dd>
                <dt>Escape</dt>
                <dd>Close a dialog or tour; exit presentation mode</dd>
              </dl>
            </section>
            <div className="flex flex-wrap gap-4 text-lunar-cyan">
              <Link to="/methodology" onClick={() => setOpen(false)}>
                Methodology
              </Link>
              <Link to="/sources" onClick={() => setOpen(false)}>
                Data Sources
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
