import React from 'react';
import BarcodeScanPopup, { BarcodeScanPopupProps } from './barcodeScanPopup';

/**
 * パレット番号スキャン popup（LOD-99-4）
 *
 * パレット番号を読み取り、表示元画面へ返す。
 */
const LOD_99_4: React.FC<Omit<BarcodeScanPopupProps, 'title'> & { title?: string }> = ({
    title = 'パレット番号読取',
    ...props
}) => <BarcodeScanPopup {...props} title={title} />;

export default LOD_99_4;
