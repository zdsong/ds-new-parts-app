import React from 'react';
import LOD_99_4, { BarcodeScanPopupProps } from './LOD-99-4';

/**
 * ロケーション番号スキャン popup（LOD-99-5）
 *
 * ロケーション番号を読み取り、表示元画面へ返す。
 */
const LOD_99_5: React.FC<BarcodeScanPopupProps> = ({
    title = 'ロケーション番号読取',
    ...props
}) => <LOD_99_4 {...props} title={title} />;

export default LOD_99_5;
