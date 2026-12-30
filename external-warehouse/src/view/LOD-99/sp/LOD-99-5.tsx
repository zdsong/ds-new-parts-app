import React from 'react';
import BarcodeScanPopup, { BarcodeScanPopupProps } from './barcodeScanPopup';

/**
 * ロケーション番号スキャン popup（LOD-99-5）
 *
 * ロケーション番号を読み取り、表示元画面へ返す。
 */
const LOD_99_5: React.FC<Omit<BarcodeScanPopupProps, 'title'> & { title?: string }> = ({
    title = 'ロケーション番号読取',
    ...props
}) => <BarcodeScanPopup {...props} title={title} />;

export default LOD_99_5;
