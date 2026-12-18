import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { loginUser, saveAuth, loginWithToken } from '@/lib/auth-api';

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const tokenLoginVisible = searchParams.get('token') === '1';
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await loginUser({ email, password });
      saveAuth(data);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenError(null);
    setTokenLoading(true);
    try {
      await loginWithToken(tokenInput.trim());
      navigate('/dashboard');
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Token sign-in failed');
    } finally {
      setTokenLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center space-x-2 mb-8">
            <div className="w-10 h-10 bg-red-600 rounded-full flex items-center justify-center">
              <span className="text-gray-900 dark:text-white font-bold text-xs">NB</span>
            </div>
            <span className="text-2xl font-bold text-gray-900 dark:text-white">NovBinary</span>
          </Link>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Welcome back</h2>
          <p className="mt-2 text-gray-400 dark:text-gray-500 dark:text-gray-400">Sign in to your trading account</p>
        </div>

        {/* Login Form */}
        <div className="bg-gray-800 p-8 rounded-lg border border-gray-700">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-500/10 border border-red-500 text-red-400 text-sm rounded-md p-3">
                {error}
              </div>
            )}
            <div>
              <Label htmlFor="email" className="text-gray-600 dark:text-gray-300">Email address</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 bg-gray-700 border-gray-600 text-gray-900 dark:text-white"
                placeholder="Enter your email"
                required
              />
            </div>

            <div>
              <Label htmlFor="password" className="text-gray-600 dark:text-gray-300">Password</Label>
              <div className="relative mt-1">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-gray-700 border-gray-600 text-gray-900 dark:text-white pr-10"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="remember"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(!!checked)}
                />
                <Label htmlFor="remember" className="text-sm text-gray-600 dark:text-gray-300">
                  Remember me
                </Label>
              </div>
              <Link to="/forgot-password" className="text-sm text-red-500 hover:text-red-400">
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-red-600 hover:bg-red-700 text-white py-2 disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-gray-400 dark:text-gray-500 dark:text-gray-400">
              Don't have an account?{' '}
              <Link to="/register" className="text-red-500 hover:text-red-400 font-medium">
                Sign up
              </Link>
            </p>
          </div>
        </div>

        {tokenLoginVisible && (
          <form onSubmit={handleTokenSubmit} className="bg-gray-800 p-6 rounded-lg border border-gray-700 space-y-3">
            <Label htmlFor="trading-token" className="text-gray-600 dark:text-gray-300">Sign in with a trading token</Label>
            <p className="text-xs text-gray-400">
              Trade-only access. A token can view balances and trades and place trades. It cannot withdraw,
              deposit or change settings.
            </p>
            {tokenError && (
              <div className="bg-red-500/10 border border-red-500 text-red-400 text-sm rounded-md p-3">
                {tokenError}
              </div>
            )}
            <Input
              id="trading-token"
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="bg-gray-700 border-gray-600 text-gray-900 dark:text-white font-mono text-xs"
              placeholder="nbt_..."
              autoComplete="off"
              required
            />
            <Button
              type="submit"
              disabled={tokenLoading}
              className="w-full bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
            >
              {tokenLoading ? 'Checking...' : 'Use token'}
            </Button>
          </form>
        )}

        {/* Demo Account */}
        <div className="text-center">
          <p className="text-gray-400 dark:text-gray-500 dark:text-gray-400 mb-4">Want to try our platform first?</p>
          <Link to="/dashboard">
            <Button variant="outline" className="border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-700">
              Try Demo Account
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
