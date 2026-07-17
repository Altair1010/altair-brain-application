'use client';

import { useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  useSetting,
  useUpdateSetting,
  useSetApiKey,
  useClearApiKey,
  useLogout,
} from '@/lib/hooks/useSetting';
import {
  useExports,
  useExportUser,
  useImportUser,
  useResetUser,
} from '@/lib/hooks/useBackup';
import { AI_MODES_ALLOWED_MVP, THEMES } from '@/lib/constants';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';

// F14 — trang Cài đặt. Áp dụng theme ngay lên DOM: html.classList.toggle('dark').
export default function SettingsPage() {
  const router = useRouter();
  const { data, isPending, isError, refetch } = useSetting();

  const updateSetting = useUpdateSetting();
  const setApiKey = useSetApiKey();
  const clearApiKey = useClearApiKey();
  const logout = useLogout();

  const exports = useExports();
  const exportUser = useExportUser();
  const importUser = useImportUser();
  const resetUser = useResetUser();

  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [confirmName, setConfirmName] = useState('');

  function applyTheme(theme: string) {
    document.documentElement.classList.toggle('dark', theme === 'DARK');
  }

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    importUser.mutate(formData);
    e.target.value = '';
  }

  function handleReset() {
    if (!data || confirmName !== data.email) return;
    resetUser.mutate(
      { confirmName },
      {
        onSuccess: (res) => {
          if (res.ok) router.push('/');
        },
      },
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-border p-4">
        <h1 className="font-heading text-xl font-semibold">Cài đặt</h1>
      </div>

      {isPending ? (
        <LoadingState rows={8} />
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : (
        <div className="flex flex-1 flex-col gap-8 overflow-y-auto p-6">
          {/* Section 1: Tài khoản */}
          <section className="flex flex-col gap-3">
            <h2 className="font-heading text-lg font-semibold">Tài khoản</h2>
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-sm text-muted-foreground">Email</span>
                <span className="text-sm">{data.email}</span>
              </div>
              <Button
                variant="outline"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
              >
                Đăng xuất
              </Button>
            </div>
          </section>

          <hr className="border-border" />

          {/* Section 2: AI */}
          <section className="flex flex-col gap-4">
            <h2 className="font-heading text-lg font-semibold">AI</h2>

            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">Chế độ AI</span>
              <div className="flex gap-2">
                {AI_MODES_ALLOWED_MVP.map((mode) => (
                  <Button
                    key={mode}
                    variant={data.aiMode === mode ? 'default' : 'outline'}
                    size="sm"
                    aria-pressed={data.aiMode === mode}
                    onClick={() => updateSetting.mutate({ aiMode: mode })}
                  >
                    {mode === 'OFF' ? 'Tắt' : 'Theo yêu cầu'}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="aiModel" className="text-sm text-muted-foreground">
                Model AI
              </label>
              <Input
                id="aiModel"
                defaultValue={data.aiModel}
                placeholder="claude-..."
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value !== data.aiModel) {
                    updateSetting.mutate({ aiModel: value });
                  }
                }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">API key</span>
              {data.hasApiKey ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-primary">Đã cấu hình ✓</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => clearApiKey.mutate()}
                    disabled={clearApiKey.isPending}
                  >
                    Xoá key
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Input
                    type="password"
                    value={apiKeyDraft}
                    placeholder="sk-ant-..."
                    autoComplete="off"
                    className="max-w-xs"
                    onChange={(e) => setApiKeyDraft(e.target.value)}
                  />
                  <Button
                    size="sm"
                    disabled={!apiKeyDraft || setApiKey.isPending}
                    onClick={() =>
                      setApiKey.mutate(apiKeyDraft, {
                        onSuccess: () => setApiKeyDraft(''),
                      })
                    }
                  >
                    Lưu
                  </Button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="aiDailyCap"
                className="text-sm text-muted-foreground"
              >
                Giới hạn AI mỗi ngày
              </label>
              <Input
                id="aiDailyCap"
                type="number"
                min={0}
                defaultValue={data.aiDailyCap}
                className="max-w-xs"
                onBlur={(e) => {
                  const value = Number(e.target.value);
                  if (
                    Number.isFinite(value) &&
                    value >= 0 &&
                    value !== data.aiDailyCap
                  ) {
                    updateSetting.mutate({ aiDailyCap: value });
                  }
                }}
              />
            </div>
          </section>

          <hr className="border-border" />

          {/* Section 3: Giao diện */}
          <section className="flex flex-col gap-4">
            <h2 className="font-heading text-lg font-semibold">Giao diện</h2>

            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">Chủ đề</span>
              <div className="flex gap-2">
                {THEMES.map((theme) => (
                  <Button
                    key={theme}
                    variant={data.theme === theme ? 'default' : 'outline'}
                    size="sm"
                    aria-pressed={data.theme === theme}
                    onClick={() => {
                      applyTheme(theme);
                      updateSetting.mutate({ theme });
                    }}
                  >
                    {theme === 'DARK' ? 'Tối' : 'Sáng'}
                  </Button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2">
              <Checkbox
                checked={data.showResurface}
                onCheckedChange={(checked) =>
                  updateSetting.mutate({ showResurface: checked === true })
                }
                aria-label="Nhắc lại"
              />
              <span className="text-sm">Nhắc lại</span>
            </label>
          </section>

          <hr className="border-border" />

          {/* Section 4: Dữ liệu */}
          <section className="flex flex-col gap-4">
            <h2 className="font-heading text-lg font-semibold">Dữ liệu</h2>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                disabled={exportUser.isPending}
                onClick={() =>
                  exportUser.mutate(undefined, {
                    onSuccess: (res) => {
                      toast.success(`Đã xuất: ${res.filePath}`);
                    },
                  })
                }
              >
                Xuất dữ liệu
              </Button>

              <label className="inline-flex">
                <span className="sr-only">Nhập dữ liệu</span>
                <input
                  type="file"
                  accept=".zip"
                  onChange={handleImportFile}
                  disabled={importUser.isPending}
                  className="text-sm text-muted-foreground file:mr-2 file:rounded-lg file:border file:border-border file:bg-background file:px-2.5 file:py-1 file:text-sm file:font-medium hover:file:bg-muted"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">
                Bản sao lưu local
              </span>
              {exports.data && exports.data.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {exports.data.map((e) => (
                    <li
                      key={e.fileName}
                      className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <span className="font-mono">{e.fileName}</span>
                      <span className="text-muted-foreground">{e.size}B</span>
                      <span className="text-muted-foreground">
                        {e.createdAt}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-sm text-muted-foreground">
                  Chưa có bản sao lưu nào.
                </span>
              )}
            </div>
          </section>

          <hr className="border-border" />

          {/* Section 5: Reset toàn bộ dữ liệu */}
          <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 p-4">
            <h2 className="font-heading text-lg font-semibold text-destructive">
              Reset toàn bộ dữ liệu
            </h2>
            <p className="text-sm text-muted-foreground">
              Xoá toàn bộ dữ liệu của tài khoản (tự sao lưu trước khi xoá). Nhập
              email để xác nhận.
            </p>
            <Input
              value={confirmName}
              placeholder="Nhập email xác nhận"
              autoComplete="off"
              className="max-w-xs"
              onChange={(e) => setConfirmName(e.target.value)}
            />
            <Button
              variant="destructive"
              className="w-fit"
              disabled={confirmName !== data.email || resetUser.isPending}
              onClick={handleReset}
            >
              Reset
            </Button>
          </section>
        </div>
      )}
    </div>
  );
}
