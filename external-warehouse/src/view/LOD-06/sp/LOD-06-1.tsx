import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { useNotify } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import useApiRequest from '../../../adapters/apiUtil';
import { spSquareInputStyle, spSx } from '../../../styles/spSx';
import { formatIssuedPalletNo } from '../../../utils/palletData';
import type { ApiPallet, OptionItem } from '../../../utils/palletData';
import LOD_99_4 from '../../LOD-99/sp/LOD-99-4';
import LOD_99_5 from '../../LOD-99/sp/LOD-99-5';

/** どちらのバーコードを読んでいるか */
type ScanKind = 'pallet' | 'location';

/** 画面の縦積み */
const formColumn: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    width: '100%',
    minWidth: 0,
};

/** テスト用に手入力できる読取欄 */
const scanInputStyle: React.CSSProperties = {
    ...spSquareInputStyle,
    width: '100%',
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

/** パレット読取で画面に出す内容 */
interface InboundForm {
    palletNo: string;
    /** 入庫する支番。同じパレットの他の支番は入庫しない */
    palletSubNo: string;
    itemCode: string;
    itemName: string;
    categoryLabel: string;
    quantity: number;
    operatorName: string;
    systemRemark: string;
    warehouseName: string;
    memo1: string;
    memo2: string;
    /** 初物フラグ */
    firstOfSeason: boolean;
    /** 予定倉庫（パレットの保管場所） */
    destinationWhCd: string;
}

const EMPTY_FORM: InboundForm = {
    palletNo: '',
    palletSubNo: '',
    itemCode: '',
    itemName: '',
    categoryLabel: '',
    quantity: 0,
    operatorName: '',
    systemRemark: '',
    warehouseName: '',
    memo1: '',
    memo2: '',
    firstOfSeason: false,
    destinationWhCd: '',
};

/** 数量の表示（3 桁区切り） */
const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) return '';
    return value.toLocaleString('ja-JP');
};

/**
 * 外部ロケ入庫画面（LOD-06-1）
 *
 * 画面イメージ：パレット情報を読み取り、移動情報の入庫ロケと担当者を入れて確定する。
 * パレット番号は、パレット状態が作成のものだけ読み取れる。
 * 入庫ロケは、ロケーションマスタに存在し、移動先倉庫のロケだけ読み取れる。
 * 確定でパレット状態を入庫にし、在庫情報詳細と在庫履歴を登録する。
 */
const LOD_06_1: React.FC = () => {
    const navigate = useNavigate();
    const notify = useNotify();
    const { request } = useApiRequest();
    const [scanKind, setScanKind] = useState<ScanKind>('pallet');
    const classificationRef = useRef<OptionItem[]>([]);
    const warehouseRef = useRef<OptionItem[]>([]);
    const palletStatusRef = useRef<OptionItem[]>([]);

    const [cameraOpen, setCameraOpen] = useState(false);
    const [form, setForm] = useState<InboundForm>(EMPTY_FORM);
    const [locationCode, setLocationCode] = useState('');
    const [palletNoInput, setPalletNoInput] = useState('');
    // 移動情報の担当者。画面イメージの入力欄
    const [inboundOperator, setInboundOperator] = useState('');
    const [processing, setProcessing] = useState(false);

    /** 区分名と倉庫名の一覧を、読取結果の表示に使う */
    useEffect(() => {
        const loadOptions = async () => {
            try {
                const [classification, warehouses, palletStatus] = await Promise.all([
                    request('post', 'api/common/options', { cmdOptionName: 'bss_classification' }, {}, false, false),
                    request('get', 'api/common/wh/options', {}, {}, false, false),
                    request('post', 'api/common/options', { cmdOptionName: 'bss_pallet_status' }, {}, false, false),
                ]);
                classificationRef.current = classification?.data || [];
                warehouseRef.current = warehouses?.data || [];
                palletStatusRef.current = palletStatus?.data || [];
            } catch (error) {
                console.error(error);
            }
        };
        loadOptions();
    }, [request]);

    /**
     * 読み取った、またはテスト入力したパレット番号を画面へ出す。
     * 状態が作成のものだけ入庫できる。
     */
    const applyPalletScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) {
            notify('notify.pallet.enter_pallet_no', { type: 'warning' });
            return;
        }
        setCameraOpen(false);
        try {
            const palletResult = await request(
                'get',
                `api/pallet/${encodeURIComponent(trimmed)}`,
                {},
                {},
                true,
                false
            );
            const pallet = (palletResult?.data || null) as ApiPallet | null;
            if (!palletResult || palletResult.code !== 200 || !pallet) {
                notify(palletResult?.message || palletResult?.msg || 'notify.pallet.fetch_failed', { type: 'error' });
                return;
            }
            const details = pallet.details || [];
            const matchedByBarcode = details.find((line) => line.barcode && line.barcode === trimmed);
            const detail = matchedByBarcode || details[0];
            // 画面に出る支番が作成のときだけ入庫できる。他の支番が済んでいても、この支番は入庫できる
            if (!detail || detail.palletStatus !== 'create') {
                const statusCode = detail?.palletStatus || '';
                const statusLabel =
                    palletStatusRef.current.find((option) => option.key === statusCode)?.value
                    || statusCode;
                notify('notify.pallet.status_not_create', {
                    type: 'warning',
                    messageArgs: { status: statusLabel },
                });
                return;
            }
            const categoryLabel =
                classificationRef.current.find((option) => option.key === pallet.classification)?.value
                || (pallet.classification === '1' ? '製品' : pallet.classification === '3' ? '部品' : pallet.classification || '');
            const warehouseName =
                pallet.whNm
                || warehouseRef.current.find((option) => option.key === pallet.whCd)?.value
                || '';
            const headerNo = pallet.palletNo || trimmed;
            // バーコードを読んだときは、その支番の全パレット番号（パレット番号-支番）を表示する
            const displayNo = matchedByBarcode
                ? formatIssuedPalletNo(headerNo, matchedByBarcode.palletSubNo || '')
                : headerNo;
            setPalletNoInput(displayNo);
            setForm({
                palletNo: headerNo,
                palletSubNo: detail.palletSubNo || '',
                itemCode: detail?.itemCode || '',
                itemName: detail?.itemName || '',
                categoryLabel,
                quantity: Number(detail?.storageQty ?? 0),
                operatorName: pallet.assigneeNm || pallet.assigneeBy || '',
                systemRemark: detail?.sysMemo || '',
                warehouseName,
                memo1: detail?.memo1 || '',
                memo2: detail?.memo2 || '',
                firstOfSeason: detail?.firstOfSeasonFlg === '1',
                destinationWhCd: pallet.whCd || '',
            });
            setLocationCode('');
        } catch (error) {
            console.error(error);
        }
    }, [notify, request]);

    /** 入庫ロケがマスタに存在し、予定倉庫のロケか確認してから表示する */
    const applyLocationScan = useCallback(async (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) {
            notify('notify.pallet.enter_location', { type: 'warning' });
            return;
        }
        setCameraOpen(false);
        if (!form.palletNo || !form.destinationWhCd) {
            notify('notify.pallet.scan_pallet_first', { type: 'warning' });
            return;
        }
        try {
            const result = await request(
                'get',
                'api/pallet/inbound/location/scan',
                {},
                { whCd: form.destinationWhCd, locCd: trimmed },
                true,
                false
            );
            if (!result || result.code !== 200) {
                // サーバーメッセージは共通リクエストが既に表示する。無いときだけ画面側で補う
                if (!result?.message && !result?.msg) {
                    notify('notify.pallet.location_not_in_warehouse', { type: 'warning' });
                }
                return;
            }
            setLocationCode(result.data?.locCd || trimmed);
        } catch (error) {
            console.error(error);
        }
    }, [form.destinationWhCd, form.palletNo, notify, request]);

    /** パレット番号、または入庫ロケのカメラを開く */
    const handleStartScan = (kind: ScanKind) => {
        setScanKind(kind);
        setCameraOpen(true);
    };

    /** パレット状態を入庫にし、在庫情報詳細と在庫履歴を登録する */
    const handleConfirm = async () => {
        if (processing) return;
        if (!form.palletNo) {
            notify('notify.pallet.scan_pallet_first', { type: 'warning' });
            return;
        }
        if (!locationCode) {
            notify('notify.common.select_location', { type: 'warning' });
            return;
        }
        setProcessing(true);
        try {
            const result = await request(
                'post',
                'api/pallet/inbound',
                {
                    palletNo: form.palletNo,
                    palletSubNo: form.palletSubNo,
                    locCd: locationCode,
                },
                {},
                true,
                false
            );
            if (!result || result.code !== 200) {
                if (!result?.message && !result?.msg) {
                    notify('notify.pallet.status_not_create', { type: 'error', messageArgs: { status: '' } });
                }
                return;
            }
            setForm(EMPTY_FORM);
            setPalletNoInput('');
            setLocationCode('');
            setInboundOperator('');
            notify('notify.pallet.inbound_registered', { type: 'success' });
        } finally {
            setProcessing(false);
        }
    };

    const canConfirm = Boolean(form.palletNo && locationCode) && !processing;

    /** 未読取、または値が空のときは「-」を出す */
    const showValue = (value: string) => (
        <span style={spSx.fieldValue}>{value || '-'}</span>
    );

    return (
        <Box sx={spSx.page}>
            <Box sx={spSx.titleBar}>
                <label style={spSx.title}>外部ロケ入庫</label>
            </Box>

            <div style={formColumn}>
                <div style={spSx.sectionTitle}>■パレット情報</div>
                <button type="button" style={scanButtonStyle} onClick={() => handleStartScan('pallet')}>
                    パレット番号を読み取る
                </button>

                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>パレット番号</span>
                    {showValue(palletNoInput || form.palletNo)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目CD</span>
                    {showValue(form.itemCode)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目名</span>
                    {showValue(form.itemName)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>品目区分</span>
                    {showValue(form.categoryLabel)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>数量</span>
                    {showValue(formatQuantity(form.quantity) ? `${formatQuantity(form.quantity)}個` : '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    {showValue(form.operatorName)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>初期フラグ</span>
                    {showValue(form.palletNo ? (form.firstOfSeason ? '初物' : '通常') : '')}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>システム備考</span>
                    {showValue(form.systemRemark)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>移動先倉庫</span>
                    {showValue(form.warehouseName)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考1</span>
                    {showValue(form.memo1)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>備考2</span>
                    {showValue(form.memo2)}
                </div>

                <div style={spSx.sectionTitle}>■移動情報</div>
                <button type="button" style={scanButtonStyle} onClick={() => handleStartScan('location')}>
                    ロケーション番号を読み取る
                </button>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>入庫ロケ番号</span>
                    {showValue(locationCode)}
                </div>
                <div style={spSx.field}>
                    <span style={spSx.fieldLabel}>担当者</span>
                    <input
                        style={scanInputStyle}
                        value={inboundOperator}
                        onChange={(event) => setInboundOperator(event.target.value)}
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
                    onClick={handleConfirm}
                    disabled={!canConfirm}
                >
                    確定
                </button>
            </Box>

            <LOD_99_4
                open={cameraOpen && scanKind === 'pallet'}
                title="パレット番号を読み取る"
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyPalletScan(value); }}
            />
            <LOD_99_5
                open={cameraOpen && scanKind === 'location'}
                title="ロケーション番号を読み取る"
                onClose={() => setCameraOpen(false)}
                onScan={(value) => { void applyLocationScan(value); }}
            />
        </Box>
    );
};

export default LOD_06_1;
