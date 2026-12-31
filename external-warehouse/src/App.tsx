import polyglotI18nProvider from 'ra-i18n-polyglot';
import {
  Admin,
  CustomRoutes,
  Resource,
  localStorageStore,
  StoreContextProvider,
  useAuthState
} from 'react-admin';
import { Navigate, Outlet, Route } from 'react-router-dom';

import { authProvider } from './adapters/authProvider';
import { dataProvider } from './adapters/dataProvider';
import japaneseMessages from './i18n/jp';
import notifyMessages from './i18n/notify';
import { Layout } from './layout';
import { createTheme } from '@mui/material/styles';
import { applyThemeVars, resolveInitialTheme, applyFontSize, resolveInitialFontSize } from './styles/themeVars';

// モジュール読み込み時に即座にテーマ色とフォントサイズを CSS 変数へ反映する。
// ThemeToggel を AppBar から削除したため、ここで初期化しないと
// var(--mui-page-header-color) などが未定義になり、ボタンや見出しが消える。
if (typeof document !== 'undefined') {
  applyThemeVars(resolveInitialTheme());
  // body はまだ存在しない場合があるため、DOMContentLoaded でフォントを適用する
  if (document.body) {
    applyFontSize(resolveInitialFontSize());
  } else {
    document.addEventListener('DOMContentLoaded', () => applyFontSize(resolveInitialFontSize()));
  }
}

import CustomLoginPage from './layout/CustomLogin';
import AdminPage from './admin/AdminPage';
import { StyledEngineProvider } from '@mui/material/styles';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { Box } from '@mui/material';
import { PropsWithChildren } from 'react';

import P002 from './view/login/P002';
import P003 from './view/login/P003';
import P004 from './view/login/P004';
import P008 from './view/P008';
import P010 from './view/P010';

import AppVersionPage from './view/common/AppVersionPage';
import { HOME_ROUTE } from './utils/appRoutes';
import C013 from './view/C013';
import C015 from './view/C015';
import S010 from './view/system/S010';
import S011 from './view/system/S011';
import S020 from './view/system/S020';
import S021 from './view/system/S021';
import S022 from './view/system/S022';
import S023 from './view/system/S023';
import S030 from './view/system/S030';
import S040 from './view/system/S040';
import S041 from './view/system/S041';
import S050 from './view/system/S050';
import S051 from './view/system/S051';
import S060 from './view/system/S060';
import S061 from './view/system/S061';
import S090 from './view/system/S090';
import S091 from './view/system/S091';
import S095 from './view/system/S095';
import PCD_03_1 from './view/PCD-03/pc/PCD-03-1';
import PCD_03_2 from './view/PCD-03/pc/PCD-03-2';
import PCD_03_3 from './view/PCD-03/pc/PCD-03-3';
import PCD_04_1 from './view/PCD-04/pc/PCD-04-1';
import PCD_04_5 from './view/PCD-04/pc/PCD-04-5';
import PCD_04_4 from './view/PCD-04/pc/PCD-04-4';
import LOD_99_3 from './view/LOD-99/sp/LOD-99-3';
import LOD_05_3 from './view/LOD-05/sp/LOD-05-3';
import LOD_05_1 from './view/LOD-05/sp/LOD-05-1';
import LOD_05_5 from './view/LOD-05/sp/LOD-05-5';
import LOD_06_1 from './view/LOD-06/sp/LOD-06-1';
import LOD_07_1 from './view/LOD-07/sp/LOD-07-1';
import SP701 from './view/SP701';
import LOD_90_2 from './view/LOD-90/pc/LOD-90-2';
import LOD_90_3 from './view/LOD-90/pc/LOD-90-3';
import LOD_90_4 from './view/LOD-90/pc/LOD-90-4';
import P604 from './view/P604';
import P605 from './view/P605';
import P606 from './view/P606';
import PcMenuPage from './view/common/pc/menuPage';
import SpMenuPage from './view/common/sp/menuPage';
import PcReceivingHistoryList from './view/LOD-04/pc/LOD-04-1';
import PcReceivingAllocateConfirm from './view/LOD-04/pc/LOD-04-1-5';
import SpReceivingHistoryList from './view/LOD-04/sp/LOD-04-1';
import LOD_04_3 from './view/LOD-04/sp/LOD-04-3';
import PcReceivingHistoryDetail from './view/LOD-04/pc/LOD-04-5';
import SpReceivingHistoryDetail from './view/LOD-04/sp/LOD-04-5';
import PcReceivingTaskList from './view/LOD-03/pc/LOD-03-1';
import SpReceivingTaskList from './view/LOD-03/sp/LOD-03-1';
import PcInboundMoveTaskList from './view/LOD-03/pc/LOD-03-3';
import SpInboundMoveTaskList from './view/LOD-03/sp/LOD-03-3';
import PcOutboundMoveTaskList from './view/LOD-03/pc/LOD-03-5';
import SpOutboundMoveTaskList from './view/LOD-03/sp/LOD-03-5';
import PCD_04_2 from './view/PCD-04/pc/PCD-04-2';
import PCD_04_3 from './view/PCD-04/pc/PCD-04-3';
import PcPalletList from './view/LOD-05/pc/LOD-05-1';
import SpPalletList from './view/LOD-05/sp/LOD-05-1';
import PcPalletIssue from './view/LOD-05/pc/LOD-05-3';
import PcPalletIssueConfirm from './view/LOD-05/pc/LOD-05-6';
import PcPalletDetail from './view/LOD-05/pc/LOD-05-5';
import SpPalletDetail from './view/LOD-05/sp/LOD-05-5';
import LOD_08_1 from './view/LOD-08/sp/LOD-08-1';
import LOD_08_2 from './view/LOD-08/sp/LOD-08-2';
import LOD_08_3 from './view/LOD-08/sp/LOD-08-3';
import PcLocationStatus from './view/LOD-09/pc/LOD-09-1';
import SpLocationStatus from './view/LOD-09/sp/LOD-09-1';
import LOD_90_1 from './view/LOD-90/pc/LOD-90-1';
import { useIsMobile } from './utils/deviceUtil';


const i18nProvider = polyglotI18nProvider(() => ({ ...japaneseMessages, notify: notifyMessages }), 'jp');
const store = localStorageStore(undefined, 'ECommerce');

const theme = createTheme({
  palette: {
    // 通知は成功=緑、エラー=赤、警告=橙
    success: { main: '#2e7d32', contrastText: '#ffffff' },
    error: { main: '#d32f2f', contrastText: '#ffffff' },
    warning: { main: '#f57c00', contrastText: '#ffffff' },
  },
  components: {
    // info は Snackbar の既定色（黒）になるため、未指定時も橙にする
    RaNotification: {
      styleOverrides: {
        root: {
          '& .MuiSnackbarContent-root': {
            backgroundColor: '#f57c00',
            color: '#ffffff',
          },
          '& .MuiSnackbarContent-root.RaNotification-success': {
            backgroundColor: '#2e7d32',
            color: '#ffffff',
          },
          '& .MuiSnackbarContent-root.RaNotification-error': {
            backgroundColor: '#d32f2f',
            color: '#ffffff',
          },
          '& .MuiSnackbarContent-root.RaNotification-warning': {
            backgroundColor: '#f57c00',
            color: '#ffffff',
          },
        },
      },
    },
    MuiCssBaseline: {
      styleOverrides: {
        // ウィンドウいっぱいにする。100dvh だと下端に余白が残り、スクロールバーも届かない。
        html: { height: '100%', overflow: 'hidden' },
        body: { height: '100%', margin: 0, padding: 0, overflow: 'hidden' },
        '#root': { height: '100%', overflow: 'hidden' },
        // ダイアログなどの MUI 主ボタンも、選択中の共通スタイル色に合わせる
        '.MuiButton-containedPrimary': {
          backgroundColor: 'var(--mui-page-header-color)',
        },
        '.MuiButton-containedPrimary:hover': {
          backgroundColor: 'color-mix(in srgb, var(--mui-page-header-color) 85%, black 15%)',
        },
      }
    }
  }
});

/** ログイン後の初期表示。端末幅で PC／SP のメニュー画面を切り替える */
const MenuPageRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpMenuPage /> : <PcMenuPage />;
};

/** 受入履歴一覧。端末幅で PC／SP を切り替える */
const ReceivingHistoryListRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpReceivingHistoryList /> : <PcReceivingHistoryList />;
};

/** 受入詳細／編集。端末幅で PC／SP を切り替える */
const ReceivingHistoryDetailRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpReceivingHistoryDetail /> : <PcReceivingHistoryDetail />;
};

/** 受入依頼一覧。端末幅で PC／SP を切り替える */
const ReceivingTaskListRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpReceivingTaskList /> : <PcReceivingTaskList />;
};

/** 移動依頼(入庫)一覧。端末幅で PC／SP を切り替える */
const InboundMoveTaskListRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpInboundMoveTaskList /> : <PcInboundMoveTaskList />;
};

/** 移動依頼(出庫)一覧。端末幅で PC／SP を切り替える */
const OutboundMoveTaskListRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpOutboundMoveTaskList /> : <PcOutboundMoveTaskList />;
};

/** パレット番号一覧。端末幅で PC／SP を切り替える */
const PalletListRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpPalletList /> : <PcPalletList />;
};

/** パレット番号発番。端末幅で PC／SP を切り替える */
const PalletIssueRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <LOD_05_3 /> : <PcPalletIssue />;
};

/** パレット番号発番確認。PC だけ開き、SP は発番画面へ戻す */
const PalletIssueConfirmRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <Navigate to="/LOD-05-3" replace /> : <PcPalletIssueConfirm />;
};

/** パレット番号詳細／編集。端末幅で PC／SP を切り替える */
const PalletDetailRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpPalletDetail /> : <PcPalletDetail />;
};

/** 保管状況確認。端末幅で PC／SP を切り替える */
const LocationStatusRoute = () => {
  const isMobile = useIsMobile();
  return isMobile ? <SpLocationStatus /> : <PcLocationStatus />;
};

const RequireAuth = () => {
  const { authenticated } = useAuthState<Error>();
  if (!authenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
};

const PublicRoute = () => <Outlet />;

const LoginLayout = ({ children }: PropsWithChildren<{}>) => {
  return (
    <Box sx={{
      height: '100%',
      width: '100%',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 0,
      margin: 0,
      '& *': { boxSizing: 'border-box' }
    }}>
      {children}
    </Box>
  );
};

const App = () => {
  const muiCache = createCache({
    key: 'react-admin-mui',
    prepend: true,
  });

  return (
    <StyledEngineProvider injectFirst>
      <CacheProvider value={muiCache}>
        <Admin
          loginPage={CustomLoginPage}
          title="Posters Galore Admin"
          dataProvider={dataProvider}
          authProvider={authProvider}
          store={store}
          layout={Layout}
          i18nProvider={i18nProvider}
          disableTelemetry
          theme={theme}
          requireAuth={true}
        >
          <CustomRoutes>
            <Route element={<PublicRoute />}>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/admin/*" element={<AdminPage />} />
              <Route path="/login" element={<LoginLayout><Outlet /></LoginLayout>}>
                <Route index element={<CustomLoginPage />} />
                <Route path="verify/:type" element={<P003 />} />
                <Route path="send-email" element={<P002 />} />
              </Route>
            </Route>

            <Route element={<RequireAuth />}>
              {/* ログイン後の初期表示（ホーム） */}
              <Route path="/" element={<Navigate to={HOME_ROUTE} replace />} />
              <Route path="/Top" element={<MenuPageRoute />} />
              <Route path="/P001" element={<Navigate to={HOME_ROUTE} replace />} />

              <Route path="/C013">
                <Route index element={<C013 />} />
                <Route path="C015/:cd?" element={<C015 />} />
              </Route>

              <Route path="/S010">
                <Route index element={<S010 />} />
                <Route path="S011" element={<S011 />} />
              </Route>

              <Route path="/S020">
                <Route index element={<S020 />} />
                <Route path="S021" element={<S021 />} />
                <Route path="S022" element={<S022 />} />
                <Route path="S023" element={<S023 />} />
              </Route>

              <Route path="/S030" element={<S030 />} />

              <Route path="/S040">
                <Route index element={<S040 />} />
                <Route path="S041/:operId" element={<S041 />} />
              </Route>

              <Route path="/S050">
                <Route index element={<S050 />} />
                <Route path="S051" element={<S051 />} />
              </Route>

              <Route path="/S060">
                <Route index element={<S060 />} />
                <Route path="S061" element={<S061 />} />
              </Route>

              <Route path="/S090">
                <Route index element={<S090 />} />
                <Route path="S091" element={<S091 />} />
                <Route path="S095" element={<S095 />} />
              </Route>

              {/* ①パレット番号管理（SP）：品目検索〜パレット情報詳細 */}
              <Route path="/SP302" element={<LOD_99_3 />} />
              <Route path="/SP301" element={<LOD_05_3 />} />
              <Route path="/SP304" element={<PalletListRoute />} />
              <Route path="/SP305" element={<PalletDetailRoute />} />
              <Route path="/LOD-05-1" element={<PalletListRoute />} />
              <Route path="/LOD-05-3" element={<PalletIssueRoute />} />
              <Route path="/LOD-05-5" element={<PalletDetailRoute />} />
              <Route path="/LOD-05-6" element={<PalletIssueConfirmRoute />} />

              {/* ロケ入庫登録：パレット番号と入庫ロケを読み取って確定する */}
              <Route path="/LOD-06-1" element={<LOD_06_1 />} />
              <Route path="/SP401" element={<LOD_06_1 />} />
              {/* 外部ロケ出庫：パレット番号を読み取り、出庫数量を入れて確定する */}
              <Route path="/LOD-07-1" element={<LOD_07_1 />} />
              <Route path="/SP501" element={<LOD_07_1 />} />
              {/* 倉庫内移動：パレット番号と先ロケを読み取って確定する */}
              <Route path="/SP701" element={<LOD_08_1 />} />
              <Route path="/LOD-08-1" element={<LOD_08_1 />} />
              <Route path="/LOD-08-2" element={<LOD_08_2 />} />
              <Route path="/LOD-08-3" element={<LOD_08_3 />} />

              {/* 受入依頼：一覧・登録・詳細・編集 */}
              <Route path="/PCD-03-1" element={<PCD_03_1 />} />
              <Route path="/PCD-03-2" element={<PCD_03_2 />} />
              <Route path="/PCD-03-3" element={<PCD_03_3 />} />

              {/* 移動依頼：入庫登録・入庫詳細／編集 */}
              <Route path="/PCD-04-1" element={<PCD_04_1 />} />
              <Route path="/PCD-04-2" element={<PCD_04_2 />} />
              <Route path="/PCD-04-3" element={<PCD_04_3 />} />
              <Route path="/PCD-04-4" element={<PCD_04_4 />} />
              <Route path="/PCD-04-5" element={<PCD_04_5 />} />

              {/* タスク管理：受入依頼・移動依頼の一覧。検索 popup は画面から開く */}
              <Route path="/LOD-03-1" element={<ReceivingTaskListRoute />} />
              <Route path="/LOD-03-3" element={<InboundMoveTaskListRoute />} />
              <Route path="/LOD-03-5" element={<OutboundMoveTaskListRoute />} />

              {/* 受入管理：履歴一覧・登録・詳細／編集。popup は画面から開く */}
              <Route path="/LOD-04-1" element={<ReceivingHistoryListRoute />} />
              <Route path="/LOD-04-1-5" element={<PcReceivingAllocateConfirm />} />
              <Route path="/LOD-04-3" element={<LOD_04_3 />} />
              <Route path="/LOD-04-5" element={<ReceivingHistoryDetailRoute />} />

              {/* ②移動依頼管理：①行田工場から外部倉庫へ移動する場合（出庫） */}
              <Route path="/P401" element={<PCD_04_4 />} />
              {/* ②移動依頼管理：2. 移動依頼を確認する（生産管理） */}
              <Route path="/P403" element={<PCD_04_1 />} />
              <Route path="/P404" element={<PCD_04_5 />} />

              {/* ⑤ロケ番マスタ：一覧・新規登録・更新 */}
              <Route path="/LOD-09-1" element={<LocationStatusRoute />} />
              <Route path="/LOD-90-1" element={<LOD_90_1 />} />
              <Route path="/LOD-90-2" element={<LOD_90_2 />} />
              <Route path="/LOD-90-3" element={<LOD_90_3 />} />
              <Route path="/LOD-90-4" element={<LOD_90_4 />} />
              <Route path="/P601" element={<LOD_90_2 />} />
              <Route path="/P602" element={<LOD_90_3 />} />
              <Route path="/P603" element={<LOD_90_4 />} />
              {/* マスター：ユーザー倉庫関係 一覧・新規・更新 */}
              <Route path="/P604" element={<P604 />} />
              <Route path="/P605" element={<P605 />} />
              <Route path="/P606" element={<P606 />} />

              {/* 部品マスタ：詳細 */}
              <Route path="/P010/:cd" element={<P010 />} />

              <Route path="/appVersion" element={<AppVersionPage />} />
            </Route>
          </CustomRoutes>

          <Resource name="P004" list={P004} />
          <Resource name="P008" list={P008} />
        </Admin>
      </CacheProvider>
    </StyledEngineProvider>
  );
};

const AppWrapper = () => (
  <StoreContextProvider value={store}>
    <App />
  </StoreContextProvider>
);

export default AppWrapper;