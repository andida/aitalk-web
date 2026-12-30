'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useLocale } from 'next-intl';
import { FaApple } from 'react-icons/fa';

import { Link } from '@/core/i18n/navigation';
import { BrandLogo, LocaleSelector } from '@/shared/blocks/common';
import type { Header } from '@/shared/types/blocks/landing';

import styles from './home-navigation.module.css';

export function HomeNavigation({ header }: { header: Header }) {
  const zh = useLocale() === 'zh';
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const bar = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  useEffect(() => {
    const sections = ['tutors', 'features', 'download'].map((id) =>
      document.getElementById(id)
    );
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.innerHeight * 0.36;
      const active = sections.find((el) => {
        const rect = el?.getBoundingClientRect();
        return rect && rect.top <= y && rect.bottom > y;
      });
      setCurrent(active?.id ?? '');
      bar.current?.toggleAttribute('data-scrolled', window.scrollY > 24);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => {
      if (!bar.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const items = header.nav?.items?.filter(
    (i) => i.url !== '/#features' && i.url !== '/ai-speaking-partner'
  );
  return (
    <header className={styles.header} ref={bar}>
      <div className="container">
        <div className={styles.bar} data-open={open}>
          {header.brand && <BrandLogo brand={header.brand} />}
          <button
            ref={trigger}
            className={styles.trigger}
            type="button"
            aria-label={
              open
                ? zh
                  ? '关闭菜单'
                  : 'Close menu'
                : zh
                  ? '打开菜单'
                  : 'Open menu'
            }
            aria-expanded={open}
            aria-controls="home-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav
            id="home-menu"
            aria-label={zh ? '主导航' : 'Main navigation'}
            onClick={close}
          >
            <a
              href="#tutors"
              aria-current={current === 'tutors' ? 'location' : undefined}
            >
              {zh ? 'AI 外教' : 'Tutors'}
            </a>
            <a
              href="#features"
              aria-current={current === 'features' ? 'location' : undefined}
            >
              {zh ? '练习流程' : 'How it works'}
            </a>
            {items?.map((i) => (
              <Link key={i.url} href={i.url || '/'}>
                {i.title}
              </Link>
            ))}
            <Link className={styles.mobile} href="/ai-speaking-partner">
              {zh ? 'AI 英语语伴' : 'AI speaking partner'}
            </Link>
            <a
              href="#download"
              className={styles.download}
              aria-current={current === 'download' ? 'location' : undefined}
            >
              <FaApple aria-hidden size={18} />{' '}
              {zh ? '下载 App' : 'Get the app'}
            </a>
            <Link className={styles.mobile} href="/login">
              {zh ? '登录' : 'Sign in'}
              <ArrowRight size={16} />
            </Link>
          </nav>
          <div className={styles.actions}>
            {header.show_locale && <LocaleSelector />}
            <Link href="/login" className={styles.login}>
              {header.buttons?.[0]?.title}
              <ArrowRight size={16} />
            </Link>
            <a
              href="#try"
              data-pvuv-event="trial_cta"
              data-pvuv-placement="nav"
              className={styles.try}
              onClick={close}
            >
              {zh ? '免费试练' : 'Try free'}
              <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
