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
    /** 受入登録の部品読取では、読み取り結果を複数件まとめて出す */
    multiple?: boolean;
    onClose: () => void;
    onAdd: (item: ScannedItem) => void;
    /** 複数読取の追加では、残っている読み取り結果をまとめて渡す */
    onAddItems?: (items: ScannedItem[]) => void;
}

/** 部品スキャンの仮データ。WF の読み取り結果と同じ品目を返す */
const PART_SCAN_ITEM: ScannedItem = {
    itemCode: 'MB805S-101-00',
    itemName: '名札パネル',
    itemCategory: '3',
    prhnmx: '3',
};

/** 受入登録の部品読取で出す仮の読み取り結果 */
const PART_SCAN_ITEMS: ScannedItem[] = [
    PART_SCAN_ITEM,
    {
        itemCode: 'MB1AMN-113-02',
        itemName: '名札用紙',
        itemCategory: '3',
        prhnmx: '3',
    },
    {
        itemCode: 'NPC760S-P-007-00',
        itemName: 'インターホン養生カバー',
        itemCategory: '3',
        prhnmx: '3',
    },
];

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
 * 受入登録の部品読取（multiple）では、読み取り後に品目一覧と No. 付きの結果を出す。
 * 製品(JANコード)スキャンも、同じ読み取り結果の出し方を使う。
 */
const LOD_99_1: React.FC<ItemScanPopupProps> = ({
    open,
    title = '部品（品目コード）スキャン',
    actionLabel = '品目コードから品目取得',
    scanKind = 'part',
    multiple = false,
    onClose,
    onAdd,
    onAddItems,
}) => {
    const [result, setResult] = useState<ScannedItem | null>(null);
    // 複数読取の結果。削除した行はここから外す
    const [results, setResults] = useState<ScannedItem[]>([]);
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
        if (multiple) {
            setResults(PART_SCAN_ITEMS);
            return;
        }
        setResult(scanKind === 'product' ? PRODUCT_SCAN_ITEM : PART_SCAN_ITEM);
    };

    /** 閉じるときに読み取り結果を消す */
    const handleClose = () => {
        setResult(null);
        setResults([]);
        onClose();
    };

    /** 読み取り結果から 1 件外す */
    const removeResult = (itemCode: string) => {
        setResults((prev) => prev.filter((item) => item.itemCode !== itemCode));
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
            {multiple && results.length > 0 ? (
                <Box sx={{ padding: '12px 16px 0' }}>
                    <div style={{ border: '1px solid #bdbdbd', backgroundColor: '#ffffff' }}>
                        {results.map((item) => (
                            <div
                                key={item.itemCode}
                                style={{
                                    padding: '8px 12px',
                                    borderBottom: '1px solid #e0e0e0',
                                    fontSize: '14px',
                                    lineHeight: 1.4,
                                }}
                            >
                                <div>{item.itemCode}</div>
                                <div>{item.itemName}</div>
                            </div>
                        ))}
                    </div>
                </Box>
            ) : (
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
                </Box>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'center', padding: '12px 28px 16px' }}>
                <button
                    type="button"
                    style={{ ...spSx.choiceButton, width: '100%', maxWidth: '320px', height: '44px' }}
                    onClick={showScanResult}
                >
                    {actionLabel}
                </button>
            </Box>
            <Box
                sx={{
                    flex: 1,
                    backgroundColor: '#f2f2f2',
                    padding: '12px 16px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'auto',
                }}
            >
                <div style={spSx.sectionTitle}>■読み取り結果</div>
                {multiple
                    ? results.map((item, index) => (
                          <div
                              key={item.itemCode}
                              style={{ ...spSx.itemCard, marginTop: '8px', backgroundColor: '#ffffff' }}
                          >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <span style={{ fontSize: '13px', fontWeight: 600 }}>{`No.${index + 1}`}</span>
                                  <button
                                      type="button"
                                      onClick={() => removeResult(item.itemCode)}
                                      style={{
                                          border: 'none',
                                          background: 'transparent',
                                          padding: 0,
                                          color: 'var(--mui-page-header-color)',
                                          fontSize: '13px',
                                          cursor: 'pointer',
                                      }}
                                  >
                                      削除
                                  </button>
                              </div>
                              <div style={spSx.field}>
                                  <span style={spSx.fieldLabel}>品目CD</span>
                                  <span style={spSx.fieldValue}>{item.itemCode}</span>
                              </div>
                              <div style={spSx.field}>
                                  <span style={spSx.fieldLabel}>品目名</span>
                                  <span style={spSx.fieldValue}>{item.itemName}</span>
                              </div>
                          </div>
                      ))
                    : result ? (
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
                            (multiple ? results.length > 0 : Boolean(result))
                                ? spSx.primaryButton
                                : { ...spSx.primaryButton, backgroundColor: '#bdbdbd', cursor: 'default' }
                        }
                        disabled={multiple ? results.length === 0 : !result}
                        onClick={() => {
                            if (multiple) {
                                // 発番画面は読み取り結果をまとめて受け取り、受入登録は 1 件ずつ受け取る
                                if (onAddItems) {
                                    onAddItems(results);
                                } else {
                                    results.forEach((item) => onAdd(item));
                                }
                                setResults([]);
                                return;
                            }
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
