'use client';

import Image from 'next/image';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { photoUploadOptions } from '@/data/photoUploadOptions';
import type { ManagedPhoto } from '@/lib/photoStore';
import styles from './page.module.css';

const countries = Array.from(
  new Map(photoUploadOptions.map((location) => [location.countryKey, location.countryLabel])).entries(),
).map(([key, label]) => ({ key, label }));

function currentYear() {
  return String(new Date().getFullYear());
}

export default function PhotoManagerPage() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [countryKey, setCountryKey] = useState('france');
  const [locationKey, setLocationKey] = useState('nice');
  const [year, setYear] = useState(currentYear);
  const [caption, setCaption] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [photos, setPhotos] = useState<ManagedPhoto[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const locations = useMemo(
    () => photoUploadOptions.filter((location) => location.countryKey === countryKey),
    [countryKey],
  );

  const refreshPhotos = async () => {
    const response = await fetch('/api/photo-admin/photos');
    if (!response.ok) return;
    const data = await response.json() as { photos: ManagedPhoto[] };
    setPhotos(data.photos);
  };

  useEffect(() => {
    fetch('/api/photo-admin/session')
      .then((response) => response.json())
      .then((data: { configured: boolean; authenticated: boolean }) => {
        setConfigured(data.configured);
        setAuthenticated(data.authenticated);
        if (data.authenticated) void refreshPhotos();
      })
      .catch(() => setNotice('无法连接照片管理服务。'));
  }, []);

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNotice('');

    const response = await fetch('/api/photo-admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await response.json() as { error?: string };
    setBusy(false);

    if (!response.ok) {
      setNotice(data.error ?? '登录失败。');
      return;
    }

    setPassword('');
    setAuthenticated(true);
    await refreshPhotos();
  };

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (files.length === 0) {
      setNotice('先选择至少一张照片。');
      return;
    }

    setBusy(true);
    setNotice('正在上传照片…');
    const data = new FormData();
    files.forEach((file) => data.append('photos', file));
    data.set('location', locationKey);
    data.set('year', year);
    data.set('caption', caption);

    const response = await fetch('/api/photo-admin/upload', { method: 'POST', body: data });
    const result = await response.json() as { error?: string; photos?: ManagedPhoto[] };
    setBusy(false);

    if (!response.ok) {
      setNotice(result.error ?? '上传失败。');
      return;
    }

    setPhotos((existing) => [...(result.photos ?? []), ...existing]);
    setFiles([]);
    setCaption('');
    setNotice(`已加入 ${result.photos?.length ?? 0} 张照片。`);
    const input = document.getElementById('photo-files') as HTMLInputElement | null;
    if (input) input.value = '';
  };

  const removePhoto = async (id: number) => {
    if (!window.confirm('删除这张上传照片？')) return;

    setBusy(true);
    const response = await fetch('/api/photo-admin/photos', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    setBusy(false);

    if (!response.ok) {
      setNotice('删除失败，请重试。');
      return;
    }
    setPhotos((existing) => existing.filter((photo) => photo.id !== id));
  };

  const logout = async () => {
    await fetch('/api/photo-admin/session', { method: 'DELETE' });
    setAuthenticated(false);
    setPhotos([]);
    setNotice('已退出照片管理。');
  };

  if (configured === null) {
    return <main className={styles.shell}>正在加载照片管理…</main>;
  }

  if (!configured) {
    return (
      <main className={styles.shell}>
        <section className={styles.loginPanel}>
          <span className={styles.eyebrow}>PHOTO MANAGER</span>
          <h1>先设置上传密码</h1>
          <p>在服务器环境变量中设置 <code>PHOTO_ADMIN_PASSWORD</code> 后即可启用。</p>
        </section>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className={styles.shell}>
        <form className={styles.loginPanel} onSubmit={login}>
          <span className={styles.eyebrow}>PHOTO MANAGER</span>
          <h1>照片管理</h1>
          <label className={styles.field}>
            <span>管理密码</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {notice && <p className={styles.notice}>{notice}</p>}
          <button className={styles.primaryButton} type="submit" disabled={busy}>
            {busy ? '验证中…' : '进入管理'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>PHOTO MANAGER</span>
          <h1>上传照片</h1>
        </div>
        <button className={styles.secondaryButton} type="button" onClick={logout}>退出</button>
      </header>

      <section className={styles.workspace}>
        <form className={styles.uploadForm} onSubmit={upload}>
          <label className={styles.fileDrop} htmlFor="photo-files">
            <input
              id="photo-files"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
            />
            <strong>{files.length ? `已选 ${files.length} 张照片` : '选择照片'}</strong>
            <span>JPG、PNG 或 WebP，每张不超过 20 MB</span>
          </label>

          <div className={styles.fieldGrid}>
            <label className={styles.field}>
              <span>国家</span>
              <select
                value={countryKey}
                onChange={(event) => {
                  const nextCountryKey = event.target.value;
                  setCountryKey(nextCountryKey);
                  setLocationKey(
                    photoUploadOptions.find((location) => location.countryKey === nextCountryKey)?.key ?? '',
                  );
                }}
              >
                {countries.map((country) => <option key={country.key} value={country.key}>{country.label}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span>地区</span>
              <select value={locationKey} onChange={(event) => setLocationKey(event.target.value)}>
                {locations.map((location) => <option key={location.key} value={location.key}>{location.label}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span>年份</span>
              <input value={year} onChange={(event) => setYear(event.target.value)} inputMode="numeric" maxLength={4} required />
            </label>
            <label className={styles.field}>
              <span>标题（单张上传可选）</span>
              <input value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="默认使用文件名" />
            </label>
          </div>

          <div className={styles.formFooter}>
            {notice && <p className={styles.notice}>{notice}</p>}
            <button className={styles.primaryButton} type="submit" disabled={busy}>
              {busy ? '上传中…' : '上传并发布'}
            </button>
          </div>
        </form>

        <section className={styles.library} aria-labelledby="uploaded-title">
          <div className={styles.libraryTop}>
            <div>
              <span className={styles.eyebrow}>UPLOADED</span>
              <h2 id="uploaded-title">已上传照片</h2>
            </div>
            <span className={styles.count}>{photos.length}</span>
          </div>
          {photos.length === 0 ? (
            <p className={styles.empty}>新上传的照片会出现在这里，并立即进入地球照片页。</p>
          ) : (
            <div className={styles.photoGrid}>
              {photos.map((photo) => (
                <article key={photo.id} className={styles.photoCard}>
                  <div className={styles.photoImage}>
                    <Image src={photo.src} alt={photo.cap} fill sizes="180px" />
                  </div>
                  <div className={styles.photoMeta}>
                    <strong>{photo.cap}</strong>
                    <span>{photo.locLabel} · {photo.year}</span>
                  </div>
                  <button className={styles.deleteButton} type="button" onClick={() => void removePhoto(photo.id)} disabled={busy}>
                    删除
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
