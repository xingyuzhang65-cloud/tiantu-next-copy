import { useEffect, useState } from 'react';

// Keep binary files out of the shared localStorage workflow and its size limit.
export function requestImages(id: string, files?: File[]): Promise<File[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tiantu-surcharge-images', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('photos');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('photos', files ? 'readwrite' : 'readonly');
      const store = tx.objectStore('photos');
      const read = files ? null : store.get(id);
      if (files?.length) store.put(files, id);
      else if (files) store.delete(id);
      tx.oncomplete = () => resolve(read?.result ?? []);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export function Photo({ file }: { file: File }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt={file.name} /> : null;
}

export function RequestPhotos({ id, thumbnail }: { id: string; thumbnail?: boolean }) {
  const [files, setFiles] = useState<File[]>();
  useEffect(() => {
    let active = true;
    requestImages(id).catch(() => []).then(images => { if (active) setFiles(images); });
    return () => { active = false; };
  }, [id]);
  if (!files) return <>加载中…</>;
  if (!files.length) return <>本地图片不可用</>;
  if (thumbnail) return <Photo file={files[0]} />;
  return <div className="sc-gallery">{files.map((file, i) => <div key={i}><Photo file={file} /></div>)}</div>;
}
