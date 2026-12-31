import * as React from 'react';
import { Box } from '@mui/material';
import { useLocation, useNavigate } from 'react-router';

import { HOME_ROUTE } from '../utils/appRoutes';
import { useIsMobile } from '../utils/deviceUtil';
import { usePopupControl } from './usePopupMutex';

/** メニュー階層の 1 ノード（AppBar が組み立てたメニュー） */
export interface MenuTrailNode {
  name: string;
  meta?: { title?: string };
  children?: MenuTrailNode[];
}

/** ルート名ごとのメニュー名 */
export interface MenuTitleMaps {
  current: Record<string, string>;
  parent: Record<string, string>;
}

/** パンくずの 1 項目 */
interface MenuTrailItem {
  title: string;
  path?: string;
  /** 左メニューで展開する親メニューの識別子 */
  menuName?: string;
}

/** メニューから開いた画面。この画面をパンくずの起点にする */
const MENU_ENTRY_KEY = 'ewMenuTrailEntry';

/** 実際に遷移した画面の順（親子メニューは含まない） */
const TRAIL_STEPS_KEY = 'ewMenuTrailSteps';

interface TrailStep {
  screenId: string;
  path: string;
}

/** メニュー項目をクリックしたときに呼ぶ。次の画面をパンくずの先頭にする */
export const markMenuTrailEntry = (routeName: string) => {
  try {
    sessionStorage.setItem(MENU_ENTRY_KEY, routeName);
    window.dispatchEvent(new Event('ew-menu-entry'));
  } catch {
    // 保存できない場合は遷移後の追記だけ行う
  }
};

const readSteps = (): TrailStep[] => {
  try {
    const raw = sessionStorage.getItem(TRAIL_STEPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TrailStep[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((step) => step && step.screenId && step.path);
  } catch {
    return [];
  }
};

const writeSteps = (steps: TrailStep[]) => {
  try {
    sessionStorage.setItem(TRAIL_STEPS_KEY, JSON.stringify(steps));
  } catch {
    // 保存できない場合は画面内の状態だけ使う
  }
};

/** パスから画面 ID を取り出す。詳細ルートは末尾の画面 ID を使う */
const screenIdOf = (pathname: string): string => {
  const parts = pathname.split('/').filter(Boolean);
  const coded = [...parts].reverse().find((part) => /^[A-Za-z]+[0-9]+(?:-[0-9]+)*$/.test(part));
  return coded || parts[0] || '';
};

const isHomePath = (pathname: string): boolean => {
  const screenId = screenIdOf(pathname);
  return screenId === '' || screenId === 'Top';
};

/** メニュー起点ならパンくずをその画面だけにし、画面内遷移なら末尾へ足す */
const nextSteps = (pathname: string, previous: TrailStep[], entry: string): TrailStep[] => {
  if (isHomePath(pathname)) return [];
  const screenId = screenIdOf(pathname);
  const step: TrailStep = { screenId, path: pathname };
  if (entry && (entry === screenId || pathname === `/${entry}` || pathname.startsWith(`/${entry}/`))) {
    return [step];
  }
  const index = previous.findIndex((item) => item.screenId === screenId);
  if (index >= 0) {
    return [...previous.slice(0, index), step];
  }
  return [...previous, step];
};

/**
 * メニューに無い詳細画面の名前。
 * メニュー項目が無い画面でも階層を残す。
 */
const SCREEN_TITLES: Record<string, string> = {
  'PCD-03-1': '受入依頼一覧',
  'PCD-03-2': '受入依頼登録',
  'PCD-03-3': '受入依頼詳細',
  'PCD-04-1': '移動依頼一覧',
  'PCD-04-2': '移動依頼(入庫)登録',
  'PCD-04-3': '移動依頼(入庫)詳細',
  'PCD-04-4': '移動依頼(出庫)登録',
  'PCD-04-5': '移動依頼(出庫)詳細',
  'LOD-03-1': '受入依頼一覧',
  'LOD-03-3': '移動依頼(入庫)一覧',
  'LOD-03-5': '移動依頼(出庫)一覧',
  'LOD-04-1': '受入履歴一覧',
  'LOD-04-1-5': '品目振分確認',
  'LOD-04-3': '受入登録',
  'LOD-04-5': '受入詳細',
  'LOD-05-1': 'パレット番号表印刷',
  'LOD-05-3': 'パレット番号発番',
  'LOD-05-5': 'パレット番号詳細',
  'LOD-05-6': 'パレット番号発番確認',
  'LOD-06-1': '外部ロケ入庫',
  'LOD-07-1': '外部ロケ出庫',
  'LOD-08-1': '移動パレット情報読取',
  'LOD-08-2': '保存リスト一覧',
  'LOD-08-3': '移動登録',
  'LOD-09-1': '保管状況確認',
  'LOD-90-1': 'マスタ一覧',
  'LOD-90-2': 'ロケ番一覧',
  'LOD-90-3': 'ロケ番登録',
  'LOD-90-4': 'ロケ番詳細',
  P010: '品目詳細',
  P404: '移動依頼（出庫）詳細',
  P602: 'ロケ番新規登録',
  P603: 'ロケ番更新',
};

/** パスの先頭セグメント（AppBar の見出し用） */
const routeNameOf = (pathname: string): string => pathname.replace(/^\/+/, '').split('/')[0].split('?')[0];

export const readMenuEntry = (): string => {
  try {
    return sessionStorage.getItem(MENU_ENTRY_KEY) || '';
  } catch {
    return '';
  }
};

const clearMenuEntry = () => {
  try {
    sessionStorage.removeItem(MENU_ENTRY_KEY);
  } catch {
    // 削除できない場合は次の遷移で上書きされる
  }
};

/**
 * メニューツリーから、指定画面までの親を含む経路を探す。
 * 画面名は取得したメニューの名称を使う。
 */
const findMenuChain = (
  nodes: MenuTrailNode[],
  screenId: string,
  chain: MenuTrailNode[] = [],
): MenuTrailNode[] | null => {
  for (const node of nodes) {
    const next = [...chain, node];
    if (node.name === screenId) return next;
    if (node.children && node.children.length > 0) {
      const found = findMenuChain(node.children, screenId, next);
      if (found) return found;
    }
  }
  return null;
};

/**
 * 表示中の画面までの遷移順と、AppBar に出すメニュー名を求める。
 * 親メニュー（マスターなど）は取得したメニュー階層から先頭に足す。
 */
export const useMenuTrail = (menuTree: MenuTrailNode[], menuTitles: MenuTitleMaps) => {
  const location = useLocation();
  const routeName = routeNameOf(location.pathname);
  const screenId = screenIdOf(location.pathname);
  const currentMenuTitle = menuTitles.current[screenId] || menuTitles.current[routeName];
  const mobileMenuTitle = menuTitles.parent[screenId] || menuTitles.parent[routeName] || currentMenuTitle;
  const [steps, setSteps] = React.useState<TrailStep[]>(readSteps);

  const applyPath = React.useCallback((pathname: string) => {
    const entry = readMenuEntry();
    if (entry) clearMenuEntry();
    setSteps((previous) => {
      const next = nextSteps(pathname, previous, entry);
      writeSteps(next);
      return next;
    });
  }, []);

  React.useEffect(() => {
    applyPath(location.pathname);
  }, [location.pathname, location.key, applyPath]);

  React.useEffect(() => {
    const onEntry = () => {
      const entry = readMenuEntry();
      const currentId = screenIdOf(location.pathname);
      if (!entry || (entry !== currentId && location.pathname !== `/${entry}`)) return;
      applyPath(location.pathname);
    };
    window.addEventListener('ew-menu-entry', onEntry);
    return () => window.removeEventListener('ew-menu-entry', onEntry);
  }, [location.pathname, applyPath]);

  // 画面 ID そのものは出さない。メニュー名が無い画面は、登録済みの画面名を使う
  const titleOf = (id: string) => menuTitles.current[id] || SCREEN_TITLES[id] || '';
  const parentOf = (id: string) => menuTitles.parent[id] || '';
  const trailParent = steps.map((step) => parentOf(step.screenId)).find((title) => title !== '') || '';
  // いまの機能に一番近いメニュー項目を起点に、その親フォルダを前置する
  const anchor = [...steps].reverse().find((step) => findMenuChain(menuTree, step.screenId));
  const menuChain = anchor ? findMenuChain(menuTree, anchor.screenId) || [] : [];
  const parentItems: MenuTrailItem[] = menuChain
    .slice(0, -1)
    .map((node) => ({ title: node.meta?.title || '', menuName: node.name }))
    .filter((item) => item.title !== '');
  const stepItems: MenuTrailItem[] = steps
    .map((step) => ({ title: titleOf(step.screenId), path: step.path }))
    .filter((item) => item.title !== '');
  const visibleTrail: MenuTrailItem[] = isHomePath(location.pathname)
    ? []
    : [...parentItems, ...stepItems];
  // 初期表示はシステム名を出す。それ以外はメニュー名を使う
  const headerTitle = isHomePath(location.pathname)
    ? ''
    : parentOf(screenId) || parentOf(routeName) || mobileMenuTitle || trailParent || currentMenuTitle || '';

  return { routeName, visibleTrail, headerTitle };
};

/** AppBar の直下に出すメニュー階層（メニュー > 遷移した画面）。PC だけ表示する */
const MenuTrail: React.FC<{ trail: MenuTrailItem[] }> = ({ trail }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const routeName = routeNameOf(location.pathname);
  const { activePopup, setActivePopup, closeAllPopups, setPopupParam } = usePopupControl();

  // パンくず先頭の「メニュー」は画面遷移せず、左上のメニューを開閉する
  const toggleAppMenu = () => {
    if (activePopup === 'menu') {
      closeAllPopups();
      return;
    }
    setPopupParam(null);
    setActivePopup('menu');
  };

  // 親メニュー名をクリックしたときは、左メニューの同じ項目を開く
  const openMenuSection = (menuName: string) => {
    setPopupParam({ expandName: menuName });
    setActivePopup('menu');
  };

  if (isMobile || routeName.startsWith('SP') || trail.length === 0) return null;

  const items: MenuTrailItem[] = [{ title: 'メニュー', path: HOME_ROUTE }, ...trail];
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: '6px',
        px: '36px',
        pt: '10px',
        pb: '2px',
        backgroundColor: '#ffffff',
        fontSize: '14px',
        fontWeight: 700,
        lineHeight: 1.4,
      }}
    >
      {items.map((item, index) => (
        <React.Fragment key={`${item.title}-${index}`}>
          {index > 0 && (
            <Box component="span" sx={{ color: 'var(--mui-page-header-color)', fontWeight: 700 }}>
              {'>'}
            </Box>
          )}
          {index === 0 || item.menuName || item.path ? (
            <Box
              component="button"
              type="button"
              onClick={() => {
                if (index === 0) {
                  toggleAppMenu();
                  return;
                }
                // 次の階層（マスターなど）は、左メニューの対応する子一覧を開く
                if (item.menuName) {
                  openMenuSection(item.menuName);
                  return;
                }
                navigate(item.path as string);
              }}
              sx={{
                border: 'none',
                background: 'none',
                padding: 0,
                margin: 0,
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: 'inherit',
                fontWeight: 700,
                lineHeight: 'inherit',
                color: 'var(--mui-page-header-color)',
              }}
            >
              {item.title}
            </Box>
          ) : (
            <Box component="span" sx={{ color: 'var(--mui-page-header-color)', fontWeight: 700 }}>
              {item.title}
            </Box>
          )}
        </React.Fragment>
      ))}
    </Box>
  );
};

export default MenuTrail;
