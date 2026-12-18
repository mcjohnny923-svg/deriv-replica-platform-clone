import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, Check, HelpCircle, Menu, RotateCcw, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { getStoredAccounts, getActiveAccountType, setActiveAccountType, refreshAccounts, resetDemoBalance, clearAuth, type AuthAccount } from '@/lib/auth-api';
import TopUpModal from '@/components/TopUpModal';

interface DerivHeaderProps {
  onMenuClick?: () => void;
  balanceRefreshKey?: number;
  onAccountSwitch?: () => void;
}

const DerivHeader = ({ onMenuClick, balanceRefreshKey, onAccountSwitch }: DerivHeaderProps) => {
  const navigate = useNavigate();
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [accounts, setAccounts] = useState<AuthAccount[]>(getStoredAccounts());
  const [activeType, setActiveType] = useState(getActiveAccountType());

  useEffect(() => {
    setAccounts(getStoredAccounts());
    setActiveType(getActiveAccountType());
    refreshAccounts()
      .then((fresh) => setAccounts(fresh))
      .catch(() => {});
  }, [balanceRefreshKey]);

  useEffect(() => {
    const syncLocal = () => {
      setActiveType(getActiveAccountType());
      setAccounts(getStoredAccounts());
    };
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      syncLocal();
      refreshAccounts()
        .then((fresh) => setAccounts(fresh))
        .catch(() => {});
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('auth-changed', syncLocal);
    window.addEventListener('storage', syncLocal);
    const interval = setInterval(refresh, 10000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('auth-changed', syncLocal);
      window.removeEventListener('storage', syncLocal);
      clearInterval(interval);
    };
  }, []);

  const activeAccount = accounts.find((a) => a.type === activeType) ?? accounts[0];
  const displayBalance = activeAccount
    ? Number(activeAccount.balance).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';
  const displayCurrency = activeAccount?.currency ?? 'USD';
  const typeColorClass = activeType === 'real' ? 'text-green-500' : 'text-orange-400';
  const isLoggedIn = accounts.length > 0;

  const handleLogout = () => {
    clearAuth();
    window.location.href = '/login';
  };

  const handleSwitch = (type: 'demo' | 'real') => {
    setActiveAccountType(type);
    setActiveType(type);
    setAccountDropdownOpen(false);
    onAccountSwitch?.();
  };

  const handleResetDemo = async (e: React.MouseEvent, accountId: number) => {
    e.stopPropagation();
    if (!window.confirm('Reset your demo balance to USD 10,000.00?')) return;
    try {
      await resetDemoBalance(accountId);
      const fresh = await refreshAccounts();
      setAccounts(fresh);
      toast.success('Demo balance reset to USD 10,000.00');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reset demo balance');
    }
  };

  return (
    <header className="bg-white dark:bg-[#151717] border-b border-gray-200 dark:border-[#323738] h-14 px-3 flex items-center justify-between">
      {/* Left section - Menu, logo and navigation */}
      <div className="flex items-center space-x-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-[#323738] md:hidden"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <Link to="/" className="flex items-center space-x-2">
          <div className="w-7 h-7 bg-red-500 rounded flex items-center justify-center">
            <span className="text-gray-900 dark:text-white font-bold text-xs">NB</span>
          </div>
          <span className="text-lg font-bold text-gray-900 dark:text-white hidden sm:inline">NOVBINARY</span>
        </Link>

        <nav className="hidden md:flex items-center space-x-1">
          <Button variant="ghost" className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-[#323738]">
            Trade
          </Button>
          <Button variant="ghost" className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-[#323738]">
            Markets
          </Button>
          <Button variant="ghost" className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-[#323738]">
            Trading tools
          </Button>
        </nav>
      </div>

      {/* Right section - Account and controls */}
      <div className="flex items-center space-x-2">
        {/* Help */}
        <Button variant="ghost" size="icon" className="hidden sm:inline-flex text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-[#323738] h-8 w-8">
          <HelpCircle className="h-4 w-4" />
        </Button>

        {/* Account switcher */}
        {!isLoggedIn ? (
          <Link
            to="/login"
            className="flex items-center px-4 py-1.5 bg-red-500 hover:bg-red-600 rounded text-white text-sm font-semibold transition-colors"
          >
            Log in
          </Link>
        ) : (
        <div className="relative">
          <button
            onClick={() => setAccountDropdownOpen(!accountDropdownOpen)}
            className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-gray-100 dark:bg-[#323738] rounded hover:bg-gray-200 dark:hover:bg-[#414647] transition-colors"
          >
            <div className="text-left leading-tight">
              <div className={`text-[10px] font-semibold capitalize ${typeColorClass}`}>{activeType}</div>
              <div className="text-sm font-extrabold text-gray-900 dark:text-white whitespace-nowrap tracking-tight">
                {displayCurrency} {displayBalance}
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500 dark:text-gray-400" />
          </button>

          {accountDropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-64 bg-gray-100 dark:bg-[#323738] border border-gray-300 dark:border-[#414647] rounded-lg shadow-lg z-50 overflow-hidden">
              {(['demo', 'real'] as const).map((type) => {
                const acc = accounts.find((a) => a.type === type);
                const balance = acc
                  ? Number(acc.balance).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })
                  : '0.00';
                const colorClass = type === 'real' ? 'text-green-500' : 'text-orange-400';
                return (
                  <div
                    key={type}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSwitch(type)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSwitch(type)}
                    className="flex items-center justify-between w-full px-4 py-3 hover:bg-gray-200 dark:hover:bg-[#414647] transition-colors cursor-pointer"
                  >
                    <div className="text-left">
                      <div className={`text-sm font-semibold capitalize ${colorClass}`}>{type}</div>
                      <div className="text-xs font-bold text-gray-900 dark:text-white">
                        {acc?.currency ?? 'USD'} {balance}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {type === 'demo' && acc && (
                        <button
                          type="button"
                          onClick={(e) => handleResetDemo(e, acc.id)}
                          title="Reset demo balance to USD 10,000.00"
                          className="p-1.5 rounded hover:bg-gray-300 dark:hover:bg-[#525858] text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:text-white transition-colors"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {activeType === type && <Check className="h-4 w-4 text-red-500" />}
                    </div>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 w-full px-4 py-3 text-sm text-red-500 border-t border-gray-300 dark:border-[#414647] hover:bg-gray-200 dark:hover:bg-[#414647] transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          )}
        </div>
        )}

        {/* Deposit button - opens the Top Up Funds modal */}
        <Button
          onClick={() => (isLoggedIn ? setTopUpOpen(true) : navigate('/login'))}
          className="bg-red-500 hover:bg-red-600 text-white h-9 px-4 rounded-full font-semibold text-sm"
        >
          Deposit
        </Button>
      </div>

      <TopUpModal open={topUpOpen} onOpenChange={setTopUpOpen} />
    </header>
  );
};

export default DerivHeader;
