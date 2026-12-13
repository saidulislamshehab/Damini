import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';

export function Navbar() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <Zap className="h-5 w-5 text-emerald-600" />
          <span>Damini XAI</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          <Link to="/" className="hover:text-slate-900">
            Analyze
          </Link>
          <Link to="/about" className="hover:text-slate-900">
            How It Works
          </Link>
        </nav>
      </div>
    </header>
  );
}
