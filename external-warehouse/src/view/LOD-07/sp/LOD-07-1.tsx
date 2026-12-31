import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import useApiRequest from '../../../adapters/apiUtil';
import { spSquareInputStyle, spSx } from '../../../styles/spSx';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';

/** 画面の縦積み */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

/** 出庫数量・担当者の入力欄 */
const scanInputStyle: React.CSSProperties = {
    ...spSquareInputStyle,
    width: '100%',
};

/** 出庫数量は画像どおり短い入力欄にする */
const quantityInputStyle: React.CSSProperties = {
    ...scanInputStyle,
    width: '120px',
};

/** 読取ボタン。画像どおり文字が収まる幅にする */
const scanButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    width: 'auto',
    minWidth: '210px',
    padding: '0 18px',
    borderRadius: '8px',
    // 縦積みの中で横いっぱいに伸びないよう、左寄せのままにする
    alignSelf: 'flex-start',
};

/** 画面下部の TOPへ戻る。枠線付きのボタンにする */
const topBackButtonStyle: React.CSSProperties = {
    ...spSx.secondaryButton,
    borderRadius: '8px',
    borderColor: 'var(--mui-page-header-color)',
    color: 'var(--mui-page-header-color)',
};

/** 画面下部の確定 */
const confirmButtonStyle: React.CSSProperties = {
    ...spSx.primaryButton,
    borderRadius: '8px',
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
 * 外部ロケ出庫画面（LOD-07-1）
 *
 * 画面イメージ：移動依頼番号とパレット情報を読み取り、出庫数量と担当者を入れて確定する。
 * 開いたときは明細を出さない。パレット番号を読み取ったあと、
 * 先に在庫があるかを確認し、在庫があるときだけ本日の移動依頼を表示する。
 * 出庫すると移動依頼を移動予定にし、在庫数量を減らして在庫履歴を残す。
 */
const LOD_07_1: React.FC = () => {
    const navigate = useNavigate();
    const notify = useNotify();
    const { request } = useApiRequest();
    const [cameraOpen, setCameraOpen] = useState(false);
    // 読み取ったパレットに一致した出庫。開いた直後は空
    const [current, setCurrent] = useState<OutboundItem | null>(null);
    const [palletNoInput, setPalletNoInput] = useState('');
    // 出庫情報の出庫数量。読取後に依頼数量を入れる
    const [outboundQty, setOutboundQty] = useState('');
    // 出庫情報の担当者。画面イメージの入力欄
    const [outboundOperator, setOutboundOperator] = useState('');
    const [processing, setProcessing] = useState(false);

    const matched = Boolean(current && palletNoInput.trim() && palletNoInput.trim() === current.palletNo);
    const enteredQty = Number(String(outboundQty).replace(/,/g, ''));
    const canConfirm = matched && Number.isFinite(enteredQty) && enteredQty > 0 && !processing;

    /**
     * 読み取ったパレット番号で出庫明細を表示する。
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
                setOutboundQty('');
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
            setOutboundQty(formatQuantity(item.quantity));
        } catch (error) {
            console.error(error);
            setCurrent(null);
            setOutboundQty('');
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
        if (!Number.isFinite(enteredQty) || enteredQty <= 0) {
            notify('notify.pallet.outbound_qty_required', { type: 'warning' });
            return;
        }
        // 出庫数量は移動依頼の使用数と一致させる。サーバーは依頼の数量で在庫を減らす
        if (enteredQty !== current.quantity) {
            notify('notify.pallet.outbound_qty_mismatch', { type: 'warning' });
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
                setOutboundQty('');
                setOutboundOperator('');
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

    /** 未読取、または値が空のときは「-」を出す */
    const showValue = (value: string) => (
        <span style={spSx.fieldValue}>{value || '-'}</span>
    );

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>外部ロケ出庫</label>
            </Box>

            <div style={formColumn}>
                <div style={spSx.sectionTitle}>■移動依頼情報</div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動依頼番号</span>
                    {showValue(current?.requestNo || '')}
                </div>

                <div style={spSx.sectionTitle}>■パレット情報</div>
                <button type="button" style={scanButtonStyle} onClick={handleStartScan}>
                    パレット番号を読み取る
                </button>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>パレット番号</span>
                    {showValue(current?.palletNo || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目CD</span>
                    {showValue(current?.itemCode || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目名</span>
                    {showValue(current?.itemName || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目区分</span>
                    {showValue(current?.categoryLabel || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>数量</span>
                    {showValue(formatQuantity(current?.quantity || 0) ? `${formatQuantity(current?.quantity || 0)}個` : '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    {showValue(current?.operatorName || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>初期フラグ</span>
                    {showValue(current ? (current.firstArticle ? '初物' : '通常') : '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>システム備考</span>
                    {showValue(current?.systemRemark || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動先倉庫</span>
                    {showValue(current?.warehouseName || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考1</span>
                    {showValue(current?.memo1 || '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考2</span>
                    {showValue(current?.memo2 || '')}
                </div>

                <div style={spSx.sectionTitle}>■出庫情報</div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>出庫数量</span>
                    <input
                        style={quantityInputStyle}
                        value={outboundQty}
                        inputMode="decimal"
                        onChange={(event) => setOutboundQty(event.target.value)}
                    />
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    <input
                        style={scanInputStyle}
                        value={outboundOperator}
                        onChange={(event) => setOutboundOperator(event.target.value)}
                    />
                </div>
            </div>

            <Box sx={{ ...spSx.buttonBar, marginTop: '8px' }}>
                <button type="button" style={topBackButtonStyle} onClick={() => navigate('/Top')}>
                    TOPへ戻る
                </button>
                <button
                    type="button"
                    style={canConfirm ? confirmButtonStyle : { ...confirmButtonStyle, ...spSx.buttonDisabled }}
                    onClick={() => { void handleConfirm(); }}
                    disabled={!canConfirm}
                >
                    確定
                </button>
            </Box>

            <LOD_99_4
                open={cameraOpen}
                title="パレット番号を読み取る"
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyPalletScan(value); }}
            />
        </Box>
    );
};

export default LOD_07_1;
