import type { ReactNode } from 'react';

interface InputDrawerProps {
  children: ReactNode;
}

const InputDrawer: React.FC<InputDrawerProps> = ({ children }) => {
  return (
    <div
      id="InputDrawer"
      className="mt-auto w-full shrink-0 flex flex-col rounded-t-3xl border-t border-border bg-action-primary pb-4 text-center text-on-action-primary shadow-2xl"
    >
      {children}
    </div>
  );
};

export default InputDrawer;
