import { useRef, useState } from 'react';
import { buildBillExport, type BillExportFile, type BillExportRecord } from './billOfLadingExport';

type BillExportJob = {
  id: number;
  templates: string[];
  count: number;
};

export type BillExportDownload = BillExportJob & (
  { status: '处理中' } | { status: '成功'; files: BillExportFile[] } | { status: '失败'; error: string }
);

export type SubmitBillExport = (templates: string[], records: BillExportRecord[]) => string;

// Local simulation uses the existing export prototype's example batch size.
const batchSize = 3000;

export function useBillExportDownloads() {
  const [downloads, setDownloads] = useState<BillExportDownload[]>([]);
  const pending = useRef(new Set<string>());
  const sequence = useRef(0);

  const submit: SubmitBillExport = (templates, records) => {
    if (!records.length) return '暂无符合当前搜索条件的提单';
    const key = JSON.stringify([[...templates].sort(), records.map(record => record.container)]);
    if (pending.current.has(key)) return '相同导出任务正在处理中，请勿重复提交';

    const job = { id: ++sequence.current, templates: [...templates], count: records.length };
    const rows = [...records];
    const submittedAt = new Date();
    pending.current.add(key);
    setDownloads(previous => [{ ...job, status: '处理中' }, ...previous]);

    const update = (result: BillExportDownload) => {
      setDownloads(previous => previous.map(item => item.id === job.id ? result : item));
    };
    setTimeout(async () => {
      try {
        const files: BillExportFile[] = [];
        for (let offset = 0; offset < rows.length; offset += batchSize) {
          const file = await buildBillExport(job.templates, rows.slice(offset, offset + batchSize), submittedAt);
          if (rows.length > batchSize) {
            file.filename = file.filename.replace(/\.[^.]+$/, extension => `_第${files.length + 1}卷${extension}`);
          }
          files.push(file);
        }
        update({ ...job, status: '成功', files });
      } catch (error) {
        update({ ...job, status: '失败', error: error instanceof Error ? error.message : '导出失败，请重试' });
      } finally {
        pending.current.delete(key);
      }
    }, 750);
    return '';
  };

  return { downloads, submit };
}
