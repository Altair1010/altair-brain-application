'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      // Trigger DB chặn cứng khi đủ 5 tài khoản (RAISE 'signup closed: max 5 accounts').
      // GoTrue KHÔNG chuyển nguyên văn message của Postgres — trả về 500 chung chung.
      // Ở MVP, lỗi 500 khi đăng ký gần như luôn là do chạm cap 5 tài khoản.
      const capped =
        /max 5 accounts/i.test(error.message) || error.status === 500;
      setError(
        capped
          ? 'Đã đủ 5 tài khoản, không thể đăng ký thêm.'
          : error.message,
      );
      setLoading(false);
      return;
    }
    // Local Supabase auto-confirm → có session ngay; nếu cần xác nhận email thì về /login.
    // Hard navigation để cookie session ghi xong trước khi proxy kiểm tra (tránh race).
    window.location.assign(data.session ? '/' : '/login');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">Đăng ký</h1>
        <Input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
        <Input
          type="password"
          placeholder="Mật khẩu"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          autoComplete="new-password"
        />
        {error && (
          <p role="alert" className="text-sm text-red-500">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Đang tạo tài khoản…' : 'Đăng ký'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Đã có tài khoản?{' '}
          <Link href="/login" className="underline">
            Đăng nhập
          </Link>
        </p>
      </form>
    </div>
  );
}
