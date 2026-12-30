import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import useApiRequest from '../../../adapters/apiUtil';
import { spSquareInputStyle, spSquareReadonlyStyle, spSx } from '../../../styles/spSx';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';

/** 画面の縦積み */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

/** 読取ボタン横の赤字注記 */
const hintStyle: React.CSSProperties = {
    color: '#e00000',
    fontSize: '12px',
    fontWeight: 700,
    lineHeight: 1.4,
};

/** 画面上部の説明 */
const guideStyle: React.CSSProperties = {
    color: '#212121',
    fontSize: '12px',
    lineHeight: 1.5,
};

/** テスト用に手入力できるパレット番号 */
const scanInputStyle: React.CSSProperties = {
    ...spSquareInputStyle,
    width: '100%',
};

/** 読み取り結果の表示欄 */
const valueBoxStyle: React.CSSProperties = {
    ...spSquareReadonlyStyle,
    width: '100%',
    height: 'auto',
    minHeight: '25.56px',
    lineHeight: 1.5,
    whiteSpace: 'pre-wrap',
};

/** 読取・確定ボタン（画面左に置く） */
const actionButtonStyle: React.CSSProperties = {
    flex: 'none',
    height: '40px',
    padding: '0 18px',
    border: 'none',
    borderRadius: '4px',
    backgroundColor: 'var(--mui-page-header-color)',
    color: 'white',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
};

/** 読み取りで表示する本日の出庫 1 件 */
interface OutboundItem {
    requestNo: string;
    detailNo: number;
    location: string;
    palletNo: string;
    itemCode: string;
    itemName: string;
    categoryLabel: string;
    quantity: number;
    operatorName: string;
    firstArticle: boolean;
    systemRemark: string;
    warehouseName: string;
    memo1: string;
    memo2: string;
}

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '';
    return value.toLocaleString('ja-JP');
};

/** 出庫明細の API 行を画面用に変換する */
const toOutboundItem = (row: Record<string, unknown>): OutboundItem => ({
    requestNo: String(row.requestNo || ''),
    detailNo: Number(row.detailNo || 0),
    location: String(row.location || ''),
    palletNo: String(row.palletNo || ''),
    itemCode: String(row.itemCode || ''),
    itemName: String(row.itemName || ''),
    categoryLabel: String(row.categoryLabel || ''),
    quantity: Number(row.quantity ?? 0),
    operatorName: String(row.operatorName || ''),
    firstArticle: row.firstOfSeasonFlg === '1',
    systemRemark: String(row.systemRemark || ''),
    warehouseName: String(row.warehouseName || ''),
    memo1: String(row.memo1 || ''),
    memo2: String(row.memo2 || ''),
});

/**
 * ロケ出庫登録画面（SP501）
 *
 * 開いたときは明細を出さない。パレット番号を入力または読み取ったあと、
 * 先に在庫があるかを確認し、在庫があるときだけ本日の移動依頼を表示する。
 * 出庫すると移動依頼を移動予定にし、在庫数量を減らして在庫履歴を残す。
 */
const LOD_07_1: React.FC = () => {
    const notify = useNotify();
    const { request } = useApiRequest();
    const [cameraOpen, setCameraOpen] = useState(false);
    // 読み取ったパレットに一致した出庫。開いた直後は空
    const [current, setCurrent] = useState<OutboundItem | null>(null);
    const [palletNoInput, setPalletNoInput] = useState('');
    const [processing, setProcessing] = useState(false);

    const matched = Boolean(current && palletNoInput.trim() && palletNoInput.trim() === current.palletNo);

    /** 入力欄で Enter を押したときは、読取ボタンと同じ処理にする */
    const submitOnEnter = (event: React.KeyboardEvent<HTMLInputElement>, action: () => void) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        action();
    };

    /**
     * 読み取った、またはテスト入力したパレット番号で出庫明細を表示する。
     * 先に在庫、次に移動依頼を確認する。
     */
    const applyPalletScan = async (value: string) => {
        const trimmed = value.trim();
        setCameraOpen(false);
        if (!trimmed) {
            notify('notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        setPalletNoInput(trimmed);
        try {
            const result = await request(
                'get',
                'api/transfer/outbound/pallet/scan',
                { palletNo: trimmed },
                {},
                true,
                false
            );
            if (!result || result.code !== 200 || !result.data) {
                setCurrent(null);
                // サーバーメッセージは共通リクエストが既に表示する。無いときだけ画面側で補う
                if (!result?.message && !result?.msg) {
                    notify('notify.pallet.fetch_failed', { type: 'error' });
                }
                return;
            }
            const item = toOutboundItem(result.data as Record<string, unknown>);
            setCurrent(item);
            // バーコードを読んだときも、照合欄はパレット全番号（パレット番号-支番）を表示する
            if (item.palletNo) {
                setPalletNoInput(item.palletNo);
            }
        } catch (error) {
            console.error(error);
            setCurrent(null);
        }
    };

    const handleStartScan = () => {
        setCameraOpen(true);
    };

    /** 照合できた出庫を確定し、移動依頼と在庫を更新する */
    const handleConfirm = async () => {
        if (processing) return;
        if (!current || !matched) {
            notify(current ? 'notify.pallet.pallet_mismatch' : 'notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        setProcessing(true);
        try {
            const result = await request(
                'post',
                'api/transfer/outbound',
                {
                    transferRequestNo: current.requestNo,
                    detailNo: current.detailNo,
                    palletNo: palletNoInput.trim(),
                },
                {},
                true,
                false
            );
            if (result?.code >= 200 && result?.code < 300) {
                setCurrent(null);
                setPalletNoInput('');
                notify('notify.pallet.outbound_registered', { type: 'success' });
            } else if (!result?.message && !result?.msg) {
                notify('notify.pallet.outbound_no_stock', { type: 'error' });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>ロケ出庫登録</label>
            </Box>
            <div style={guideStyle}>※パレット番号を読み取ると、本日の出庫データを表示します。</div>

            <div style={formColumn}>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>ロケーション</span>
                    <div style={valueBoxStyle}>{current?.location || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>パレット番号</span>
                    <div style={valueBoxStyle}>{current?.palletNo || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目CD</span>
                    <div style={valueBoxStyle}>{current?.itemCode || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目名</span>
                    <div style={valueBoxStyle}>{current?.itemName || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目区分</span>
                    <div style={{ ...valueBoxStyle, width: '46%' }}>{current?.categoryLabel || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>数量</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ ...valueBoxStyle, width: '58%', textAlign: 'right' }}>
                            {formatQuantity(current?.quantity || 0)}
                        </div>
                        <span style={{ color: '#212121', fontSize: '14px' }}>個</span>
                    </div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    <div style={{ ...valueBoxStyle, width: '46%' }}>{current?.operatorName || ''}</div>
                </div>
                <div>
                    <div style={spSx.fieldLabel}>初物フラグ</div>
                    <label style={{ display: 'inline-flex', marginLeft: '12px', marginTop: '4px' }}>
                        <input type="checkbox" checked={Boolean(current?.firstArticle)} disabled />
                    </label>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>システム備考</span>
                    <div style={valueBoxStyle}>{current?.systemRemark || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動先倉庫</span>
                    <div style={valueBoxStyle}>{current?.warehouseName || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考1</span>
                    <div style={{ ...valueBoxStyle, minHeight: '72px' }}>{current?.memo1 || ''}</div>
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考2</span>
                    <div style={{ ...valueBoxStyle, minHeight: '72px' }}>{current?.memo2 || ''}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" style={actionButtonStyle} onClick={handleStartScan}>
                        パレット番号読取
                    </button>
                    <span style={hintStyle}>※出庫のためのスキャン</span>
                </div>
                <div style={spSx.field}>
                    <div style={spSx.fieldLabel}>
                        パレット番号
                        <span style={hintStyle}> ※照合（違うパレット番号読んだらエラー）</span>
                    </div>
                    <input
                        style={scanInputStyle}
                        value={palletNoInput}
                        placeholder="パレット番号を入力"
                        onChange={(event) => {
                            setPalletNoInput(event.target.value);
                        }}
                        onKeyDown={(event) => submitOnEnter(event, () => { void applyPalletScan(palletNoInput); })}
                    />
                </div>

                <div>
                    <button
                        type="button"
                        style={matched && !processing ? actionButtonStyle : { ...actionButtonStyle, ...spSx.buttonDisabled }}
                        onClick={() => { void handleConfirm(); }}
                        disabled={!matched || processing}
                    >
                        出庫
                    </button>
                </div>
            </div>

            <LOD_99_4
                open={cameraOpen}
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyPalletScan(value); }}
            />
        </Box>
    );
};

export default LOD_07_1;
