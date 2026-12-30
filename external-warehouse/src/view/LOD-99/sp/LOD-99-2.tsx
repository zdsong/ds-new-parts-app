import React from 'react';
import LOD_99_1, { ItemScanPopupProps } from './LOD-99-1';

/**
 * 製品(JANコード)スキャン popup（LOD-99-2）
 *
 * JANコードを読み取り、製品情報を表示元画面へ返す。
 */
const LOD_99_2: React.FC<ItemScanPopupProps> = (props) => (
    <LOD_99_1
        {...props}
        title="製品(JANコード)スキャン"
        guide="製品のJANコードをスキャンしてください。"
    />
);

export default LOD_99_2;
