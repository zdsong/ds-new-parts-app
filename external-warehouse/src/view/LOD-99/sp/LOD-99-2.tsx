import React from 'react';
import LOD_99_1, { ItemScanPopupProps } from './LOD-99-1';

/**
 * 製品(JANコード)スキャン popup（LOD-99-2）
 *
 * 画面イメージ：上半分の中央にバーコード、下端に品目取得ボタン。
 * 「JANコードから品目取得」を押すと仮の製品情報を出す。
 */
const LOD_99_2: React.FC<ItemScanPopupProps> = (props) => (
    <LOD_99_1
        {...props}
        title="製品（JANコード）スキャン"
        actionLabel="JANコードから品目取得"
        scanKind="product"
    />
);

export default LOD_99_2;
