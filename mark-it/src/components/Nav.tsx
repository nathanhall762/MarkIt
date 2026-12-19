import LNavButton from './LNavButton';
import CenterNavButton from './CenterNavButton';
import RNavButton from './RNavButton';

export default function Nav(): React.ReactElement {
  return (
    <nav
      id="Nav"
      className="grid grid-cols-3 items-center gap-2 px-4 shrink-0 z-40 w-full h-16 bg-surface/95 backdrop-blur-md border-t border-border"
    >
      <div className="flex justify-start">
        <LNavButton />
      </div>

      <div className="flex justify-center">
        <CenterNavButton />
      </div>

      <div className="flex justify-end">
        <RNavButton />
      </div>
    </nav>
  );
}
