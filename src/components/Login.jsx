import React, { useState } from 'react';
import { LogIn, UserPlus, User, Lock, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const name = username.trim();
    if (!name || !password) {
      setError('请填写用户名和密码');
      return;
    }
    if (name.length < 2) {
      setError('用户名至少 2 个字符');
      return;
    }
    if (password.length < 6) {
      setError('密码至少 6 位');
      return;
    }
    if (isRegister) {
      if (password !== confirmPassword) {
        setError('两次输入的密码不一致');
        return;
      }
    }
    setBusy(true);
    try {
      const fn = isRegister ? register : login;
      await fn(name, password, rememberMe);
      if (isRegister) {
        setSuccess('注册成功，已自动登录');
        setConfirmPassword('');
        setIsRegister(false);
      }
    } catch (err) {
      setError(err.message || '操作失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg border border-gray-100 p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1 text-center">
          Focus On Me
        </h1>
        <p className="text-gray-500 text-sm text-center mb-6">
          登录后数据将安全保存在你的账户下
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              用户名
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="2 个字符以上"
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 text-gray-800"
                autoComplete="username"
                disabled={busy}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              密码
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位"
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 text-gray-800"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                disabled={busy}
              />
            </div>
          </div>

          {isRegister && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                确认密码
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="再次输入密码"
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 text-gray-800"
                  autoComplete="new-password"
                  disabled={busy}
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            记住密码（下次自动登录）
          </label>

          {error && (
            <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-100">
              <div className="font-medium mb-0.5">错误</div>
              <pre className="whitespace-pre-wrap break-words text-xs mt-1 text-red-700 opacity-90 font-sans">
                {error}
              </pre>
              {(!error.includes('原因：') && !error.includes('Response') && error.trim() === '注册失败') && (
                <p className="text-xs text-amber-700 mt-2">
                  未收到具体原因。请按 F12 打开开发者工具 → Network → 找到 register 请求 → 查看 Response 或 Console 中的报错。
                </p>
              )}
            </div>
          )}
          {success && (
            <div className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gray-900 hover:bg-black text-white font-medium disabled:opacity-50 transition-colors"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isRegister ? (
              <>
                <UserPlus size={18} /> 注册
              </>
            ) : (
              <>
                <LogIn size={18} /> 登录
              </>
            )}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-gray-500">
          忘记密码？请联系管理员重置
        </p>

        <button
          type="button"
          onClick={() => { setIsRegister(!isRegister); setError(''); setSuccess(''); setConfirmPassword(''); }}
          className="w-full mt-2 text-sm text-gray-500 hover:text-blue-600"
        >
          {isRegister ? '已有账号？去登录' : '没有账号？去注册'}
        </button>
      </div>
    </div>
  );
}
