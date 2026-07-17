// Ambient types cho archiver v8 (không ship types; @types/archiver mô tả API v3 cũ).
// Chỉ khai báo bề mặt ZipArchive mà lib/backup.ts dùng.
declare module 'archiver' {
  import { Readable } from 'node:stream';

  interface ZipArchiveOptions {
    zlib?: { level?: number };
  }

  interface AppendOptions {
    name: string;
  }

  export class ZipArchive extends Readable {
    constructor(options?: ZipArchiveOptions);
    append(source: Buffer | string | Readable, options: AppendOptions): this;
    finalize(): Promise<void>;
    pointer(): number;
  }
}
