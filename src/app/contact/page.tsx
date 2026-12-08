'use client';

import { useState, type FormEvent } from 'react';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './page.module.css';

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

const EMAIL = 'wangshihong2333@gmail.com';

export default function ContactPage() {
  const { lang } = useLang();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      showToast(dict.contact.copied[lang]);
    } catch {
      showToast(EMAIL);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || name.trim().length < 2) {
      setErrorMsg(dict.contact.errName[lang]);
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setErrorMsg(dict.contact.errEmail[lang]);
      return;
    }
    if (!message.trim() || message.trim().length < 10) {
      setErrorMsg(dict.contact.errMessage[lang]);
      return;
    }

    setStatus('submitting');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || dict.contact.errSubmit[lang]);
        setStatus('error');
        return;
      }
      setStatus('success');
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      setErrorMsg(dict.contact.errNetwork[lang]);
      setStatus('error');
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.inner}>
        <div>
          <div className={styles.tag}>{dict.contact.tag[lang]}</div>
          <h1 className={styles.title}>
            {dict.contact.title[lang]}
            <br />
            <span className={styles.titleSub}>{dict.contact.titleSub[lang]}</span>
          </h1>

          {/* Email display + copy */}
          <div className={styles.emailRow}>
            <span className={styles.emailAddr} onClick={copyEmail}>
              {EMAIL}
            </span>
            <button className={styles.copyBtn} onClick={copyEmail}>
              {dict.contact.copy[lang]}
            </button>
          </div>

          {/* Contact form */}
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="name">{dict.contact.labelName[lang]}</label>
              <input
                id="name"
                className={styles.input}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={dict.contact.phName[lang]}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="email">{dict.contact.labelEmail[lang]}</label>
              <input
                id="email"
                className={styles.input}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={dict.contact.phEmail[lang]}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="message">{dict.contact.labelMessage[lang]}</label>
              <textarea
                id="message"
                className={styles.textarea}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={dict.contact.phMessage[lang]}
                rows={5}
              />
            </div>

            {errorMsg && <div className={styles.error}>{errorMsg}</div>}
            {status === 'success' && (
              <div className={styles.success}>{dict.contact.success[lang]}</div>
            )}

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={status === 'submitting'}
            >
              {status === 'submitting' ? dict.contact.submitting[lang] : dict.contact.submit[lang]}
            </button>
          </form>
        </div>

        {/* Contact cards grid */}
        <div className={styles.cards}>
          <a
            href="https://www.instagram.com/wsh.photo/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.card}
          >
            <div className={styles.cardLabel}>{dict.contact.cardPhotoLabel[lang]}</div>
            <div className={styles.cardTitle}>Instagram ↗</div>
            <div className={styles.cardSub}>@wsh.photo</div>
          </a>
          <a
            href="https://github.com/Paneed"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.card}
          >
            <div className={styles.cardLabel}>{dict.contact.cardCodeLabel[lang]}</div>
            <div className={styles.cardTitle}>GitHub ↗</div>
            <div className={styles.cardSub}>/Paneed</div>
          </a>
          <a href={`mailto:${EMAIL}`} className={styles.card}>
            <div className={styles.cardLabel}>{dict.contact.cardEmailLabel[lang]}</div>
            <div className={styles.cardTitle}>Email ↗</div>
            <div className={styles.cardSubEmail}>{EMAIL}</div>
          </a>
          <div className={`${styles.card} ${styles.cardStatic}`}>
            <div className={styles.cardLabel}>{dict.contact.cardStatusLabel[lang]}</div>
            <div className={styles.cardStatus}>{dict.contact.cardStatus[lang]}</div>
            <div className={styles.cardSub}>{dict.contact.cardReply[lang]}</div>
          </div>
        </div>

        <div className={styles.bottomBar}>
          <span>{dict.contact.location[lang]}</span>
          <span>© 2026 王世洪</span>
        </div>
      </div>

      {/* Toast */}
      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
