import React from 'react';
import { preload } from 'react-dom';
import { fetchPapersServerSide } from '@/lib/papersCache';
import { fetchChalkboardsFromFirestoreServer } from '@/lib/firebaseServer';
import { DEFAULT_CHALKBOARDS } from '@/lib/chalkboards';
import { MainClient } from './main/MainClient';

/**
 * 根路由直接承載學術專頁主內容，採 On-Demand ISR（每小時自動再驗證，後台儲存時即時清除快取），
 * 並行載入最新著作目錄與親筆黑板手稿相簿。
 */
export const revalidate = 3600;

export default async function HomePage() {
  const [initialPublications, chalkboardResult] = await Promise.all([
    fetchPapersServerSide(revalidate),
    fetchChalkboardsFromFirestoreServer(revalidate),
  ]);
  const boards =
    chalkboardResult.items.length > 0 ? chalkboardResult.items : DEFAULT_CHALKBOARDS;
  const heroBoard = boards.find((c) => c.featuredInHero) ?? boards[0];
  if (heroBoard?.imageUrl) {
    preload(heroBoard.imageUrl, { as: 'image', fetchPriority: 'high' });
  }
  const serverYear = new Date().getFullYear();
  return (
    <MainClient
      initialPublications={initialPublications}
      initialChalkboards={chalkboardResult.items}
      serverYear={serverYear}
    />
  );
}
