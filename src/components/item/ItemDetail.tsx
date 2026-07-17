'use client';

import { useRef, useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Editor } from '@/components/editor/Editor';
import { EmptyState } from '@/components/state/EmptyState';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { TypeBadge } from '@/components/item/TypeBadge';
import { TypeSwitcher } from '@/components/item/TypeSwitcher';
import { SpaceSelector } from '@/components/item/SpaceSelector';
import { TagSelector } from '@/components/item/TagSelector';
import type { ITEM_TYPES } from '@/lib/constants';
import { LinkSearch } from '@/components/item/LinkSearch';
import { VersionRow } from '@/components/item/VersionRow';
import {
  useItem,
  useItemLinks,
  useLinksIn,
  useCreateLink,
  useDeleteLink,
  useAutosave,
  useSaveVersion,
  useVersionHistory,
  useRestoreVersion,
} from '@/lib/hooks/useLibrary';
import { useAiMode } from '@/lib/hooks/useAi';
import { AiPanel } from '@/components/ai/AiPanel';

type ItemType = (typeof ITEM_TYPES)[number];

type ItemDetailProps = {
  itemId: string | null;
};

// F2 — 3 tab: Nội dung (Editor + autosave) · Liên kết (thật) · Lịch sử. 3 state bắt buộc.
// Parent truyền key={selectedId} → reset state khi đổi mục.
export function ItemDetail({ itemId }: ItemDetailProps) {
  const query = useItem(itemId);

  if (itemId == null) return <EmptyState message="Chọn một mục" />;
  if (query.isPending) return <LoadingState rows={3} />;
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />;
  if (!query.data) return <EmptyState message="Không tìm thấy mục." />;

  return <ItemDetailBody item={query.data} />;
}

type ItemLoaded = NonNullable<ReturnType<typeof useItem>['data']>;

function ItemDetailBody({ item }: { item: ItemLoaded }) {
  const { data: aiMode = 'OFF' } = useAiMode();
  const autosave = useAutosave(item.id);
  const saveVersion = useSaveVersion(item.id);
  const createLink = useCreateLink();
  const deleteLink = useDeleteLink();
  const linksQuery = useItemLinks(item.id);
  const linksInQuery = useLinksIn(item.id);
  const versionsQuery = useVersionHistory(item.id);
  const restoreVersion = useRestoreVersion(item.id);

  const [showLinkSearch, setShowLinkSearch] = useState(false);

  // Giữ nội dung mới nhất từ editor để "Lưu bản" gửi đúng snapshot.
  const latest = useRef({ content: item.content, plainText: item.plainText });

  const [savingVersion, setSavingVersion] = useState(false);

  function onEditorChange(contentJson: string, plainText: string) {
    latest.current = { content: contentJson, plainText };
    autosave.save({ content: contentJson, plainText });
  }

  async function onSaveVersion() {
    const reason = window.prompt('Lý do lưu bản:');
    if (!reason || !reason.trim()) return; // reason phải non-empty
    setSavingVersion(true);
    try {
      autosave.flush();
      await saveVersion({
        content: latest.current.content,
        plainText: latest.current.plainText,
        reason: reason.trim(),
      });
    } finally {
      setSavingVersion(false);
    }
  }

  function onWikiSelect(targetId: string) {
    createLink.mutate({ sourceId: item.id, targetId });
  }

  function onAddLink(targetId: string) {
    createLink.mutate({ sourceId: item.id, targetId });
    setShowLinkSearch(false);
  }

  async function onRestoreVersion(versionId: string) {
    const reason = window.prompt('Lý do khôi phục:');
    if (!reason || !reason.trim()) return;
    restoreVersion.mutate({ versionId, reason: reason.trim() });
  }

  const links = linksQuery.data ?? [];
  const linksIn = linksInQuery.data ?? [];
  const versions = versionsQuery.data ?? [];

  return (
    <div className="flex flex-1 flex-col gap-4 p-6">
      <div className="flex items-center gap-3">
        <TypeBadge type={item.type as ItemType} />
        <h1 className="font-heading text-xl font-semibold">
          {item.title || 'Không tiêu đề'}
        </h1>
        <span
          data-testid="autosave-status"
          className="ml-auto text-xs text-muted-foreground"
        >
          {autosave.status === 'saving'
            ? 'Đang lưu…'
            : autosave.status === 'saved'
              ? 'Đã lưu'
              : ''}
        </span>
      </div>

      <TypeSwitcher itemId={item.id} currentType={item.type as ItemType} />

      <Tabs defaultValue="content" className="flex flex-1 flex-col">
        <TabsList>
          <TabsTrigger value="content">Nội dung</TabsTrigger>
          <TabsTrigger value="links">Liên kết</TabsTrigger>
          <TabsTrigger value="history">Lịch sử</TabsTrigger>
        </TabsList>

        <TabsContent value="content" className="flex flex-1 flex-col gap-3">
          <div className="flex flex-col gap-2 border-b border-border pb-3">
            <SpaceSelector itemId={item.id} assigned={item.spaces} />
            <TagSelector itemId={item.id} assigned={item.tags} />
          </div>
          <div className="min-h-64 flex-1 overflow-y-auto">
            <Editor
              content={item.content}
              onChange={onEditorChange}
              onWikiSelect={onWikiSelect}
              enableWikiLink
            />
          </div>
          <div>
            <Button type="button" onClick={onSaveVersion} disabled={savingVersion}>
              {savingVersion ? 'Đang lưu…' : 'Lưu bản'}
            </Button>
          </div>
          {aiMode !== 'OFF' && <AiPanel itemId={item.id} />}
        </TabsContent>

        <TabsContent value="links" className="flex flex-col gap-4 py-2">
          {/* linksOut — đi ra */}
          <section>
            <h3 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
              → Liên kết đến
            </h3>
            {linksQuery.isPending ? (
              <LoadingState rows={2} />
            ) : linksQuery.isError ? (
              <ErrorState onRetry={() => linksQuery.refetch()} />
            ) : links.length === 0 ? (
              <EmptyState message="Chưa có liên kết đi ra." />
            ) : (
              <ul className="flex flex-col gap-1">
                {links.map((l) => (
                  <li
                    key={l.id}
                    data-testid="link-row"
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-2"
                  >
                    <TypeBadge type={l.targetType as ItemType} />
                    <span className="flex-1 truncate text-sm">
                      {l.targetTitle || '(không tiêu đề)'}
                    </span>
                    <button
                      type="button"
                      aria-label="Xóa liên kết"
                      onClick={() => deleteLink.mutate(l.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* linksIn — đi vào (read-only) */}
          <section>
            <h3 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
              ← Liên kết từ
            </h3>
            {linksInQuery.isPending ? (
              <LoadingState rows={2} />
            ) : linksInQuery.isError ? (
              <ErrorState onRetry={() => linksInQuery.refetch()} />
            ) : linksIn.length === 0 ? (
              <EmptyState message="Chưa có liên kết đi vào." />
            ) : (
              <ul className="flex flex-col gap-1">
                {linksIn.map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-2"
                  >
                    <TypeBadge type={l.sourceType as ItemType} />
                    <span className="truncate text-sm">
                      {l.sourceTitle || '(không tiêu đề)'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Thêm liên kết */}
          <div>
            {showLinkSearch ? (
              <LinkSearch
                sourceId={item.id}
                onSelect={onAddLink}
                onClose={() => setShowLinkSearch(false)}
              />
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={() => setShowLinkSearch(true)}>
                + Thêm liên kết
              </Button>
            )}
          </div>
        </TabsContent>

        <TabsContent value="history" className="flex flex-col gap-2 py-2">
          {versionsQuery.isPending ? (
            <LoadingState rows={3} />
          ) : versionsQuery.isError ? (
            <ErrorState onRetry={() => versionsQuery.refetch()} />
          ) : versions.length === 0 ? (
            <EmptyState message="Chưa có lịch sử phiên bản." />
          ) : (
            <ul className="flex flex-col gap-2">
              {versions.map((v) => (
                <li key={v.id}>
                  <VersionRow
                    version={v}
                    currentPlainText={item.plainText ?? ''}
                    onRestore={onRestoreVersion}
                  />
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
