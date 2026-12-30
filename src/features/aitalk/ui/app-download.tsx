import Image from 'next/image';
import { ArrowUpRight, Star } from 'lucide-react';
import { FaApple } from 'react-icons/fa';

import { IOS_APP_STORE_URL } from '../constants';
import styles from './app-download.module.css';

// US storefront snapshot, 2026-12-28. Review 10558764950 is a single
// review, not the aggregate. Refresh the date, count and score together.
const rating = { score: 3.7, count: 3, checked: '2026-12-28' };

export function AppDownload({ zh }: { zh: boolean }) {
  return (
    <section
      className={`container ${styles.section}`}
      id="download"
      aria-labelledby="download-title"
    >
      <div className={styles.panel}>
        <div className={styles.install}>
          <div>
            <div className={styles.brand}>
              <Image
                src="/logo.svg"
                width={46}
                height={46}
                alt=""
                unoptimized
              />{' '}
              AITalk
            </div>
            <h2 id="download-title">
              {zh ? (
                <>
                  随时随地，
                  <br />
                  开口练英语。
                </>
              ) : (
                'Take AITalk with you.'
              )}
            </h2>
            <p>
              {zh
                ? '用 iPhone 或 iPad 和 AI 外教对话。'
                : 'Practice with an AI tutor on your iPhone or iPad.'}
            </p>
            <a
              className={styles.store}
              data-pvuv-event="app_store_click"
              href={IOS_APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FaApple size={23} aria-hidden />
              {zh ? '前往 App Store 下载' : 'Download on the App Store'}{' '}
              <ArrowUpRight size={17} aria-hidden />
            </a>
            <small>
              {zh
                ? '免费获取，含 App 内购买。可用性因地区而异。'
                : 'Free with in-app purchases. Availability varies by region.'}
            </small>
          </div>
          <figure>
            <Image
              src="/imgs/aitalk/app-store-qr.png"
              width={144}
              height={144}
              alt={zh ? 'AITalk 下载二维码' : 'AITalk download QR code'}
              unoptimized
            />
            <figcaption>
              {zh ? '用手机扫码下载' : 'Scan to download'}
            </figcaption>
          </figure>
        </div>
        <div className={styles.review}>
          <h3>{zh ? '来自 App Store 的评价' : 'App Store review'}</h3>
          <figure>
            <div
              className={styles.stars}
              role="img"
              aria-label={zh ? '用户评分 5 星' : 'Reviewer rating: 5 stars'}
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} size={17} fill="currentColor" aria-hidden />
              ))}
            </div>
            <blockquote cite={IOS_APP_STORE_URL}>
              {zh
                ? '“学习外语不错的app”'
                : '“A good app for learning foreign languages.”'}
            </blockquote>
            <figcaption>
              woxiduola ·{' '}
              <time dateTime="2023-11-07">
                {zh ? '2023 年 11 月 7 日' : 'Nov 7, 2023'}
              </time>
              {!zh && ' · Translated from Chinese'}
            </figcaption>
          </figure>
          <a
            className={styles.rating}
            href={IOS_APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <strong>
              {rating.score}
              <span> / 5</span>
            </strong>
            <span>
              {zh ? '美国区 App Store' : 'US App Store'} · {rating.count}
              {zh ? ' 个评分' : ' ratings'}
              <small>
                {zh ? '截至 ' : 'As of '}
                <time dateTime={rating.checked}>{rating.checked}</time>
              </small>
            </span>
            <ArrowUpRight size={18} aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
