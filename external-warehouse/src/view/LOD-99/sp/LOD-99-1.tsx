import React, { useMemo, useState } from 'react';
import { Box } from '@mui/material';

import { spSx } from '../../../styles/spSx';
import type { ItemMaster } from '../../../utils/palletData';
import { buildBarcodeSvg } from '../../../utils/palletNumberSheet';

export interface ScannedItem extends ItemMaster {
    prhnmx?: string;
}

export interface ItemScanPopupProps {
    open: boolean;
    title?: string;
    guide?: string;
    actionLabel?: string;
    scanKind?: 'part' | 'product';
    onClose: () => void;
    onAdd: (item: ScannedItem) => void;
}

/** 部品スキャンの仮データ。WF の読み取り結果と同じ品目を返す */
const PART_SCAN_ITEM: ScannedItem = {
    itemCode: 'MB805S-101-00',
    itemName: '名札パネル',
    itemCategory: '3',
    prhnmx: '3',
};

/** 製品スキャンの仮データ。WF の読み取り結果と同じ品目を返す */
const PRODUCT_SCAN_ITEM: ScannedItem = {
    itemCode: 'TL07-P-2L-SK',
    itemName: 'Nasta Box FRONT ポスト(2戸用)',
    itemCategory: '1',
    prhnmx: '1',
};

/** 部品スキャン画面の中央に描くバーコード。品目コードを CODE128 で表す */
const PART_SCAN_BARCODE = PART_SCAN_ITEM.itemCode;

/** 製品スキャン画面の中央に描くバーコード。13 桁の JAN を EAN-13 で表す */
const PRODUCT_SCAN_BARCODE = '4901234567894';

/**
 * 部品(品目コード)スキャン popup（LOD-99-1）
 *
 * 画面イメージ：上半分の中央にバーコード、下端に品目取得ボタン。
 * ボタンを押すと仮の読み取り結果を出す。
 * 製品(JANコード)スキャンも、同じ読み取り結果の出し方を使う。
 */
const LOD_99_1: React.FC<ItemScanPopupProps> = ({
    open,
    title = '部品（品目コード）スキャン',
    actionLabel = '品目コードから品目取得',
    scanKind = 'part',
    onClose,
    onAdd,
}) => {
    const [result, setResult] = useState<ScannedItem | null>(null);
    const barcodeValue = scanKind === 'product' ? PRODUCT_SCAN_BARCODE : PART_SCAN_BARCODE;
    /** 設計書のスキャン画面と同じく、数字なしのバーだけを描く */
    const barcodeSrc = useMemo(() => {
        // img の data URL では、名前空間の無い SVG は画像として表示できない
        const svg = buildBarcodeSvg(barcodeValue).replace(
            '<svg ',
            '<svg xmlns="http://www.w3.org/2000/svg" fill="#000000" ',
        );
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }, [barcodeValue]);

    /** 仮の読み取り結果を出す */
    const showScanResult = () => {
        setResult(scanKind === 'product' ? PRODUCT_SCAN_ITEM : PART_SCAN_ITEM);
    };

    /** 閉じるときに読み取り結果を消す */
    const handleClose = () => {
        setResult(null);
        onClose();
    };

    if (!open) {
        return null;
    }

    return (
        <Box
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: 1900,
                backgroundColor: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
            }}
        >
            <Box sx={{ ...spSx.titleBar, margin: '0 16px' }}>
                <label style={spSx.title}>{title}</label>
            </Box>
            <Box
                sx={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    backgroundColor: '#ffffff',
                }}
            >
                <Box
                    sx={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px 24px',
                    }}
                >
                    <img
                        src={barcodeSrc}
                        alt="バーコード"
                        style={{
                            width: 'min(264px, 86%)',
                            height: '90px',
                            display: 'block',
                        }}
                    />
                </Box>
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        padding: '12px 28px 20px',
                    }}
                >
                    <button
                        type="button"
                        style={{ ...spSx.choiceButton, width: '100%', maxWidth: '320px' }}
                        onClick={showScanResult}
                    >
                        {actionLabel}
                    </button>
                </Box>
            </Box>
            <Box
                sx={{
                    flex: 1,
                    backgroundColor: '#f2f2f2',
                    padding: '12px 16px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                <div style={spSx.sectionTitle}>■読み取り結果</div>
                {result ? (
                    <div style={{ ...spSx.itemCard, marginTop: '8px', backgroundColor: '#ffffff' }}>
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>品目CD</span>
                            <span style={spSx.fieldValue}>{result.itemCode}</span>
                        </div>
                        <div style={spSx.field}>
                            <span style={spSx.fieldLabel}>品目名</span>
                            <span style={spSx.fieldValue}>{result.itemName}</span>
                        </div>
                    </div>
                ) : null}
                <div style={{ ...spSx.buttonBar, marginTop: 'auto', paddingTop: '16px' }}>
                    <button
                        type="button"
                        style={{
                            ...spSx.secondaryButton,
                            borderColor: 'var(--mui-page-header-color)',
                            color: 'var(--mui-page-header-color)',
                        }}
                        onClick={handleClose}
                    >
                        閉じる
                    </button>
                    <button
                        type="button"
                        style={
                            result
                                ? spSx.primaryButton
                                : { ...spSx.primaryButton, backgroundColor: '#bdbdbd', cursor: 'default' }
                        }
                        disabled={!result}
                        onClick={() => {
                            if (!result) {
                                return;
                            }
                            onAdd(result);
                            setResult(null);
                        }}
                    >
                        追加
                    </button>
                </div>
            </Box>
        </Box>
    );
};

export default LOD_99_1;
